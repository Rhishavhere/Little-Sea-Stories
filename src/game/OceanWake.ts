import * as THREE from 'three';
import { BOAT_WAKE_ENABLED,BOAT_WAKE_LIFETIME,BOAT_WAKE_OPACITY,BOAT_WAKE_SPREAD } from './oceanSettings.ts';

interface WakePoint {x:number;z:number;heading:number;born:number}
/** Two soft foam ribbons retain the actual curved voyage and fade in world space. */
export class OceanWake {
  readonly mesh: THREE.Mesh;
  private points: WakePoint[]=[];
  private geometry=new THREE.BufferGeometry();
  private material=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:BOAT_WAKE_OPACITY,depthWrite:false,side:THREE.DoubleSide});
  private enabled:boolean;
  private positions=new Float32Array(64*12);
  private colors=new Float32Array(64*16);
  private lastBorn=-1;

  constructor(enabled=BOAT_WAKE_ENABLED){
    this.enabled=enabled;
    const indices:number[]=[];
    for(let i=0;i<63;i++)for(let side=0;side<2;side++){const a=i*4+side*2,b=a+4;indices.push(a,b,a+1,a+1,b,b+1);}
    this.geometry.setAttribute('position',new THREE.BufferAttribute(this.positions,3));
    this.geometry.setAttribute('color',new THREE.BufferAttribute(this.colors,4));this.geometry.setIndex(indices);this.geometry.setDrawRange(0,0);
    this.mesh=new THREE.Mesh(this.geometry,this.material);this.mesh.frustumCulled=false;this.mesh.renderOrder=2;
  }

  reset(){this.points=[];this.lastBorn=-1;this.geometry.setDrawRange(0,0);}
  get count(){return this.points.length;}
  update(x:number,z:number,heading:number,time:number,moving:boolean,reducedMotion:boolean){
    if(reducedMotion||!this.enabled){this.reset();return;}
    const lifetime=Math.max(.1,BOAT_WAKE_LIFETIME);
    this.points=this.points.filter(p=>time-p.born<lifetime);
    const last=this.points[this.points.length-1];
    if(moving&&time-this.lastBorn>.065&&(!last||Math.hypot(x-last.x,z-last.z)>.28)){
      this.points.push({x,z,heading,born:time});this.lastBorn=time;if(this.points.length>64)this.points.shift();
    }
    const white=new THREE.Color('#dcfff1');
    this.points.forEach((point,i)=>{
      const age=time-point.born,spread=.43+age*BOAT_WAKE_SPREAD,thickness=.09+age*.09;
      const forwardX=Math.sin(point.heading),forwardZ=Math.cos(point.heading),normalX=forwardZ,normalZ=-forwardX;
      const fade=Math.pow(Math.max(0,1-age/lifetime),1.8)*Math.min(1,age*6)*(.65+.18*Math.sin(i*1.9));
      for(let side=0;side<2;side++)for(let edge=0;edge<2;edge++){
        const vertex=i*4+side*2+edge,offset=(side?1:-1)*(spread+(edge?thickness:-thickness));
        this.positions.set([point.x-forwardX*.9+normalX*offset,.085,point.z-forwardZ*.9+normalZ*offset],vertex*3);
        this.colors.set([white.r,white.g,white.b,fade*(edge?.12:1)],vertex*4);
      }
    });
    this.geometry.setDrawRange(0,Math.max(0,this.points.length-1)*12);
    this.geometry.getAttribute('position').needsUpdate=true;this.geometry.getAttribute('color').needsUpdate=true;
  }

  dispose(){this.geometry.dispose();this.material.dispose();}
}
