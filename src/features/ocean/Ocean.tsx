import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUp, BookOpen, Compass, Copy, Leaf, MapPin, Plus, Search, Shuffle, Volume2, VolumeX, Waves, X, ZoomIn, ZoomOut } from 'lucide-react';
import { OceanWorld } from '../../game/OceanWorld';
import { OceanAudio } from '../../game/OceanAudio';
import { RegionMapButton,RegionView } from '../region/RegionView';
import { chartOverview,type ChartView } from '../../game/regionMap';
import { addressFor, neighborhoodArrival, regionAt, regionName, siteFromId, type OceanDestination, type OceanView, type SeaGuide } from '../../game/ocean';
import {islandShareUrl,type CloudLibraryItem} from '../../services/cloudProtocol';
import type { IslandEntry } from '../../services/localRepository';
import './ocean.css';

interface Props {
  entries: IslandEntry[];
  destinations:OceanDestination[];
  cloudItems:CloudLibraryItem[];
  accountEmail:string|null;
  accountOpen:boolean;
  onAccount:()=>void;
  libraryError:string;
  seaError:string;
  onRetry:()=>void;
  publishedCount:number|null;
  onResumeCloud:(id:string)=>void;
  onUnpublish:(id:string)=>Promise<void>;
  onSearch:(query:string)=>Promise<OceanDestination|null>;
  onVoyage:(previous:string|null)=>Promise<OceanDestination|null>;
  jump:{view:OceanView;nonce:number}|null;
  initialView: OceanView;
  initialDestinationId: string | null;
  onDestination: (id: string | null) => void;
  onView: (view: OceanView) => void;
  onCreate: () => void;
  onVisit: (id: string) => void;
  onEdit: (id: string) => void;
  creating: boolean;
  message: string;
  clearMessage: () => void;
  regionViewOpen:boolean;
  onOpenRegion:()=>void;
  onCloseRegion:()=>void;
}

