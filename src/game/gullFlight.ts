import * as THREE from 'three';

export interface GullFlight { start: THREE.Vector3; velocity: THREE.Vector3; born: number; duration: number }

/** Project an offscreen point onto the bird's own height plane, not the sea plane. */
export function createGullFlight(camera: THREE.OrthographicCamera,height: number,time: number,seed: number,speed: number,margin: number): GullFlight {
  const halfWidth=(camera.right-camera.left)/(2*camera.zoom),halfHeight=(camera.top-camera.bottom)/(2*camera.zoom);
  const padX=margin/halfWidth,padY=margin/halfHeight;
  const edge=Math.floor(seed*4)%4,along=Math.sin(seed*173.7)*.65,exitAlong=Math.sin(seed*291.3+2)*.65;
  const start=new THREE.Vector2(),end=new THREE.Vector2();
  if(edge<2){const side=edge===0?-1:1;start.set(side*(1+padX),along);end.set(-side*(1+padX),exitAlong);}
  else{const side=edge===2?-1:1;start.set(along,side*(1+padY));end.set(exitAlong,-side*(1+padY));}
  const plane=new THREE.Plane(new THREE.Vector3(0,1,0),-height),ray=new THREE.Raycaster();
  const pointAt=(point:THREE.Vector2)=>{ray.setFromCamera(point,camera);const hit=new THREE.Vector3();ray.ray.intersectPlane(plane,hit);return hit;};
  const origin=pointAt(start),destination=pointAt(end),delta=destination.sub(origin),distance=delta.length();
  return {start:origin,velocity:delta.normalize().multiplyScalar(Math.max(.1,speed)),born:time,duration:distance/Math.max(.1,speed)};
}

/** Camera-independent trajectory: changing zoom cannot rearrange or accelerate it. */
export function gullPosition(flight:GullFlight,time:number,target=new THREE.Vector3()): THREE.Vector3 {
  return target.copy(flight.start).addScaledVector(flight.velocity,Math.max(0,time-flight.born));
}

export function gullIsOffscreen(position:THREE.Vector3,camera:THREE.OrthographicCamera,margin:number): boolean {
  const projected=position.clone().project(camera);
  const padX=margin/((camera.right-camera.left)/(2*camera.zoom)),padY=margin/((camera.top-camera.bottom)/(2*camera.zoom));
  return Math.abs(projected.x)>1+padX||Math.abs(projected.y)>1+padY;
}
