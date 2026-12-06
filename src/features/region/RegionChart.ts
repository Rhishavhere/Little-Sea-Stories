import { clampChart,panChart,zoomChart,type ChartView } from '../../game/regionMap';
import { paintChart } from './paintChart';

/** Event-driven 2D atlas. It never changes the boat or requests authored island data. */
export class RegionChart {
  private canvas:HTMLCanvasElement;
  private context:CanvasRenderingContext2D;
  private view:ChartView;
  private boat:{x:number;z:number};
  private onView:(view:ChartView)=>void;
  private observer:ResizeObserver;
  private width=1;
  private height=1;
  private frame=0;
  private pointers=new Map<number,{x:number;y:number}>();
  private last={x:0,y:0};
  private pinch=0;
  private gesture:'none'|'pan'|'pinch'='none';

  constructor(canvas:HTMLCanvasElement,view:ChartView,boat:{x:number;z:number},onView:(view:ChartView)=>void){
    this.canvas=canvas;this.view={...view};this.boat={...boat};this.onView=onView;
    const context=canvas.getContext('2d');if(!context)throw new Error('The region chart could not open in this browser.');this.context=context;
    this.observer=new ResizeObserver(this.resize);this.observer.observe(canvas);this.resize();
    canvas.addEventListener('pointerdown',this.onDown);canvas.addEventListener('pointermove',this.onMove);canvas.addEventListener('pointerup',this.onUp);canvas.addEventListener('pointercancel',this.onUp);canvas.addEventListener('lostpointercapture',this.onUp);canvas.addEventListener('wheel',this.onWheel,{passive:false});canvas.addEventListener('keydown',this.onKey);window.addEventListener('blur',this.onBlur);
  }
  private resize=()=>{
    this.width=Math.max(1,this.canvas.clientWidth);this.height=Math.max(1,this.canvas.clientHeight);
    const ratio=Math.min(devicePixelRatio,2);this.canvas.width=Math.round(this.width*ratio);this.canvas.height=Math.round(this.height*ratio);this.context.setTransform(ratio,0,0,ratio,0,0);
    this.view=clampChart(this.view);this.invalidate();
  };
  private invalidate(){if(!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=0;this.draw();});}
  private draw(){
    paintChart(this.context,this.width,this.height,this.view,this.boat,true);
    this.canvas.dataset.ready='true';this.canvas.dataset.mapX=String(this.view.x);this.canvas.dataset.mapZ=String(this.view.z);this.canvas.dataset.halfHeight=String(this.view.halfHeight);this.onView({...this.view});
  }
  zoom(factor:number,point={x:this.width/2,y:this.height/2}){this.view=zoomChart(this.view,factor,point,this.width,this.height);this.invalidate();}
  locate(){this.view={...this.view,x:this.boat.x,z:this.boat.z};this.invalidate();}
  locateIsland(x:number,z:number){this.view=clampChart({...this.view,x,z});this.invalidate();}
  private local(x:number,y:number){const rect=this.canvas.getBoundingClientRect();return {x:x-rect.left,y:y-rect.top};}
  private pair(){const points=[...this.pointers.values()];return {mid:{x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2},distance:Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y)};}
  private onDown=(event:PointerEvent)=>{
    if(event.button!==0)return;this.canvas.focus({preventScroll:true});this.canvas.setPointerCapture(event.pointerId);this.pointers.set(event.pointerId,this.local(event.clientX,event.clientY));
    if(this.pointers.size>1){this.gesture='pinch';const pair=this.pair();this.pinch=pair.distance;this.last=pair.mid;}
    else{this.gesture='pan';this.last=this.local(event.clientX,event.clientY);}this.canvas.style.cursor='grabbing';
  };
  private onMove=(event:PointerEvent)=>{
    if(!this.pointers.has(event.pointerId))return;this.pointers.set(event.pointerId,this.local(event.clientX,event.clientY));
    if(this.gesture==='pinch'&&this.pointers.size>1){
      const pair=this.pair();this.view=panChart(this.view,pair.mid.x-this.last.x,pair.mid.y-this.last.y,this.width,this.height);
      if(this.pinch>0&&pair.distance>0)this.view=zoomChart(this.view,this.pinch/pair.distance,pair.mid,this.width,this.height);this.pinch=pair.distance;this.last=pair.mid;
    }else if(this.gesture==='pan'){
      const point=this.local(event.clientX,event.clientY);this.view=panChart(this.view,point.x-this.last.x,point.y-this.last.y,this.width,this.height);this.last=point;
    }
    this.invalidate();
  };
  private onUp=(event:PointerEvent)=>{this.pointers.delete(event.pointerId);this.gesture=this.pointers.size?'pinch':'none';if(this.canvas.hasPointerCapture(event.pointerId))this.canvas.releasePointerCapture(event.pointerId);if(!this.pointers.size)this.canvas.style.cursor='grab';};
  private onBlur=()=>{this.pointers.clear();this.gesture='none';this.canvas.style.cursor='grab';};
  private onWheel=(event:WheelEvent)=>{event.preventDefault();this.zoom(Math.exp(Math.max(-160,Math.min(160,event.deltaY))*.0016),this.local(event.clientX,event.clientY));};
  private onKey=(event:KeyboardEvent)=>{
    const steps:Record<string,[number,number]>={ArrowLeft:[80,0],ArrowRight:[-80,0],ArrowUp:[0,80],ArrowDown:[0,-80]};
    if(steps[event.key]){this.view=panChart(this.view,...steps[event.key],this.width,this.height);this.invalidate();}
    else if(event.key==='+'||event.key==='=')this.zoom(.8);else if(event.key==='-')this.zoom(1.25);else return;event.preventDefault();
  };
  dispose(){
    cancelAnimationFrame(this.frame);this.observer.disconnect();const c=this.canvas;c.removeEventListener('pointerdown',this.onDown);c.removeEventListener('pointermove',this.onMove);c.removeEventListener('pointerup',this.onUp);c.removeEventListener('pointercancel',this.onUp);c.removeEventListener('lostpointercapture',this.onUp);c.removeEventListener('wheel',this.onWheel);c.removeEventListener('keydown',this.onKey);window.removeEventListener('blur',this.onBlur);
  }
}
