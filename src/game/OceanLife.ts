import * as THREE from 'three';
import { previewHeight, randomAt, type Site } from './ocean.ts';
import { createGullFlight, gullIsOffscreen, gullPosition, type GullFlight } from './gullFlight.ts';
import { FISH_ENABLED, FISH_OPACITY, SEAGULLS_ENABLED, SEAGULL_MAX_ACTIVE, SEAGULL_INITIAL_DELAY, SEAGULL_INTERVAL_MIN, SEAGULL_INTERVAL_MAX, SEAGULL_SPEED, SEAGULL_SPAWN_MARGIN } from './oceanSettings.ts';

interface Gull {group:THREE.Group;left:THREE.Group;right:THREE.Group;flight:GullFlight|null;index:number}
interface LifeOptions {fishEnabled:boolean;seagullsEnabled:boolean}
/** Small flocks cross the current view; schools of fish remain tied to world coordinates. */
export class OceanLife {
  readonly group=new THREE.Group();
  private gulls: Gull[]=[];
  private fish: THREE.InstancedMesh;
  private matrix=new THREE.Object3D();
  private lastCall=-12;
  private nextSpawn=SEAGULL_INITIAL_DELAY;
  private lastTime=0;
  private flightSerial=0;
  private options:LifeOptions;

  constructor(options:Partial<LifeOptions>={}){
    this.options={fishEnabled:FISH_ENABLED,seagullsEnabled:SEAGULLS_ENABLED,...options};
    const white=new THREE.MeshStandardMaterial({color:'#fcf6df',roughness:.9}),tips=new THREE.MeshStandardMaterial({color:'#657f83',roughness:1});
    const wing=new THREE.Shape();wing.moveTo(0,0);wing.quadraticCurveTo(.48,.25,1.05,-.15);wing.lineTo(.4,-.15);wing.closePath();
    const wingGeometry=new THREE.ShapeGeometry(wing,6);wingGeometry.rotateX(-Math.PI/2);
    for(let i=0;i<Math.max(0,Math.min(8,Math.floor(SEAGULL_MAX_ACTIVE)));i++){
      const group=new THREE.Group(),body=new THREE.Mesh(new THREE.SphereGeometry(.14,7,5),white);body.scale.set(.8,.75,2.4);body.castShadow=true;group.add(body);
      const left=new THREE.Group(),right=new THREE.Group();
      for(const [pivot,side] of [[left,-1],[right,1]] as [THREE.Group,number][]){
        const feather=new THREE.Mesh(wingGeometry,white);feather.scale.x=side;feather.castShadow=true;pivot.add(feather);group.add(pivot);
        const tip=new THREE.Mesh(new THREE.SphereGeometry(.09,5,3),tips);tip.position.set(side*.93,0,.1);tip.scale.set(1.3,.4,1.8);pivot.add(tip);
      }
      group.name='ocean-gull';group.visible=false;this.group.add(group);this.gulls.push({group,left,right,flight:null,index:i});
    }
    const shape=new THREE.Shape();shape.moveTo(0,.65);shape.bezierCurveTo(.24,.37,.2,-.1,.06,-.32);shape.lineTo(.24,-.6);shape.lineTo(0,-.5);shape.lineTo(-.24,-.6);shape.lineTo(-.06,-.32);shape.bezierCurveTo(-.2,-.1,-.24,.37,0,.65);
    const geometry=new THREE.ShapeGeometry(shape,6);geometry.rotateX(-Math.PI/2);
    const material=new THREE.MeshBasicMaterial({color:'#125f78',transparent:true,opacity:FISH_OPACITY,depthWrite:false,side:THREE.DoubleSide});
    this.fish=new THREE.InstancedMesh(geometry,material,90);this.fish.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.fish.frustumCulled=false;this.fish.renderOrder=1;this.group.add(this.fish);
  }

  reset(){for(const gull of this.gulls){gull.flight=null;gull.group.visible=false;}this.nextSpawn=this.lastTime+SEAGULL_INITIAL_DELAY;}

  update(time:number,x:number,z:number,camera:THREE.OrthographicCamera,sites:readonly Site[],reducedMotion:boolean,onGull:(pan:number)=>void){
    this.lastTime=time;
    if(this.options.seagullsEnabled&&time>=this.nextSpawn){
      const available=this.gulls.find(gull=>!gull.flight);
      if(available){
        const serial=this.flightSerial++,seed=randomAt(serial,0,1903);
        available.flight=createGullFlight(camera,5+available.index*.4,time,seed,SEAGULL_SPEED,Math.max(2,SEAGULL_SPAWN_MARGIN));
        const minimum=Math.max(1,SEAGULL_INTERVAL_MIN),maximum=Math.max(minimum,SEAGULL_INTERVAL_MAX);
        this.nextSpawn=time+minimum+randomAt(serial,0,1987)*(maximum-minimum);
      }
    }
    for(const gull of this.gulls){
      const flight=gull.flight;gull.group.visible=this.options.seagullsEnabled&&!!flight;
      if(!flight||!this.options.seagullsEnabled)continue;
      gullPosition(flight,time,gull.group.position);
      // Retire beyond the edge, never remove an on-screen bird because a timer expired.
      if(time-flight.born>=flight.duration&&gullIsOffscreen(gull.group.position,camera,1.5)){gull.flight=null;gull.group.visible=false;continue;}
      gull.group.rotation.y=Math.atan2(flight.velocity.x,flight.velocity.z);
      gull.left.rotation.z=Math.sin(time*3.2+gull.index*1.7)*.28;gull.right.rotation.z=-gull.left.rotation.z;
      if(!reducedMotion&&!gullIsOffscreen(gull.group.position,camera,0)&&time-this.lastCall>18){
        this.lastCall=time;const screen=gull.group.position.clone().project(camera);onGull(Math.max(-.8,Math.min(.8,screen.x)));
      }
    }
    this.fish.visible=this.options.fishEnabled;
    if(!this.options.fishEnabled){this.fish.count=0;return;}
    // Five-by-five world cells, with small groups swimming lazily over the reef tint.
    let count=0;const cellX=Math.floor(x/18),cellZ=Math.floor(z/18);
    for(let cz=cellZ-2;cz<=cellZ+2;cz++)for(let cx=cellX-2;cx<=cellX+2;cx++){
      const seed=randomAt(cx,cz,2213);if(seed<.38)continue;
      const direction=seed*Math.PI*2,phase=time*(.11+seed*.07)+seed*25;
      for(let i=0;i<3;i++){
        const px=(cx+.5)*18+Math.sin(phase)*3+i*.7,pz=(cz+.5)*18+Math.cos(phase*.8)*2+i*.32;
        const dry=sites.some(site=>Math.abs(px-site.x)<site.radius*1.4&&Math.abs(pz-site.z)<site.radius*1.4&&previewHeight(site,px,pz)>-.05);
        this.matrix.position.set(px,.076,pz);this.matrix.rotation.set(0,direction+Math.sin(phase)*.3,0);this.matrix.scale.setScalar(dry?0:.4+seed*.43);this.matrix.updateMatrix();this.fish.setMatrixAt(count++,this.matrix.matrix);
      }
    }
    this.fish.count=count;this.fish.instanceMatrix.needsUpdate=true;
  }

  dispose(){
    const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
    this.group.traverse(object=>{if(object instanceof THREE.Mesh){geometries.add(object.geometry);for(const material of Array.isArray(object.material)?object.material:[object.material])materials.add(material);}});
    geometries.forEach(geometry=>geometry.dispose());materials.forEach(material=>material.dispose());this.fish.dispose();
  }
}
