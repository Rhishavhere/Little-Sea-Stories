import * as THREE from 'three';
import type { Decoration } from './island';

const materials = new Map<string, THREE.MeshStandardMaterial>();
function material(color: string) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.92 }));
  return materials.get(color)!;
}
export function mesh(geometry: THREE.BufferGeometry, color: string, position: [number,number,number] = [0,0,0]) {
  const m = new THREE.Mesh(geometry, material(color));
  m.position.set(...position);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
const box = (w: number,h: number,d: number,c: string,p: [number,number,number]) => mesh(new THREE.BoxGeometry(w,h,d),c,p);
const ball = (r: number,c: string,p: [number,number,number]) => mesh(new THREE.IcosahedronGeometry(r,2),c,p);
const cylinder = (top: number,bottom: number,h: number,c: string,p: [number,number,number],segments=12) => mesh(new THREE.CylinderGeometry(top,bottom,h,segments),c,p);

export function makeDecoration(object: Decoration): THREE.Group {
  const group = new THREE.Group();
  group.userData.id = object.id;
  const { kind } = object;
  if (kind === 'tree') {
    group.add(cylinder(0.12,0.18,1.7,'#8c7951',[0,0.85,0]));
    const canopy = new THREE.Group();
    canopy.position.y = 1.7;
    const colors = ['#71975d','#88a969','#a2b77b'];
    [[0,0.35,0,1.0],[-0.5,0.15,0.15,0.7],[0.5,0.35,0.04,0.75],[0.1,0.1,0.5,0.7]].forEach(([x,y,z,r],i)=>{
      const b = ball(r,colors[i%3],[x,y,z]);
      b.scale.y = 1.1;
      canopy.add(b);
    });
    group.add(canopy);
    group.userData.sway = canopy;
  } else if (kind === 'pine') {
    group.add(cylinder(0.09,0.17,2.2,'#837357',[0,1.1,0]));
    for (let i=0;i<3;i++) group.add(mesh(new THREE.ConeGeometry(0.9-i*0.18,1.55,9),'#527d64',[0,1.2+i*0.55,0]));
  } else if (kind === 'rock') {
    const b=ball(0.8,'#a5aaa0',[0,0.3,0]); b.scale.set(1,0.7,0.8); b.rotation.z=0.2;
    group.add(b,ball(0.32,'#bec1ae',[0.65,0.14,0.1]));
  } else if (kind === 'flowers') {
    for (let i=0;i<9;i++) {
      const a=i*2.4, r=0.2+Math.sqrt(i)*0.18, x=Math.cos(a)*r,z=Math.sin(a)*r;
      group.add(cylinder(0.015,0.02,0.27,'#759557',[x,0.14,z],5));
      group.add(ball(0.085,['#f4e4a2','#f1ccba','#ececda'][i%3],[x,0.3,z]));
    }
  } else if (kind === 'cottage') {
    group.add(box(2,1.65,1.65,'#eee1c3',[0,0.85,0]));
    group.add(box(2.15,0.14,1.8,'#d0bf98',[0,0.12,0]));
    // A triangular prism runs along the depth of the house.
    const shape = new THREE.Shape(); shape.moveTo(-1.22,0);shape.lineTo(0,0.9);shape.lineTo(1.22,0);shape.closePath();
    const roofMesh=mesh(new THREE.ExtrudeGeometry(shape,{depth:2.05,bevelEnabled:true,bevelSize:0.04,bevelThickness:0.04,bevelSegments:1}),'#b77e64',[0,1.65,-1.02]);
    group.add(roofMesh);
    group.add(box(0.38,0.85,0.08,'#73958b',[-0.32,0.55,0.86]));
    for(const x of [-0.68,0.66]) {
      group.add(box(0.4,0.43,0.08,'#8b9d88',[x,1.08,0.87]));
      group.add(box(0.3,0.31,0.09,'#f4dc98',[x,1.08,0.92]));
      group.add(box(0.035,0.35,0.1,'#dfd7b7',[x,1.08,0.97]));
    }
    group.add(box(0.25,0.8,0.29,'#d6c9ac',[0.65,2.27,-0.36]));
    group.add(box(0.38,0.1,0.4,'#bcae96',[0.65,2.7,-0.36]));
    const step=box(0.65,0.15,0.38,'#c0b899',[-0.32,0.12,1.06]);group.add(step);
  } else if (kind === 'lighthouse') {
    group.add(cylinder(0.56,0.9,0.28,'#b1b4a1',[0,0.14,0]));
    group.add(cylinder(0.38,0.62,3.7,'#eee6cc',[0,2,0]));
    group.add(cylinder(0.43,0.48,0.55,'#b57862',[0,2.8,0]));
    group.add(cylinder(0.75,0.7,0.14,'#87968c',[0,3.88,0]));
    group.add(cylinder(0.43,0.43,0.65,'#dcd7a5',[0,4.22,0]));
    for(let i=0;i<6;i++) {const a=i*Math.PI/3;group.add(cylinder(0.025,0.025,0.7,'#526f67',[Math.sin(a)*0.44,4.22,Math.cos(a)*0.44],5));}
    group.add(mesh(new THREE.ConeGeometry(0.67,0.6,12),'#617d72',[0,4.83,0]));
    group.add(box(0.21,0.45,0.06,'#78968b',[0,0.65,0.61]));
  } else if (kind === 'bench') {
    group.add(box(1.25,0.1,0.44,'#be9e71',[0,0.45,0]));
    group.add(box(1.25,0.3,0.09,'#be9e71',[0,0.75,-0.23]));
    for(const x of [-0.45,0.45]) group.add(box(0.09,0.48,0.3,'#6e8474',[x,0.24,0]));
  } else if (kind === 'dock') {
    for(let i=0;i<10;i++) group.add(box(1.1,0.12,0.28,i%2?'#b59d75':'#c3aa80',[0,0.13,i*0.31]));
    for(const x of [-0.48,0.48]) for(const z of [0,2.6]) group.add(cylinder(0.06,0.075,1,'#9b825d',[x,-0.05,z],7));
    const boat = new THREE.Group();boat.position.set(1.2,-0.2,2.5);
    const hull=ball(0.7,'#9b7957',[0,0,0]);hull.scale.set(0.55,0.3,1.4);boat.add(hull);
    const inside=ball(0.62,'#ccb78b',[0,0.09,0]);inside.scale.set(0.5,0.18,1.3);boat.add(inside);
    boat.add(box(0.55,0.06,0.18,'#937b57',[0,0.2,0]));group.add(boat);group.userData.boat=boat;
  }
  group.scale.setScalar(object.scale);
  group.rotation.y = object.rotation;
  return group;
}

export function makeStoryMarker(index: number): THREE.Group {
  const group = new THREE.Group();
  group.add(cylinder(0.035,0.045,1.35,'#967b53',[0,0.68,0],7));
  const flag=box(0.68,0.4,0.035,'#e7b781',[0.31,1.17,0]);group.add(flag);
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
  const ctx=canvas.getContext('2d')!;ctx.fillStyle='#35584a';ctx.font='bold 44px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(index+1),32,33);
  const texture=new THREE.CanvasTexture(canvas);
  const label=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:false}));label.position.set(0.31,1.18,0.04);label.scale.set(0.35,0.35,1);group.add(label);
  return group;
}

export function disposeGroup(group: THREE.Object3D) {
  group.traverse(o=>{
    if(o instanceof THREE.Mesh) o.geometry.dispose();
    if(o instanceof THREE.Sprite) {o.material.map?.dispose();o.material.dispose();}
  });
}

export function disposeSharedMaterials() {
  for(const m of materials.values()) m.dispose();
  materials.clear();
}
