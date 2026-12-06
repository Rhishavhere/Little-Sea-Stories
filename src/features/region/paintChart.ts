import { densityAt, REGION_SIZE, WORLD_TRAVEL_LIMIT, regionAt } from '../../game/ocean';
import { chartToWorld, worldToChart, visibleChartRegions, type ChartView } from '../../game/regionMap';

interface BoatPoint {x:number;z:number}
const washes=new WeakMap<CanvasRenderingContext2D,HTMLCanvasElement>();

/** The same geography field, rendered as ink contours and watercolor-like density washes. */
export function paintChart(ctx:CanvasRenderingContext2D,width:number,height:number,view:ChartView,boat:BoatPoint,detail:boolean){
  ctx.clearRect(0,0,width,height);ctx.fillStyle='#e9e4d3';ctx.fillRect(0,0,width,height);
  const step=detail?10:6,columns=Math.ceil(width/step),rows=Math.ceil(height/step);
  const values=new Float32Array((columns+1)*(rows+1));
  for(let row=0;row<=rows;row++)for(let column=0;column<=columns;column++){
    const world=chartToWorld({x:column*step,y:row*step},view,width,height);
    values[row*(columns+1)+column]=Math.abs(world.x)>WORLD_TRAVEL_LIMIT||Math.abs(world.z)>WORLD_TRAVEL_LIMIT?-1:densityAt(world.x,world.z);
  }
  let wash=washes.get(ctx);if(!wash){wash=document.createElement('canvas');washes.set(ctx,wash);}
  wash.width=columns;wash.height=rows;const washContext=wash.getContext('2d')!,image=washContext.createImageData(columns,rows);
  for(let row=0;row<rows;row++)for(let column=0;column<columns;column++){
    const d=values[row*(columns+1)+column],index=(row*columns+column)*4;
    if(d<0){image.data.set([233,228,211,255],index);continue;}
    const t=Math.max(0,Math.min(1,(d-.12)/.73));
    const stops=t<.5?[[192,215,211],[174,201,184],t*2]:[[174,201,184],[113,156,139],(t-.5)*2];
    const a=stops[0] as number[],b=stops[1] as number[],f=stops[2] as number;
    image.data.set([Math.round(a[0]+(b[0]-a[0])*f),Math.round(a[1]+(b[1]-a[1])*f),Math.round(a[2]+(b[2]-a[2])*f),255],index);
  }
  washContext.putImageData(image,0,0);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(wash,0,0,width,height);
  // Interpolated density contours; these describe island-rich waters, not coastlines.
  const edgePoint=(a:number,b:number,level:number,ax:number,ay:number,bx:number,by:number)=>{const t=(level-a)/(b-a);return {x:ax+(bx-ax)*t,y:ay+(by-ay)*t};};
  for(const level of [.25,.4,.55,.7,.82]){
    ctx.beginPath();
    for(let row=0;row<rows;row++)for(let column=0;column<columns;column++){
      const index=row*(columns+1)+column,values4=[values[index],values[index+1],values[index+columns+2],values[index+columns+1]];
      if(values4.some(value=>value<0))continue;
      const x=column*step,y=row*step,corners=[[x,y],[x+step,y],[x+step,y+step],[x,y+step]],crossings:{x:number;y:number}[]=[];
      for(let edge=0;edge<4;edge++){const next=(edge+1)%4,a=values4[edge],b=values4[next];if((a<level)!==(b<level))crossings.push(edgePoint(a,b,level,...corners[edge] as [number,number],...corners[next] as [number,number]));}
      for(let i=0;i+1<crossings.length;i+=2){ctx.moveTo(crossings[i].x,crossings[i].y);ctx.lineTo(crossings[i+1].x,crossings[i+1].y);}
    }
    ctx.strokeStyle=level>=.55?'#486f5b40':'#688e893d';ctx.lineWidth=detail?1:.7;ctx.stroke();
  }
  const pixels=height/(view.halfHeight*2),region=regionAt(boat.x,boat.z),match=/^r(-?\d+)_(-?\d+)$/.exec(region)!;
  const topLeft=worldToChart(Number(match[1])*REGION_SIZE,Number(match[2])*REGION_SIZE,view,width,height);
  ctx.fillStyle='#ffefd918';ctx.fillRect(topLeft.x,topLeft.y,REGION_SIZE*pixels,REGION_SIZE*pixels);
  ctx.strokeStyle='#536d5d66';ctx.lineWidth=detail?1:.6;ctx.setLineDash([3,5]);ctx.strokeRect(topLeft.x,topLeft.y,REGION_SIZE*pixels,REGION_SIZE*pixels);ctx.setLineDash([]);
  if(detail){
    const {labels,stride,regionPixels}=visibleChartRegions(view,width,height);
    // Region lines stay subtle and are only drawn while readable.
    if(stride===1){
      ctx.beginPath();ctx.strokeStyle='#496c5c21';ctx.setLineDash([2,7]);
      for(const label of labels){const p=worldToChart(label.x-REGION_SIZE/2,label.z-REGION_SIZE/2,view,width,height);ctx.rect(p.x,p.y,regionPixels,regionPixels);}
      ctx.stroke();ctx.setLineDash([]);
    }
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(const label of labels){
      const p=worldToChart(label.x,label.z,view,width,height);if(p.x<65||p.x>width-65||p.y<120||p.y>height-100)continue;
      ctx.font=`italic ${width<600?13:15}px Georgia, serif`;ctx.lineWidth=5;ctx.strokeStyle='#e8eddaaa';ctx.strokeText(label.name,p.x,p.y);ctx.fillStyle='#34584e';ctx.fillText(label.name,p.x,p.y);
      ctx.font='8px monospace';ctx.fillStyle='#486f65b8';ctx.fillText(label.id,p.x,p.y+17);
    }
  }
  const point=worldToChart(boat.x,boat.z,view,width,height);
  if(point.x>-12&&point.x<width+12&&point.y>-12&&point.y<height+12){
    ctx.beginPath();ctx.arc(point.x,point.y,detail?9:5,0,Math.PI*2);ctx.fillStyle='#f7f0de';ctx.fill();ctx.lineWidth=1.3;ctx.strokeStyle='#8e704d';ctx.stroke();
    ctx.beginPath();ctx.moveTo(point.x,point.y-4);ctx.lineTo(point.x+3,point.y+3);ctx.lineTo(point.x-3,point.y+3);ctx.closePath();ctx.fillStyle='#8e704d';ctx.fill();
    if(detail){ctx.font='italic 11px Georgia, serif';ctx.textAlign='left';ctx.fillStyle='#705d41';ctx.fillText('You are here',point.x+15,point.y+1);}
  }
  // A fine chart border also makes the current prototype's extent explicit at large scales.
  const corner=worldToChart(-WORLD_TRAVEL_LIMIT,-WORLD_TRAVEL_LIMIT,view,width,height);
  ctx.strokeStyle='#59766366';ctx.lineWidth=1;ctx.strokeRect(corner.x,corner.y,WORLD_TRAVEL_LIMIT*2*pixels,WORLD_TRAVEL_LIMIT*2*pixels);
}