export default function Ocean({entries,destinations,cloudItems,accountEmail,accountOpen,onAccount,libraryError,seaError,onRetry,publishedCount,onResumeCloud,onUnpublish,onSearch,onVoyage,jump,initialView,initialDestinationId,onDestination,onView,onCreate,onVisit,onEdit,creating,message,clearMessage,regionViewOpen,onOpenRegion,onCloseRegion}: Props){
  const host=useRef<HTMLDivElement>(null),world=useRef<OceanWorld|null>(null);
  const audio=useRef<OceanAudio|null>(null);
  const chartView=useRef<ChartView|null>(null),mapBoat=useRef({x:initialView.x,z:initialView.z});
  const [soundEnabled,setSoundEnabled]=useState(false),[soundPending,setSoundPending]=useState(false),[soundError,setSoundError]=useState('');
  const [volume,setVolume]=useState(()=>{try{const stored=localStorage.getItem('little-sea-stories.ocean-volume');return stored===null?35:Math.max(0,Math.min(100,Number(stored)||0));}catch{return 35;}});
  const callbacks=useRef({onView,onVisit,onDestination});callbacks.current={onView,onVisit,onDestination};
  const [ready,setReady]=useState(false),[error,setError]=useState(''),[library,setLibrary]=useState(false);
  const [view,setView]=useState(initialView),[density,setDensity]=useState(.5);
  const [searchOpen,setSearchOpen]=useState(false),[query,setQuery]=useState(''),[searched,setSearched]=useState(false);
  const [result,setResult]=useState<OceanDestination|null>(null);
  const [targetId,setTargetId]=useState<string|null>(initialDestinationId);
  const [guide,setGuide]=useState<SeaGuide|null>(null),[copied,setCopied]=useState('');
  const searchInput=useRef<HTMLInputElement>(null);
  const [hover,setHover]=useState<{destination:OceanDestination;left:number;top:number;touch?:boolean}|null>(null);
  const lastUi=useRef(0);
  const summaries=destinations;
  const [searching,setSearching]=useState(false),[searchError,setSearchError]=useState(''),[voyaging,setVoyaging]=useState(false);
  const [unpublishId,setUnpublishId]=useState<string|null>(null),[unpublishing,setUnpublishing]=useState(false),[libraryActionError,setLibraryActionError]=useState('');
  const [libraryNavigating,setLibraryNavigating]=useState(false);
  const searchRequest=useRef(0);
  const initialSummaries=useRef(summaries),initialCamera=useRef(initialView);
  useEffect(()=>{
    if(!host.current)return;
    const sound=new OceanAudio();audio.current=sound;
    try{
      const instance=new OceanWorld(host.current,initialSummaries.current,initialCamera.current,{
        hover:setHover,visit:id=>callbacks.current.onVisit(id),ready:()=>setReady(true),error:setError,guide:setGuide,
        view:(next,_region,nextDensity)=>{callbacks.current.onView(next);if(performance.now()-lastUi.current>150){lastUi.current=performance.now();setView(next);setDensity(nextDensity);}},
      },sound);world.current=instance;instance.setDestination(initialDestinationId);return()=>{instance.dispose();sound.dispose();audio.current=null;world.current=null;};
    }catch(error){sound.dispose();setError(error instanceof Error?error.message:'The sea could not be drawn in this browser.');}
  },[]);
  useEffect(()=>{audio.current?.setVolume(volume/100);try{localStorage.setItem('little-sea-stories.ocean-volume',String(volume));}catch{/* Optional preference. */}},[volume]);
  useEffect(()=>world.current?.setDestinations(summaries),[summaries]);
  useEffect(()=>world.current?.setDestination(targetId),[targetId,summaries]);
  useEffect(()=>world.current?.setControlsEnabled(!searchOpen&&!library&&!regionViewOpen&&!accountOpen),[searchOpen,library,regionViewOpen,accountOpen]);
  useEffect(()=>{
    world.current?.setOverviewOpen(regionViewOpen);
    if(regionViewOpen){const boat=world.current?.getView()??view;mapBoat.current={x:boat.x,z:boat.z};setSearchOpen(false);setLibrary(false);setHover(null);}
  },[regionViewOpen]);
  useEffect(()=>{if(!library)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setLibrary(false);};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[library]);
  const mine=entries.filter(entry=>entry.kind==='local');
  useEffect(()=>{if(searchOpen)searchInput.current?.focus();},[searchOpen]);
  useEffect(()=>{if(!copied)return;const timer=window.setTimeout(()=>setCopied(''),2000);return()=>window.clearTimeout(timer);},[copied]);
  useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key==='Escape'){setSearchOpen(false);setLibrary(false);}};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[]);
  const target=summaries.find(destination=>destination.id===targetId);
  const select=(destination:OceanDestination,jump:boolean,highlight=true)=>{
    setTargetId(highlight?destination.id:null);callbacks.current.onDestination(highlight?destination.id:null);setSearchOpen(false);setHover(null);
    const site=siteFromId(destination.siteId);if(jump&&site)world.current?.arrive(neighborhoodArrival(site));
  };
  const clearTarget=()=>{setTargetId(null);callbacks.current.onDestination(null);};
  const navigateToMine=async(id:string,jump:boolean)=>{
    if(libraryNavigating)return;setLibraryNavigating(true);setLibraryActionError('');
    try{
      // Resolve through public discovery, including islands outside loaded neighborhoods.
      const destination=await onSearch(id);
      if(!destination)throw new Error('This island is no longer public. Refresh My islands and try again.');
      select(destination,jump);setLibrary(false);
    }catch(e){setLibraryActionError(e instanceof Error?e.message:'Your island could not be reached. Please try again.');}
    finally{setLibraryNavigating(false);}
  };
  const newVoyage=async()=>{
    if(voyaging)return;setVoyaging(true);
    try{const arrival=await onVoyage(targetId);if(arrival)select(arrival,true,false);}
    catch(e){setSearchError(e instanceof Error?e.message:'Another story could not be reached.');setSearchOpen(true);}
    finally{setVoyaging(false);}
  };
  const search=async()=>{
    const request=++searchRequest.current;setSearching(true);setSearched(false);setResult(null);setSearchError('');
    try{const found=await onSearch(query);if(request===searchRequest.current){setResult(found);setSearched(true);}}
    catch(e){if(request===searchRequest.current)setSearchError(e instanceof Error?e.message:'Search could not reach the sea.');}
    finally{if(request===searchRequest.current)setSearching(false);}
  };
  const hideIsland=async(id:string)=>{
    if(unpublishing)return;setUnpublishing(true);setLibraryActionError('');
    try{await onUnpublish(id);setUnpublishId(null);}
    catch(e){setLibraryActionError(e instanceof Error?e.message:'The island could not be unpublished.');}
    finally{setUnpublishing(false);}
  };
  useEffect(()=>{if(jump){world.current?.arrive(jump.view);setView(jump.view);}},[jump?.nonce]);
  const copyAddress=async(value:string)=>{
    try{await navigator.clipboard.writeText(value);setCopied(value);}catch{setQuery(value);setSearchOpen(true);setLibrary(false);}
  };
  const toggleSound=async()=>{
    const sound=audio.current;if(!sound||soundPending)return;setSoundError('');
    if(soundEnabled){sound.mute();setSoundEnabled(false);return;}
    setSoundPending(true);
    try{await sound.enable();if(audio.current===sound)setSoundEnabled(sound.enabled);}
    catch{setSoundError('Sound is unavailable in this browser. You can keep sailing.');}
    finally{setSoundPending(false);}
  };
  const region=regionName(regionAt(view.x,view.z));

  const openMap=()=>{const boat=world.current?.getView()??view;mapBoat.current={x:boat.x,z:boat.z};onOpenRegion();};
  const chartBoat=regionViewOpen?(world.current?.getView()??mapBoat.current):mapBoat.current;
  return <div className={`app ocean-screen ${regionViewOpen?'map-open':''}`} onClickCapture={event=>{if(event.target instanceof Element&&event.target.closest('button'))audio.current?.tap();}}>
    <div ref={host} className="world-host ocean-host" data-testid="ocean-host"/>
    <div className="screen-grain" aria-hidden="true"/>
    <header className="topbar sea-topbar">
      <button className="brand sea-brand" onClick={()=>void newVoyage()} disabled={voyaging} aria-label="Little Sea Stories, new voyage"><span className="brand-mark"><Waves size={26}/></span><span>Little Sea Stories<span className="brand-dot">.</span></span></button>
      <div className="top-divider"/><div className="project-label">a little place to leave a piece of you</div>
      <div className="top-actions"><button className="sea-search-button icon-button" onClick={()=>{setSearchOpen(v=>!v);setLibrary(false);}} aria-label="Search islands" aria-expanded={searchOpen} title="Find an island by address or ID"><Search size={18}/></button><button className="sea-library-button" onClick={()=>{setLibrary(v=>!v);setSearchOpen(false);}} aria-expanded={library}><BookOpen size={16}/><span>My islands</span>{mine.length>0&&<b>{mine.length}</b>}</button><button className="primary-button sea-create" onClick={onCreate} disabled={creating}><Plus size={16}/>{creating?'Preparing…':'Create an island'}</button></div>
    </header>

    <div className="sea-location-caption"><span className="eyebrow">{density<.3?'THE QUIETER WATERS':'A LITTLE SEA, FULL OF STORIES'}</span><p>{region}</p></div>
    <nav className="camera-controls sea-camera-controls" aria-label="Sea camera controls"><button className="icon-button" onClick={()=>world.current?.zoomBy(1.2)} aria-label="Zoom in"><ZoomIn size={19}/></button><button className="icon-button" onClick={()=>world.current?.zoomBy(1/1.2)} aria-label="Zoom out"><ZoomOut size={19}/></button><div/><button className="icon-button" onClick={()=>void newVoyage()} disabled={voyaging} aria-label="Find another story" title="Begin near another story"><Shuffle size={18}/></button></nav>

    {searchOpen&&<section className="sea-search-panel" role="dialog" aria-label="Find an island"><div className="search-heading"><div><span className="eyebrow">SOMEWHERE IN THIS SEA</span><h2>Find a little world.</h2></div><button className="icon-button" onClick={()=>setSearchOpen(false)} aria-label="Close search"><X size={17}/></button></div><form onSubmit={e=>{e.preventDefault();void search();}}><label htmlFor="island-search">Island address or ID</label><div className="search-field"><Search size={16}/><input id="island-search" ref={searchInput} value={query} onChange={e=>{searchRequest.current++;setSearching(false);setQuery(e.target.value);setSearched(false);setResult(null);setSearchError('');}} placeholder="Paste an address or island ID" maxLength={300} autoComplete="off"/><button type="submit" aria-label="Find island" disabled={searching}><ArrowRight size={17}/></button></div></form>
      {result?<div className="search-result"><span className="eyebrow">{result.kind==='sample'?'SAMPLE STORY':'FOUND IN THE SHARED SEA'}</span><h3>{result.name}</h3><p>by {result.author}</p><small>{addressFor(result.siteId)}</small><div className="search-actions"><button onClick={()=>select(result,false)}><Compass size={17}/><span>Use compass<small>Find your own way</small></span></button><button onClick={()=>select(result,true)}><MapPin size={17}/><span>Jump to neighborhood<small>Arrive in nearby waters</small></span></button></div></div>:searching?<p role="status">Following the tides?</p>:searchError?<p className="search-empty" role="alert">{searchError}</p>:searched?<p className="search-empty" role="status">No public island matches that address. Check the ID or try a published island link.</p>:<p className="search-help">Search the shared sea by island ID, address, or published link. Follow a compass, or arrive in its neighborhood and sail from there.</p>}
    </section>}

    {target&&guide&&!guide.onScreen&&<div className="sea-edge-compass" role="status" aria-label={`Compass toward ${target.name}`} style={{left:guide.x,top:guide.y}}><span className="compass-pulse"/><ArrowUp size={18} style={{transform:`rotate(${guide.angle}deg)`}}/></div>}
    {target&&<div className="sea-destination-pill"><Compass size={15}/><span>{guide?.onScreen?'A story nearby':'Following'} <strong>{target.name}</strong></span><button className="icon-button" onClick={clearTarget} aria-label="Clear destination"><X size={13}/></button></div>}
    <RegionMapButton boat={view} onOpen={openMap}/>

    <footer className={`bottom-bar sea-bottom ${soundEnabled?'has-sound':''}`}><div className="control-hint"><span>WASD / arrows to sail</span><span>Or hold toward a direction</span></div><div className="sea-audio-controls"><button className="sound-button" onClick={()=>void toggleSound()} aria-label={soundEnabled?'Mute ocean sound':'Enable ocean sound'} aria-pressed={soundEnabled} disabled={soundPending}>{soundEnabled?<Volume2 size={15}/>:<VolumeX size={15}/>}<span>{soundEnabled?'Sound on':'Sound off'}</span></button>{soundEnabled&&<input className="sea-volume" type="range" aria-label="Ocean sound volume" min="0" max="100" value={volume} onChange={event=>setVolume(Number(event.target.value))}/>}</div><span className="sea-coordinates"><MapPin size={12}/>{Math.round(view.x)}, {Math.round(view.z)}<span> · </span>Local sea</span></footer>
    {soundError&&<p className="sea-sound-error" role="status">{soundError}</p>}

    {hover&&<div className={`sea-hover-card ${hover.touch?'touch-card':''}`} role={hover.touch?'dialog':'tooltip'} aria-label="Island information" style={{left:Math.max(12,Math.min(hover.left+17,window.innerWidth-255)),top:Math.max(90,Math.min(hover.top-75,window.innerHeight-170))}}>
      <span className="eyebrow">{hover.destination.kind==='sample'?'SAMPLE STORY':'A SHARED ISLAND'}</span><h2>{hover.destination.name}</h2><p>by {hover.destination.author}</p><small>{addressFor(hover.destination.siteId)}</small>{hover.touch?<button onClick={()=>onVisit(hover.destination.id)}>Visit this island <ArrowRight size={14}/></button>:<span className="hover-hint">Click this island to visit <ArrowRight size={12}/></span>}
    </div>}

    {seaError&&<div className="sea-online-status" role="status"><span>{seaError}</span><button onClick={onRetry}>Retry</button></div>}
    {publishedCount!==null&&!seaError&&<span className="sea-story-count">{publishedCount} public {publishedCount===1?'story':'stories'}</span>}
    {library&&<aside className="sea-library" aria-label="My islands"><div className="library-heading"><div><span className="eyebrow">YOUR LITTLE PLACES</span><h2>My islands</h2></div><button className="icon-button" onClick={()=>setLibrary(false)} aria-label="Close my islands"><X size={18}/></button></div>
      <p className="library-copy">Drafts stay on this device. Sign in to open your account islands anywhere.</p>
      <button className="secondary-button full-width" onClick={()=>{setLibrary(false);onAccount();}}>{accountEmail?'My account':'Sign in / create account'}</button>
      {accountEmail&&<><h3 className="library-section-title">On your account</h3>{cloudItems.length===0&&!libraryError&&<p className="notice">No account islands yet. Publish a local draft to begin.</p>}</>}
      {libraryError&&<p className="notice" role="alert">{libraryError}</p>}
      {libraryActionError&&<p className="notice" role="alert">{libraryActionError}</p>}
      <div className="library-entries">{cloudItems.map(entry=><article key={entry.id}>
        <span className="eyebrow">{entry.isPublic?'PUBLISHED IN THE SHARED SEA':'PRIVATE ACCOUNT COPY'}</span><h3>{entry.name}</h3><p>{entry.siteId?addressFor(entry.siteId):'No public address yet'}</p>
        <div><button onClick={()=>onResumeCloud(entry.id)} aria-label={`Open account island ${entry.name}`}><PencilIcon/>Continue building</button>{entry.isPublic&&<><button onClick={()=>onVisit(entry.id)}><EyeIcon/>Visit</button><button disabled={libraryNavigating} onClick={()=>void navigateToMine(entry.id,false)} aria-label={`Use compass for ${entry.name}`}><Compass size={13}/>Compass</button><button disabled={libraryNavigating} onClick={()=>void navigateToMine(entry.id,true)} aria-label={`Jump to neighborhood of ${entry.name}`}><MapPin size={13}/>Jump to neighborhood</button><button onClick={()=>void copyAddress(islandShareUrl(entry.id,location.href))}><Copy size={12}/>Copy link</button><button onClick={()=>setUnpublishId(entry.id)}>Unpublish</button></>}</div>
        {unpublishId===entry.id&&<div className="library-unpublish"><p>Hide this island from visitors? Its address and your work will be kept.</p><button disabled={unpublishing} onClick={()=>void hideIsland(entry.id)}>{unpublishing?'Hiding?':'Yes, unpublish'}</button><button disabled={unpublishing} onClick={()=>setUnpublishId(null)}>Keep published</button></div>}
        {entry.siteId&&<small className="library-id">ID: {entry.id}</small>}
      </article>)}</div>
      <h3 className="library-section-title">Drafts on this device</h3>
      {mine.length===0?<div className="library-empty"><Waves size={30}/><p>Your next shore is waiting.</p><button className="secondary-button" onClick={onCreate}>Start an island <Plus size={14}/></button></div>:<div className="library-entries">{mine.map(entry=><article key={entry.id}>
        <span className="eyebrow">{entry.started?'LOCAL EDITABLE DRAFT':'A BLANK BEGINNING'}</span><h3>{entry.name}</h3><p>Kept on this device until you publish.</p><div><button onClick={()=>onEdit(entry.id)} aria-label={`Continue building ${entry.name}`}><PencilIcon/>Continue building</button></div>
      </article>)}</div>}
      <p className="notice">Keep local backups. Old local-sea copies are preserved in storage but are not public islands.</p>
    </aside>}
    {!ready&&!error&&<div className="loading"><Waves size={25}/><span>A little sea is waking up…</span></div>}
    {message&&<div className="toast sea-toast" role="status"><Leaf size={16}/><span>{message}</span><button className="icon-button" onClick={clearMessage} aria-label="Dismiss message"><X size={14}/></button></div>}
    {error&&<div className="error-panel" role="alert"><h2>The sea needs a moment.</h2><p>{error}</p><button className="primary-button" onClick={()=>location.reload()}>Try again</button></div>}
    {regionViewOpen&&<RegionView boat={chartBoat} publishedIslands={cloudItems.filter(item=>item.isPublic)} initialView={chartView.current??chartOverview(chartBoat.x,chartBoat.z)} onView={next=>{chartView.current=next;}} onClose={onCloseRegion}/>}
  </div>;
}

function PencilIcon(){return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m16 3 5 5L8 21H3v-5Z"/><path d="m13 6 5 5"/></svg>;}
function EyeIcon(){return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>;}
