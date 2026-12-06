import { REGION_SIZE, WORLD_TRAVEL_LIMIT, regionName } from './ocean.ts';

export interface ChartView {x:number;z:number;halfHeight:number}
export interface ChartPoint {x:number;y:number}
export const CHART_INITIAL_HALF_HEIGHT=REGION_SIZE*2.5;
export const CHART_MIN_HALF_HEIGHT=REGION_SIZE*.65;
// Keep discovery local: even the widest chart view shows neighborhoods, never the entire sea.
export const CHART_MAX_HALF_HEIGHT=REGION_SIZE*3;

export function chartOverview(x:number,z:number):ChartView{return {x,z,halfHeight:CHART_INITIAL_HALF_HEIGHT};}
export function clampChart(view:ChartView):ChartView{
  return {x:Math.max(-WORLD_TRAVEL_LIMIT,Math.min(WORLD_TRAVEL_LIMIT,view.x)),z:Math.max(-WORLD_TRAVEL_LIMIT,Math.min(WORLD_TRAVEL_LIMIT,view.z)),halfHeight:Math.max(CHART_MIN_HALF_HEIGHT,Math.min(CHART_MAX_HALF_HEIGHT,view.halfHeight))};
}
export function chartToWorld(point:ChartPoint,view:ChartView,width:number,height:number){
  const units=view.halfHeight*2/Math.max(1,height);return {x:view.x+(point.x-width/2)*units,z:view.z+(point.y-height/2)*units};
}
export function worldToChart(x:number,z:number,view:ChartView,width:number,height:number):ChartPoint{
  const pixels=Math.max(1,height)/(view.halfHeight*2);return {x:width/2+(x-view.x)*pixels,y:height/2+(z-view.z)*pixels};
}
export function panChart(view:ChartView,dx:number,dy:number,_width:number,height:number):ChartView{
  const units=view.halfHeight*2/Math.max(1,height);return clampChart({...view,x:view.x-dx*units,z:view.z-dy*units});
}
export function zoomChart(view:ChartView,factor:number,anchor:ChartPoint,width:number,height:number):ChartView{
  const before=chartToWorld(anchor,view,width,height),next=clampChart({...view,halfHeight:view.halfHeight*factor}),after=chartToWorld(anchor,next,width,height);
  return clampChart({...next,x:next.x+before.x-after.x,z:next.z+before.z-after.z});
}

/** Decimate labels at huge scales rather than loading or drawing every region. */
export function visibleChartRegions(view:ChartView,width:number,height:number){
  const pixels=height/(view.halfHeight*2),regionPixels=REGION_SIZE*pixels;
  const stride=2**Math.max(0,Math.ceil(Math.log2(145/Math.max(.001,regionPixels))));
  const halfWidth=view.halfHeight*width/height,minX=Math.max(-WORLD_TRAVEL_LIMIT,view.x-halfWidth),maxX=Math.min(WORLD_TRAVEL_LIMIT,view.x+halfWidth);
  const minZ=Math.max(-WORLD_TRAVEL_LIMIT,view.z-view.halfHeight),maxZ=Math.min(WORLD_TRAVEL_LIMIT,view.z+view.halfHeight);
  const labels:{id:string;name:string;x:number;z:number}[]=[];
  for(let cz=Math.floor(minZ/REGION_SIZE/stride)*stride;cz<=Math.floor(maxZ/REGION_SIZE);cz+=stride){
    for(let cx=Math.floor(minX/REGION_SIZE/stride)*stride;cx<=Math.floor(maxX/REGION_SIZE);cx+=stride){
      const x=(cx+.5)*REGION_SIZE,z=(cz+.5)*REGION_SIZE;
      if(Math.abs(x)>WORLD_TRAVEL_LIMIT||Math.abs(z)>WORLD_TRAVEL_LIMIT)continue;
      const id=`r${cx}_${cz}`;labels.push({id,name:regionName(id),x,z});
    }
  }
  return {labels,stride,regionPixels};
}
