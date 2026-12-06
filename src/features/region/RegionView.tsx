import { useEffect,useRef,useState } from 'react';
import { Compass,Flag,LocateFixed,Map as MapIcon,X,ZoomIn,ZoomOut } from 'lucide-react';
import { REGION_SIZE,regionAt,regionName,siteFromId } from '../../game/ocean';
import { chartOverview,worldToChart,type ChartView } from '../../game/regionMap';
import type {CloudLibraryItem} from '../../services/cloudProtocol';
import { RegionChart } from './RegionChart';
import { paintChart } from './paintChart';
import { PaperFrame } from './ChartPaperFrame';
import './region.css';

interface Props {boat:{x:number;z:number};publishedIslands:CloudLibraryItem[];initialView:ChartView;onView:(view:ChartView)=>void;onClose:()=>void}

export function RegionView({boat,publishedIslands,initialView,onView,onClose}:Props){
  const canvas=useRef<HTMLCanvasElement>(null),chart=useRef<RegionChart|null>(null),root=useRef<HTMLElement>(null);
  const callbacks=useRef({onView,onClose});callbacks.current={onView,onClose};
  const [view,setView]=useState(initialView),[error,setError]=useState('');
  useEffect(()=>{
    if(!canvas.current)return;const previous=document.activeElement;
    try{const instance=new RegionChart(canvas.current,initialView,boat,next=>{setView(next);callbacks.current.onView(next);});chart.current=instance;canvas.current.focus({preventScroll:true});return()=>{instance.dispose();chart.current=null;if(previous instanceof HTMLElement)previous.focus({preventScroll:true});};}
    catch(error){setError(error instanceof Error?error.message:'The chart could not open.');}
  },[]);
  const current=regionAt(view.x,view.z);
  const width=canvas.current?.clientWidth??0,height=canvas.current?.clientHeight??0;
  const markers=publishedIslands.flatMap(island=>{
    const site=island.isPublic&&island.siteId?siteFromId(island.siteId):null;
    if(!site||!width||!height)return [];
    const point=worldToChart(site.x,site.z,view,width,height);
    // Off-chart islands stay off-chart rather than appearing at false edge positions.
    return point.x<22||point.x>width-22||point.y<32||point.y>height-24?[]:[{island,site,point}];
  });
  return <div className="region-modal-backdrop" onPointerDown={event=>{if(event.target===event.currentTarget)onClose();}}><div className="region-paper-sheet"><section ref={root} className="region-view" role="dialog" aria-modal="true" aria-label="Region view" onKeyDown={event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();callbacks.current.onClose();}
    if(event.key==='Tab'){
      const items=[...root.current!.querySelectorAll<HTMLElement>('button,canvas[tabindex]')],first=items[0],last=items[items.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
  }}>
    <canvas ref={canvas} className="region-canvas" data-testid="region-canvas" tabIndex={0} aria-label="Region chart. Drag or use arrow keys to pan; scroll or pinch to zoom."/>
    <div className="chart-owned-islands" aria-label="Your published islands on this chart">{markers.map(({island,site,point})=><button key={island.id} className="chart-owned-island" data-island-id={island.id} style={{left:point.x,top:point.y}} title={`${island.name} — Your published island`} aria-label={`Your published island: ${island.name}`} onClick={()=>chart.current?.locateIsland(site.x,site.z)}><Flag size={17} strokeWidth={1.5}/><span>{island.name}</span></button>)}</div>
    <div className="chart-paper-grain" aria-hidden="true"/>
    <PaperFrame sheet={root}/>
    <header className="chart-header"><button className="chart-back" onClick={onClose} aria-label="Return to ocean view"><X size={16}/><span>Fold map</span></button><div className="chart-title"><span>THE LITTLE SEA ATLAS</span><h1>A sea of somewhere.</h1><p>Quiet waters, familiar names, and places still to find.</p></div><span className="chart-edition">A CHART OF<br/>ISLAND-RICH WATERS</span></header>
    <nav className="chart-controls" aria-label="Region chart controls"><button onClick={()=>chart.current?.zoom(.75)} aria-label="Zoom region map in"><ZoomIn size={18}/></button><button onClick={()=>chart.current?.zoom(1/.75)} aria-label="Zoom region map out"><ZoomOut size={18}/></button><i/><button onClick={()=>chart.current?.locate()} aria-label="Locate my boat"><LocateFixed size={18}/></button></nav>
    <div className="chart-compass" aria-hidden="true"><span>N</span><Compass size={64} strokeWidth={.65}/><small>THE OPEN SEA</small></div>
    <footer className="chart-footer"><div className="chart-legend"><span>Quiet water</span><i/><span>Island-rich</span>{publishedIslands.length>0&&<span className="chart-owned-key"><Flag size={11}/>Your published islands</span>}</div><p className="chart-position"><strong>{regionName(current)}</strong><span>{current} · {Math.round(view.x)}, {Math.round(view.z)}</span></p><p className="chart-hint">Drag to explore · Scroll or pinch to zoom<br/><small>This chart follows geography. Your boat stays where you left it.</small></p></footer>
    {error&&<div className="chart-error" role="alert"><p>{error}</p><button onClick={onClose}>Return to the sea</button></div>}
  </section></div></div>;
}

export function RegionMapButton({boat,onOpen}:{boat:{x:number;z:number};onOpen:()=>void}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const region=regionAt(boat.x,boat.z);
  useEffect(()=>{
    const c=canvas.current;if(!c)return;
    const draw=()=>{
      const context=c.getContext('2d');if(!context)return;const width=c.clientWidth,height=c.clientHeight,ratio=Math.min(devicePixelRatio,2);if(!width||!height)return;
      c.width=Math.round(width*ratio);c.height=Math.round(height*ratio);context.setTransform(ratio,0,0,ratio,0,0);
      const match=/^r(-?\d+)_(-?\d+)$/.exec(region)!;
      const view={...chartOverview((Number(match[1])+.5)*REGION_SIZE,(Number(match[2])+.5)*REGION_SIZE),halfHeight:REGION_SIZE*.85};
      paintChart(context,width,height,view,boat,false);
    };
    const observer=new ResizeObserver(draw);observer.observe(c);draw();return()=>observer.disconnect();
  },[boat.x,boat.z,region]);
  return <button className="sea-minimap" onClick={onOpen} aria-label="Open region view" title="Open the Little Sea atlas"><canvas ref={canvas} aria-hidden="true"/><span><MapIcon size={12}/><span>Region view</span></span><small>{regionName(region)}</small></button>;
}
