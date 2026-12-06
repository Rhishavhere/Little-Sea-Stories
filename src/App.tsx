import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Waves } from 'lucide-react';
import IslandEditor from './features/island/IslandEditor';
import Ocean from './features/ocean/Ocean';
import { addressFor, chooseArrival, HOME, neighborhoodArrival, siteFromId, type OceanDestination, type OceanView } from './game/ocean';
import type { Island } from './game/island';
import { localRepository, type IslandEntry } from './services/localRepository';

interface OpenIsland { id:string; mode:'edit'|'visit'; document:Island; entry:IslandEntry }
const homeView: OceanView={...HOME,zoom:1};

function getRoute(){return location.hash.replace(/^#\/?/,'')||'ocean';}
function navigate(route:string){location.hash=`/${route}`;}

export default function App(){
  const [route,setRoute]=useState(getRoute);
  const [initialized,setInitialized]=useState(false);
  const [entries,setEntries]=useState<IslandEntry[]>([]);
  const [opened,setOpened]=useState<OpenIsland|null>(null);
  const [error,setError]=useState('');
  const [creating,setCreating]=useState(false);
  const [message,setMessage]=useState('');
  const view=useRef<OceanView>({...homeView});
  const viewTimer=useRef<number|undefined>(undefined);
  const openingRequest=useRef(0);
  const destinationId=useRef<string|null>(null);

  const refresh=useCallback(async()=>{const records=await localRepository.list();setEntries(records);return records;},[]);
  useEffect(()=>{
    let cancelled=false;
    void(async()=>{
      try{
        await localRepository.initialize();const [records,savedView]=await Promise.all([localRepository.list(),localRepository.readView()]);if(cancelled)return;setEntries(records);
        if(getRoute()==='ocean'||getRoute()==='regions'){
          const destinations:OceanDestination[]=records.flatMap(entry=>entry.siteId&&entry.publishedName?[{id:entry.id,siteId:entry.siteId,name:entry.publishedName,author:entry.publishedAuthor||entry.author,kind:entry.kind}]:[]);
          let previous:string|null=null;try{previous=sessionStorage.getItem('little-sea-stories.last-arrival');}catch{/* Arrival does not depend on session storage. */}
          const random=crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
          const arrival=chooseArrival(destinations,previous,random),site=arrival?siteFromId(arrival.siteId):null;
          if(arrival&&site){view.current=neighborhoodArrival(site);try{sessionStorage.setItem('little-sea-stories.last-arrival',arrival.id);}catch{/* Optional freshness memory. */}}
        }else if(savedView)view.current=savedView;
        setInitialized(true);
      }
      catch(error){if(!cancelled)setError(error instanceof Error?error.message:'This browser could not open your local islands.');}
    })();
    return()=>{cancelled=true;};
  },[]);
  useEffect(()=>{const change=()=>{setError('');setRoute(getRoute());};window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change);},[]);
  useEffect(()=>{
    if(!initialized)return;const token=++openingRequest.current;
    if(route==='ocean'||route==='regions'){setOpened(null);return;}
    const match=/^island\/([a-zA-Z0-9-]+)(\/edit)?$/.exec(route);
    if(!match){setError('This address does not lead to a local island.');return;}
    const id=match[1],mode=match[2]?'edit':'visit';
    void(async()=>{
      try{
        const entry=(await localRepository.list()).find(entry=>entry.id===id);
        if(!entry)throw new Error('This island is not on this device. Local addresses do not work across devices yet.');
        if(mode==='edit'&&entry.kind!=='local')throw new Error('Sample islands are read-only. Create your own shore to start building.');
        const document=await localRepository.read(id,mode==='edit'?'draft':'publication');
        if(token===openingRequest.current)setOpened({id,mode,document,entry});
      }catch(error){if(token===openingRequest.current)setError(error instanceof Error?error.message:'This island could not be opened.');}
    })();
  },[initialized,route]);
  useEffect(()=>()=>window.clearTimeout(viewTimer.current),[]);
  useEffect(()=>{if(!message)return;const timer=window.setTimeout(()=>setMessage(''),7500);return()=>window.clearTimeout(timer);},[message]);

  const updateView=useCallback((next:OceanView)=>{
    view.current=next;window.clearTimeout(viewTimer.current);viewTimer.current=window.setTimeout(()=>{void localRepository.saveView(next).catch(()=>{});},450);
  },[]);
  const create=useCallback(async()=>{
    if(creating)return;setCreating(true);
    try{const entry=await localRepository.createDraft(view.current);await refresh();navigate(`island/${entry.id}/edit`);}
    catch(error){setMessage(error instanceof Error?error.message:'Your draft could not be started.');}
    finally{setCreating(false);}
  },[creating,refresh]);
  const activeId=opened?.id??'';
  const save=useCallback(async(document:Island)=>{await localRepository.saveDraft(activeId,document);await refresh();},[activeId,refresh]);
  const stage=useCallback((document:Island)=>localRepository.stageDraft(activeId,document),[activeId]);
  const place=useCallback(async(document:Island)=>{
    const entry=await localRepository.placeInSea(activeId,document);await refresh();const site=siteFromId(entry.siteId!);if(site)view.current=neighborhoodArrival(site);destinationId.current=null;setMessage(`Your island is nearby: ${addressFor(entry.siteId!)}. Saved in this local sea only.`);navigate('ocean');
  },[activeId,refresh]);
  const back=useCallback(()=>{void refresh();navigate('ocean');},[refresh]);

  if(error)return <div className="app"><div className="boot-water"/><div className="error-panel" role="alert"><span className="eyebrow">LITTLE SEA STORIES</span><h2>A small interruption.</h2><p>{error}</p><button className="primary-button" onClick={()=>{if(route!=='ocean'){setError('');navigate('ocean');}else location.reload();}}><ArrowLeft size={15}/>{route==='ocean'?'Try again':'Return to the sea'}</button><p className="notice">Existing prototype saves and local island data have not been cleared.</p></div></div>;
  if(!initialized||route!=='ocean'&&route!=='regions'&&(!opened||`island/${opened.id}${opened.mode==='edit'?'/edit':''}`!==route))return <div className="app"><div className="boot-water"/><div className="loading"><Waves size={28}/><span>Little Sea Stories</span><small>Gathering your little worlds…</small></div></div>;
  if(route==='ocean'||route==='regions')return <Ocean entries={entries} initialView={view.current} initialDestinationId={destinationId.current} onDestination={id=>{destinationId.current=id;}} onView={updateView} onCreate={()=>void create()} onVisit={id=>navigate(`island/${id}`)} onEdit={id=>navigate(`island/${id}/edit`)} creating={creating} message={message} clearMessage={()=>setMessage('')} regionViewOpen={route==='regions'} onOpenRegion={()=>navigate('regions')} onCloseRegion={()=>navigate('ocean')}/>;
  if(!opened)return null;
  return <IslandEditor key={`${opened.id}:${opened.mode}`} initialIsland={opened.document} initialStarted={opened.entry.started} readOnly={opened.mode==='visit'} sample={opened.entry.kind==='sample'} address={opened.entry.siteId?addressFor(opened.entry.siteId):null} onSave={save} onStage={stage} onPlace={place} onBack={back} onEdit={opened.mode==='visit'&&opened.entry.kind==='local'?()=>navigate(`island/${opened.id}/edit`):undefined}/>;
}
