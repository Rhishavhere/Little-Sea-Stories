import { previewHeight, type Site } from './ocean.ts';
import { BOAT_CLEARANCE, STEER_LOOKAHEAD } from './oceanSettings.ts';

export interface SeaPoint { x: number; z: number }
export interface SeaBounds { minX: number; maxX: number; minZ: number; maxZ: number }
const EPSILON = .04;

/** Ease along the shortest yaw arc, with the same response at any frame rate. */
export function easeBoatHeading(current: number,target: number,dt: number,response: number): number {
  const difference=Math.atan2(Math.sin(target-current),Math.cos(target-current));
  return current+difference*(1-Math.exp(-response*Math.max(0,dt)));
}

/** Match the rendered dry terrain, then expand for the boat hull. Cached per streamed chunk. */
export function islandBounds(site: Site): SeaBounds {
  const diameter=site.radius*2.75,step=diameter/36;
  let minX=site.x,maxX=site.x,minZ=site.z,maxZ=site.z;
  for(let row=0;row<=36;row++)for(let column=0;column<=36;column++){
    const x=site.x-diameter/2+column*step,z=site.z-diameter/2+row*step;
    if(previewHeight(site,x,z)<.04)continue;
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
  }
  const margin=BOAT_CLEARANCE+step;
  return {minX:minX-margin,maxX:maxX+margin,minZ:minZ-margin,maxZ:maxZ+margin};
}

export function insideBounds(p: SeaPoint,b: SeaBounds): boolean {
  return p.x>b.minX&&p.x<b.maxX&&p.z>b.minZ&&p.z<b.maxZ;
}

/** Swept segment test, so a fast frame cannot skip through an island. */
export function crossesBounds(a: SeaPoint,b: SeaPoint,box: SeaBounds): boolean {
  let enter=0,exit=1;
  for(const [start,delta,min,max] of [[a.x,b.x-a.x,box.minX,box.maxX],[a.z,b.z-a.z,box.minZ,box.maxZ]]){
    if(Math.abs(delta)<1e-9){if(start<=min||start>=max)return false;continue;}
    const one=(min-start)/delta,two=(max-start)/delta;
    enter=Math.max(enter,Math.min(one,two));exit=Math.min(exit,Math.max(one,two));
    if(enter>=exit)return false;
  }
  return exit>0&&enter<1;
}

/** Recover an old camera save or an arrival that happens to overlap visible land. */
export function waterPosition(point: SeaPoint,boxes: readonly SeaBounds[]): SeaPoint {
  let result={...point};
  for(let pass=0;pass<boxes.length+1;pass++){
    const box=boxes.find(box=>insideBounds(result,box));if(!box)break;
    const exits=[{x:box.minX-EPSILON,z:result.z},{x:box.maxX+EPSILON,z:result.z},{x:result.x,z:box.minZ-EPSILON},{x:result.x,z:box.maxZ+EPSILON}];
    exits.sort((a,b)=>Math.hypot(a.x-result.x,a.z-result.z)-Math.hypot(b.x-result.x,b.z-result.z));
    result=exits.find(p=>!boxes.some(other=>insideBounds(p,other)))??exits[0];
  }
  return result;
}

/** A small visibility graph finds a short route around neighboring rectangular island bounds. */
export function sailStep(position: SeaPoint,direction: SeaPoint,distance: number,allBoxes: readonly SeaBounds[]): SeaPoint {
  const length=Math.hypot(direction.x,direction.z);
  if(length<1e-6||distance<=0)return {...position};
  const dx=direction.x/length,dz=direction.z/length;
  const boxes=allBoxes.filter(b=>Math.hypot(Math.max(b.minX-position.x,0,position.x-b.maxX),Math.max(b.minZ-position.z,0,position.z-b.maxZ))<STEER_LOOKAHEAD+16);
  const start=waterPosition(position,boxes);
  let goal={x:start.x+dx*STEER_LOOKAHEAD,z:start.z+dz*STEER_LOOKAHEAD};
  // If the lookahead ends in land, extend it through the far side instead of aiming inland.
  for(let pass=0;pass<boxes.length+1;pass++){
    const box=boxes.find(b=>insideBounds(goal,b));if(!box)break;
    const tx=Math.abs(dx)>1e-6?((dx>0?box.maxX:box.minX)-goal.x)/dx:Infinity;
    const tz=Math.abs(dz)>1e-6?((dz>0?box.maxZ:box.minZ)-goal.z)/dz:Infinity;
    const advance=Math.min(tx,tz)+.1;goal={x:goal.x+dx*advance,z:goal.z+dz*advance};
  }
  const clear=(a:SeaPoint,b:SeaPoint)=>!boxes.some(box=>crossesBounds(a,b,box));
  const nodes=[start,goal,...boxes.flatMap(b=>[
    {x:b.minX-EPSILON,z:b.minZ-EPSILON},{x:b.maxX+EPSILON,z:b.minZ-EPSILON},
    {x:b.maxX+EPSILON,z:b.maxZ+EPSILON},{x:b.minX-EPSILON,z:b.maxZ+EPSILON},
  ]).filter(p=>!boxes.some(b=>insideBounds(p,b)))];
  let waypoint=goal;
  if(!clear(start,goal)){
    const costs=nodes.map(()=>Infinity),previous=nodes.map(()=>-1),visited=new Set<number>();costs[0]=0;
    for(let pass=0;pass<nodes.length;pass++){
      let current=-1;for(let i=0;i<nodes.length;i++)if(!visited.has(i)&&(current<0||costs[i]<costs[current]))current=i;
      if(current<0||!Number.isFinite(costs[current]))break;
      if(current===1)break;visited.add(current);
      for(let i=1;i<nodes.length;i++){
        if(visited.has(i)||!clear(nodes[current],nodes[i]))continue;
        const cost=costs[current]+Math.hypot(nodes[i].x-nodes[current].x,nodes[i].z-nodes[current].z);
        if(cost<costs[i]){costs[i]=cost;previous[i]=current;}
      }
    }
    if(previous[1]<0)return start;
    let next=1;while(previous[next]>0)next=previous[next];waypoint=nodes[next];
  }
  const remaining=Math.hypot(waypoint.x-start.x,waypoint.z-start.z),step=Math.min(distance,remaining);
  if(remaining<1e-8)return start;
  const end={x:start.x+(waypoint.x-start.x)/remaining*step,z:start.z+(waypoint.z-start.z)/remaining*step};
  return clear(start,end)?end:start;
}
