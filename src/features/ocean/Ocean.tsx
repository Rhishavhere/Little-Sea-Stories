import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Compass, Flag, Leaf, MapPin, Plus, Sailboat, Waves, X, ZoomIn, ZoomOut } from 'lucide-react';
import { OceanWorld } from '../../game/OceanWorld';
import { addressFor, FAR_SHORE, HOME, regionAt, regionName, siteFromId, type OceanDestination, type OceanView } from '../../game/ocean';
import type { IslandEntry } from '../../services/localRepository';
import './ocean.css';

interface Props {
  entries: IslandEntry[];
  initialView: OceanView;
  onView: (view: OceanView) => void;
  onCreate: () => void;
  onVisit: (id: string) => void;
  onEdit: (id: string) => void;
  creating: boolean;
  message: string;
  clearMessage: () => void;
}

export default function Ocean({entries,initialView,onView,onCreate,onVisit,onEdit,creating,message,clearMessage}: Props){
  const host=useRef<HTMLDivElement>(null),world=useRef<OceanWorld|null>(null);
  const callbacks=useRef({onView,onVisit});callbacks.current={onView,onVisit};
  const [ready,setReady]=useState(false),[error,setError]=useState(''),[library,setLibrary]=useState(false);
  const [view,setView]=useState(initialView),[density,setDensity]=useState(.5);
  const [hover,setHover]=useState<{destination:OceanDestination;left:number;top:number;touch?:boolean}|null>(null);
  const lastUi=useRef(0);
  const summaries=useMemo<OceanDestination[]>(()=>entries.flatMap(entry=>entry.siteId&&entry.publishedName?[{id:entry.id,siteId:entry.siteId,name:entry.publishedName,author:entry.publishedAuthor||entry.author,kind:entry.kind}]:[]),[entries]);
  const initialSummaries=useRef(summaries),initialCamera=useRef(initialView);
  useEffect(()=>{
    if(!host.current)return;
    try{
      const instance=new OceanWorld(host.current,initialSummaries.current,initialCamera.current,{
        hover:setHover,visit:id=>callbacks.current.onVisit(id),ready:()=>setReady(true),error:setError,
        view:(next,_region,nextDensity)=>{callbacks.current.onView(next);if(performance.now()-lastUi.current>150){lastUi.current=performance.now();setView(next);setDensity(nextDensity);}},
      });world.current=instance;return()=>{instance.dispose();world.current=null;};
    }catch(error){setError(error instanceof Error?error.message:'The sea could not be drawn in this browser.');}
  },[]);
  useEffect(()=>world.current?.setDestinations(summaries),[summaries]);
  useEffect(()=>{if(!library)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setLibrary(false);};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[library]);
  const mine=entries.filter(entry=>entry.kind==='local');
  const nearby=[...summaries].sort((a,b)=>{
    const first=siteFromId(a.siteId)!,second=siteFromId(b.siteId)!;
    return Math.hypot(first.x-view.x,first.z-view.z)-Math.hypot(second.x-view.x,second.z-view.z);
  }).slice(0,5);
  const region=regionName(regionAt(view.x,view.z));

  return <div className="app ocean-screen">
    <div ref={host} className="world-host ocean-host" data-testid="ocean-host"/>
    <div className="screen-grain" aria-hidden="true"/>
    <header className="topbar sea-topbar">
      <button className="brand sea-brand" onClick={()=>world.current?.reset()} aria-label="Little Sea Stories, home waters"><span className="brand-mark"><Waves size={26}/></span><span>Little Sea Stories<span className="brand-dot">.</span></span></button>
      <div className="top-divider"/><div className="project-label">a little place to leave a piece of you</div>
      <div className="top-actions"><span className="local-badge"><span/> LOCAL SEA</span><button className="sea-library-button" onClick={()=>setLibrary(v=>!v)} aria-expanded={library}><BookOpen size={16}/><span>My islands</span>{mine.length>0&&<b>{mine.length}</b>}</button><button className="primary-button sea-create" onClick={onCreate} disabled={creating}><Plus size={16}/>{creating?'Preparing…':'Create an island'}</button></div>
    </header>

    <aside className="sea-intro" aria-label="Explore the sea">
      <span className="eyebrow"><span className="status-dot"/> A SEA OF LITTLE WORLDS</span>
      <h1>Every shore,<br/>a little story.</h1>
      <p>Sail a little farther. Find a thought left behind. And when you’re ready, make a place of your own.</p>
      <div className="sea-region"><Compass size={18}/><div><span>YOU ARE EXPLORING</span><strong>{region}</strong></div></div>
      <div className="sea-nearby-heading"><span>STORIES TO DISCOVER</span><span>{summaries.length}</span></div>
      <div className="sea-story-list">{nearby.map(destination=><div className="sea-story-row" key={destination.id}>
        <button className="sea-story-visit" onClick={()=>onVisit(destination.id)} aria-label={`Visit ${destination.name}`}><span className="sea-story-icon"><Flag size={16}/></span><span><strong>{destination.name}</strong><small>{destination.kind==='sample'?'Sample story':`by ${destination.author}`}</small></span><ArrowRight size={14}/></button>
        <button className="sea-locate" onClick={()=>{const site=siteFromId(destination.siteId);if(site)world.current?.goTo(site.x,site.z);}} aria-label={`Locate ${destination.name}`} title="Find on the sea"><MapPin size={13}/></button>
      </div>)}</div>
      <div className="sea-key"><Flag size={13}/><span>Flags mark islands you can visit.<br/>Other shores are quiet scenery.</span></div>
      <div className="sea-sample-note"><Leaf size={13}/><p>A local playtest, with three sample stories.<br/>Your creations stay on this device.</p></div>
    </aside>

    <div className="sea-location-caption"><span className="eyebrow">{density>.6?'A CLUSTER OF POSSIBILITIES':density<.3?'THE QUIETER WATERS':'FOLLOW YOUR CURIOSITY'}</span><p>{region}</p></div>
    <nav className="camera-controls sea-camera-controls" aria-label="Sea camera controls"><button className="icon-button" onClick={()=>world.current?.zoomBy(1.2)} aria-label="Zoom in"><ZoomIn size={19}/></button><button className="icon-button" onClick={()=>world.current?.zoomBy(1/1.2)} aria-label="Zoom out"><ZoomOut size={19}/></button><div/><button className="icon-button" onClick={()=>world.current?.reset()} aria-label="Return to home waters"><Compass size={19}/></button></nav>

    <div className="sea-voyage"><span className="voyage-icon"><Sailboat size={20}/></span><div><span>WHERE WILL THE TIDE TAKE YOU?</span><strong>{Math.abs(view.x-HOME.x)<160&&Math.abs(view.z-HOME.z)<150?'Another neighborhood is waiting.':'There is a story beyond the familiar.'}</strong></div><button onClick={()=>world.current?.goTo(FAR_SHORE.x,FAR_SHORE.z)} aria-label="Explore the next neighborhood">Explore farther <ArrowRight size={15}/></button></div>

    <footer className="bottom-bar sea-bottom"><div className="control-hint"><span>Drag to explore</span><span>Scroll or pinch to zoom</span></div><span className="sea-coordinates"><MapPin size={12}/>{Math.round(view.x)}, {Math.round(view.z)}<span> · </span>On this device</span></footer>

    {hover&&<div className={`sea-hover-card ${hover.touch?'touch-card':''}`} role={hover.touch?'dialog':'tooltip'} aria-label="Island information" style={{left:Math.max(12,Math.min(hover.left+17,window.innerWidth-255)),top:Math.max(90,Math.min(hover.top-75,window.innerHeight-170))}}>
      <span className="eyebrow">{hover.destination.kind==='sample'?'SAMPLE STORY':'A LOCAL ISLAND'}</span><h2>{hover.destination.name}</h2><p>by {hover.destination.author}</p><small>{addressFor(hover.destination.siteId)}</small>{hover.touch?<button onClick={()=>onVisit(hover.destination.id)}>Visit this island <ArrowRight size={14}/></button>:<span className="hover-hint">Click this island to visit <ArrowRight size={12}/></span>}
    </div>}

    {library&&<aside className="sea-library" aria-label="My islands"><div className="library-heading"><div><span className="eyebrow">LITTLE PLACES, KEPT HERE</span><h2>My islands</h2></div><button className="icon-button" onClick={()=>setLibrary(false)} aria-label="Close my islands"><X size={18}/></button></div><p className="library-copy">Keep building at your own pace. Drafts and local sea copies are saved separately.</p>
      {mine.length===0?<div className="library-empty"><Waves size={30}/><p>Your first shore is waiting.</p><button className="secondary-button" onClick={onCreate}>Start an island <Plus size={14}/></button></div>:<div className="library-entries">{mine.map(entry=><article key={entry.id}><span className="eyebrow">{entry.siteId?'IN YOUR LOCAL SEA':entry.started?'A WORK IN PROGRESS':'A BLANK BEGINNING'}</span><h3>{entry.name}</h3><p>{entry.siteId?addressFor(entry.siteId):'No address yet. Just room to create.'}</p><div><button onClick={()=>onEdit(entry.id)} aria-label={`Continue building ${entry.name}`}><PencilIcon/>Continue building</button>{entry.siteId&&<button onClick={()=>onVisit(entry.id)} aria-label={`Visit my island ${entry.name}`}><EyeIcon/>Visit</button>}</div></article>)}</div>}
      <p className="notice">Local playtest only. Placing an island here does not publish it online or create an account. Export backups from the island settings.</p>
    </aside>}
    {!ready&&!error&&<div className="loading"><Waves size={25}/><span>A little sea is waking up…</span></div>}
    {message&&<div className="toast sea-toast" role="status"><Leaf size={16}/><span>{message}</span><button className="icon-button" onClick={clearMessage} aria-label="Dismiss message"><X size={14}/></button></div>}
    {error&&<div className="error-panel" role="alert"><h2>The sea needs a moment.</h2><p>{error}</p><button className="primary-button" onClick={()=>location.reload()}>Try again</button></div>}
  </div>;
}

function PencilIcon(){return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m16 3 5 5L8 21H3v-5Z"/><path d="m13 6 5 5"/></svg>;}
function EyeIcon(){return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>;}
