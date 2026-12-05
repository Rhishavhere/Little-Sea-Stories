import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMERA_HEIGHT, CAMERA_RADIUS, clampFrontAngle, DEFAULT_FRONT_ANGLE, frontCameraOffset, MAX_FRONT_ANGLE, MIN_FRONT_ANGLE, orbitCameraAngle, panCameraDelta } from '../src/game/camera.ts';

test('default orthographic framing preserves the original camera offset',()=>{
  const p=frontCameraOffset(DEFAULT_FRONT_ANGLE);
  assert.ok(Math.abs(p.x-23)<1e-9);
  assert.equal(p.y,31);
  assert.ok(Math.abs(p.z-34)<1e-9);
});

test('orbit stays in the front half, with constant radius and elevation',()=>{
  for(let degrees=-1080;degrees<=1080;degrees+=3){
    const p=frontCameraOffset(degrees);
    assert.ok(p.z>=-1e-10,'never enter the rear half of the island');
    assert.equal(p.y,CAMERA_HEIGHT,'camera cannot change its height');
    assert.ok(Math.abs(Math.hypot(p.x,p.z)-CAMERA_RADIUS)<1e-9);
  }
  assert.equal(clampFrontAngle(-500),MIN_FRONT_ANGLE);
  assert.equal(clampFrontAngle(500),MAX_FRONT_ANGLE);
  assert.equal(clampFrontAngle(NaN),DEFAULT_FRONT_ANGLE);
});

test('vertical panning is inverted in camera space throughout the front arc',()=>{
  for(const angle of [MIN_FRONT_ANGLE,0,DEFAULT_FRONT_ANGLE,MAX_FRONT_ANGLE]){
    const p=frontCameraOffset(angle);
    const delta=panCameraDelta(0,10,0.1,angle);
    assert.ok(delta.x*p.x+delta.z*p.z<0,'dragging down moves the target away from the camera');
    const opposite=panCameraDelta(0,-10,0.1,angle);
    assert.ok(Math.abs(opposite.x+delta.x)<1e-9);
    assert.ok(Math.abs(opposite.z+delta.z)<1e-9);
  }
});

test('horizontal panning stays unchanged and follows the current viewing angle',()=>{
  for(const angle of [MIN_FRONT_ANGLE,0,DEFAULT_FRONT_ANGLE,MAX_FRONT_ANGLE]){
    const radians=angle*Math.PI/180;
    const delta=panCameraDelta(10,0,0.1,angle);
    assert.ok(Math.abs(delta.x+Math.cos(radians))<1e-9);
    assert.ok(Math.abs(delta.z-Math.sin(radians))<1e-9);
  }
});

test('drag orbit covers only 45 degrees either side of the initial view',()=>{
  assert.equal(MAX_FRONT_ANGLE-MIN_FRONT_ANGLE,90);
  assert.equal(orbitCameraAngle(DEFAULT_FRONT_ANGLE,10000),MIN_FRONT_ANGLE);
  assert.equal(orbitCameraAngle(DEFAULT_FRONT_ANGLE,-10000),MAX_FRONT_ANGLE);
  assert.equal(orbitCameraAngle(DEFAULT_FRONT_ANGLE,0),DEFAULT_FRONT_ANGLE);
  assert.ok(orbitCameraAngle(DEFAULT_FRONT_ANGLE,20)<DEFAULT_FRONT_ANGLE);
});
