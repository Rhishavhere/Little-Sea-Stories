import test from 'node:test';
import assert from 'node:assert/strict';
import { OceanWake } from '../src/game/OceanWake.ts';
import * as THREE from 'three';
import { OceanLife } from '../src/game/OceanLife.ts';
import { createGullFlight, gullIsOffscreen, gullPosition } from '../src/game/gullFlight.ts';
import { BOAT_WAKE_LIFETIME, PREVIEW_HEIGHT_RATIO, SEAGULL_INITIAL_DELAY, SEAGULL_INTERVAL_MIN } from '../src/game/oceanSettings.ts';
import { previewHeight, sitesInChunk } from '../src/game/ocean.ts';

test('boat wake keeps voyage history, fades after stopping, and resets on jumps or reduced motion',()=>{
  const wake=new OceanWake(true);
  try{
    for(let i=0;i<30;i++)wake.update(Math.sin(i*.1)*3,i*.5,i*.03,i*.1,true,false);
    assert.ok(wake.count>10,'moving creates a history rather than one boat-attached ripple');
    const positions=wake.mesh.geometry.getAttribute('position');
    const center=()=>({x:(positions.getX(0)+positions.getX(1)+positions.getX(2)+positions.getX(3))/4,z:(positions.getZ(0)+positions.getZ(1)+positions.getZ(2)+positions.getZ(3))/4});
    const before=center();
    wake.update(100,100,0,3,false,false);
    assert.deepEqual(center(),before,'foam expands around its original world position instead of following the boat');
    assert.ok([...wake.mesh.geometry.getAttribute('position').array].every(Number.isFinite));
    assert.ok(wake.mesh.geometry.drawRange.count>0);
    wake.update(100,100,0,3+BOAT_WAKE_LIFETIME,false,false);assert.equal(wake.count,0);assert.equal(wake.mesh.geometry.drawRange.count,0);
    wake.update(0,0,0,9,true,false);wake.update(1,0,0,9.1,true,false);assert.ok(wake.count>0);
    wake.reset();assert.equal(wake.count,0);assert.equal(wake.mesh.geometry.drawRange.count,0);
    wake.update(0,0,0,10,true,true);assert.equal(wake.count,0,'reduced-motion mode does not animate a wake');
  }finally{wake.dispose();}
});

function cameraFor(aspect=1.6,zoom=1){
  const camera=new THREE.OrthographicCamera(-19*aspect,19*aspect,19,-19,.1,500);
  camera.position.set(45,120,130);camera.lookAt(45,0,45);camera.zoom=zoom;camera.updateProjectionMatrix();camera.updateMatrixWorld();return camera;
}

test('new gull flights begin outside every viewport edge at actual flight height',()=>{
  for(const aspect of [.46,1,2.4])for(const zoom of [1,2.6]){
    const camera=cameraFor(aspect,zoom);
    for(const seed of [.02,.28,.54,.81]){
      const flight=createGullFlight(camera,6,10,seed,3.2,4);
      assert.ok(gullIsOffscreen(gullPosition(flight,10),camera,1.5),'the whole bird begins beyond the screen');
      assert.equal(flight.born,10,'flights are not backdated');assert.ok(Math.abs(flight.velocity.length()-3.2)<1e-9);
    }
  }
});

test('active gull world positions and speed are unchanged by zoom or resize',()=>{
  const camera=cameraFor(),life=new OceanLife({fishEnabled:true,seagullsEnabled:true});
  try{
    life.update(SEAGULL_INITIAL_DELAY,45,45,camera,[],false,()=>{});
    const gull=life.group.children.find(child=>child.name==='ocean-gull'&&child.visible);assert.ok(gull);
    const time=SEAGULL_INITIAL_DELAY+1;
    life.update(time,45,45,camera,[],false,()=>{});const before=gull.position.clone();
    camera.zoom=2.6;camera.left=-8;camera.right=8;camera.updateProjectionMatrix();camera.updateMatrixWorld();
    life.update(time,45,45,camera,[],false,()=>{});assert.deepEqual(gull.position.toArray(),before.toArray());
    life.update(time+1,45,45,camera,[],false,()=>{});assert.ok(Math.abs(gull.position.distanceTo(before)-3.2)<1e-8);
    assert.equal(life.group.children.filter(child=>child.name==='ocean-gull'&&child.visible).length,1,'another bird does not spawn on zoom');
  }finally{life.dispose();}
});

test('wildlife starts hidden, respects spawn gaps, toggles off, and resets between neighborhoods',()=>{
  const camera=cameraFor(),life=new OceanLife({fishEnabled:true,seagullsEnabled:true}),disabled=new OceanLife({fishEnabled:false,seagullsEnabled:false});
  try{
    life.update(0,45,45,camera,[],false,()=>{});assert.ok(life.group.children.filter(child=>child.name==='ocean-gull').every(child=>!child.visible));
    life.update(SEAGULL_INITIAL_DELAY,45,45,camera,[],false,()=>{});
    life.update(SEAGULL_INITIAL_DELAY+Math.min(2,SEAGULL_INTERVAL_MIN/2),45,45,camera,[],false,()=>{});
    assert.equal(life.group.children.filter(child=>child.name==='ocean-gull'&&child.visible).length,1);
    life.reset();assert.ok(life.group.children.filter(child=>child.name==='ocean-gull').every(child=>!child.visible));
    let calls=0;disabled.update(100,45,45,camera,[],false,()=>calls++);
    assert.equal(calls,0);assert.ok(disabled.group.children.every(child=>!child.visible),'both wildlife toggles suppress rendering');
    const wake=new OceanWake(false);try{wake.update(0,0,0,0,true,false);assert.equal(wake.count,0);}finally{wake.dispose();}
  }finally{life.dispose();disabled.dispose();}
});

test('island previews share a consistent relief ratio under the one orthographic camera',()=>{
  for(const site of sitesInChunk(0,0))assert.ok(Math.abs(previewHeight(site,site.x,site.z)/site.radius-PREVIEW_HEIGHT_RATIO)<1e-10);
});
