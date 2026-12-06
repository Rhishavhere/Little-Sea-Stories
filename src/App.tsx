import {useCallback,useEffect,useRef,useState} from 'react';
import type {Session} from '@supabase/supabase-js';
import {ArrowLeft,Waves} from 'lucide-react';
import IslandEditor from './features/island/IslandEditor';
import PublishPanel from './features/island/PublishPanel';
import {Modal} from './features/island/Modal';
import Ocean from './features/ocean/Ocean';
import {HOME,addressFor,neighborhoodArrival,regionAt,siteFromId,type OceanDestination,type OceanView} from './game/ocean';
import type {Island} from './game/island';
import {localRepository,type IslandEntry} from './services/localRepository';
import {arrivalIsland,neighborhoodIslands,searchOnlineIsland,cloudLibrary,resumeCloudIsland,unpublishIsland,publishIsland,readOnlineIsland} from './services/onlineRepository';
import {finishAuthReturn,getSupabase,isAuthReturn,rememberPublish} from './services/supabaseClient';
import {uuidPattern,type CloudLibraryItem} from './services/cloudProtocol';

interface OpenIsland {id:string;mode:'edit'|'visit';document:Island;entry:IslandEntry;online?:boolean;sample?:boolean}
const homeView:OceanView={...HOME,zoom:1};
function getRoute(){return isAuthReturn()?'ocean':location.hash.replace(/^#\/?/,'')||'ocean';}
function navigate(route:string){location.hash=`/${route}`;}

export default function App(){
  const [route,setRoute]=useState(getRoute),[initialized,setInitialized]=useState(false);
  const [entries,setEntries]=useState<IslandEntry[]>([]),[opened,setOpened]=useState<OpenIsland|null>(null);
  const [error,setError]=useState(''),[creating,setCreating]=useState(false),[message,setMessage]=useState('');
  const [session,setSession]=useState<Session|null>(null),[accountOpen,setAccountOpen]=useState(false),[accountBusy,setAccountBusy]=useState(false);
  const [cloudItems,setCloudItems]=useState<CloudLibraryItem[]>([]),[libraryError,setLibraryError]=useState('');
  const [catalogue,setCatalogue]=useState<OceanDestination[]>([]),[extra,setExtra]=useState<OceanDestination[]>([]);
  const [seaError,setSeaError]=useState(''),[worldRefresh,setWorldRefresh]=useState(0),[count,setCount]=useState<number|null>(null);
  const [regionId,setRegionId]=useState(regionAt(HOME.x,HOME.z));
  const [jump,setJump]=useState<{view:OceanView;nonce:number}|null>(null);
  const view=useRef<OceanView>({...homeView}),hasSailed=useRef(false);
  const viewTimer=useRef<number|undefined>(undefined),openingRequest=useRef(0),destinationId=useRef<string|null>(null);
  const refresh=useCallback(async()=>{const records=await localRepository.list();setEntries(records);return records;},[]);
  const addDestination=useCallback((d:OceanDestination)=>setExtra(old=>[...old.filter(i=>i.id!==d.id).slice(-19),d]),[]);
  const refreshWorld=useCallback(()=>setWorldRefresh(n=>n+1),[]);

  useEffect(()=>{
    let cancelled=false;
    void(async()=>{
      try{
        const authRoute=await finishAuthReturn();if(cancelled)return;if(authRoute)setRoute(authRoute);
        await localRepository.initialize();const [records,savedView]=await Promise.all([localRepository.list(),localRepository.readView()]);
        if(cancelled)return;setEntries(records);
        if(getRoute()!=='ocean'&&savedView){view.current=savedView;setRegionId(regionAt(savedView.x,savedView.z));}
        setInitialized(true);
        if(getRoute()==='ocean'){
          try{
            let previous:string|null=null;try{previous=sessionStorage.getItem('little-sea-stories.last-arrival');}catch{/* Optional. */}
            const arrival=await arrivalIsland(previous);if(cancelled)return;
            if(arrival){
              addDestination(arrival);const site=siteFromId(arrival.siteId);
              if(site&&!hasSailed.current&&getRoute()==='ocean'){
                const next=neighborhoodArrival(site);view.current=next;setRegionId(site.regionId);setJump({view:next,nonce:Date.now()});
              }
              try{sessionStorage.setItem('little-sea-stories.last-arrival',arrival.id);}catch{/* Optional. */}
            }
          }catch(e){if(!cancelled)setSeaError(e instanceof Error?e.message:'The shared sea is unavailable. Your drafts are safe.');}
        }
      }catch(e){if(!cancelled)setError(e instanceof Error?e.message:'This browser could not open your islands.');}
    })();return()=>{cancelled=true;};
  },[addDestination]);
  useEffect(()=>{
    try{
      const client=getSupabase();let alive=true;
      void client.auth.getSession().then(({data})=>{if(alive)setSession(data.session);}).catch(()=>{});
      const {data:{subscription}}=client.auth.onAuthStateChange((_event,next)=>{if(alive)setSession(next);});
      return()=>{alive=false;subscription.unsubscribe();};
    }catch{/* Local drafts remain usable without online configuration. */}
  },[]);
  useEffect(()=>{const change=()=>{
    // Confirmation links may reuse this tab with only a fragment navigation.
    // Reload so the SDK consumes the new callback before the hash router does.
    if(isAuthReturn()){location.reload();return;}
    setError('');setOpened(null);setRoute(getRoute());
  };window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change);},[]);
  const seaOpen=route==='ocean'||route==='regions';
  useEffect(()=>{
    if(!initialized||!seaOpen)return;
    const controller=new AbortController();
    void neighborhoodIslands(regionId,controller.signal).then(rows=>{if(!controller.signal.aborted){
      setCatalogue(rows);setSeaError('');
      const match=/^r(-?\d+)_(-?\d+)$/.exec(regionId);
      if(match)setExtra(old=>old.filter(item=>{const region=/^r(-?\d+)_(-?\d+)$/.exec(siteFromId(item.siteId)?.regionId??'');return !region||Math.abs(Number(region[1])-Number(match[1]))>1||Math.abs(Number(region[2])-Number(match[2]))>1;}));
    }}).catch(e=>{if(!controller.signal.aborted)setSeaError(e instanceof Error?e.message:'Nearby stories could not be loaded.');});
    try{void getSupabase().rpc('sea_counts').then(({data,error})=>{if(!controller.signal.aborted&&!error&&Number.isSafeInteger(data?.publishedIslands))setCount(data.publishedIslands);});}catch{/* Optional public count. */}
    return()=>controller.abort();
  },[initialized,regionId,worldRefresh,seaOpen]);
  useEffect(()=>{if(!initialized)return;const timer=window.setInterval(refreshWorld,30000);return()=>window.clearInterval(timer);},[initialized,refreshWorld]);
  const accountId=session?.user.id;
  const libraryOwner=useRef<string|undefined>(undefined);
  useEffect(()=>{
    let alive=true;setLibraryError('');
    // Keep personal chart flags steady through refreshes; clear on account changes.
    if(libraryOwner.current!==accountId){libraryOwner.current=accountId;setCloudItems([]);}
    if(accountId)void cloudLibrary(accountId).then(rows=>{if(alive)setCloudItems(rows);}).catch(e=>{if(alive)setLibraryError(e instanceof Error?e.message:'Account islands could not be loaded.');});
    return()=>{alive=false;};
  },[accountId,worldRefresh]);
  useEffect(()=>{
    if(!initialized)return;const token=++openingRequest.current;
    if(seaOpen){setOpened(null);return;}
    const match=/^island\/([a-zA-Z0-9-]+)(\/edit)?$/.exec(route);
    if(!match){setError('This address does not lead to an island.');return;}
    const id=match[1],mode=match[2]?'edit':'visit';
    void(async()=>{
      try{
        if(mode==='visit'){
          if(!uuidPattern.test(id))throw new Error('This is an old device-only address. Your local drafts are still in My islands. Public islands use their published share links.');
          const {document,siteId,isSample}=await readOnlineIsland(id);
          if(token===openingRequest.current)setOpened({id,mode,document,entry:{id,kind:'local',name:document.name,author:document.author,publishedName:document.name,publishedAuthor:document.author,siteId,started:true,origin:{...HOME},createdAt:'',updatedAt:'',placedAt:null},online:true,sample:isSample});
        }else{
          const entry=(await localRepository.list()).find(e=>e.id===id&&e.kind==='local');
          if(!entry)throw new Error('This draft is not on this device. Sign in from My islands to open an account copy.');
          const document=await localRepository.read(id,'draft');
          if(token===openingRequest.current)setOpened({id,mode,document,entry});
        }
      }catch(e){if(token===openingRequest.current)setError(e instanceof Error?e.message:'This island could not be opened.');}
    })();
  },[initialized,route,seaOpen]);
  useEffect(()=>()=>window.clearTimeout(viewTimer.current),[]);
  useEffect(()=>{if(!message)return;const timer=window.setTimeout(()=>setMessage(''),7500);return()=>window.clearTimeout(timer);},[message]);
  const updateView=useCallback((next:OceanView)=>{
    if(Math.hypot(next.x-view.current.x,next.z-view.current.z)>.1)hasSailed.current=true;
    view.current=next;setRegionId(regionAt(next.x,next.z));window.clearTimeout(viewTimer.current);
    viewTimer.current=window.setTimeout(()=>{void localRepository.saveView(next).catch(()=>{});},450);
  },[]);
  const create=useCallback(async()=>{
    if(creating)return;setCreating(true);
    try{const entry=await localRepository.createDraft(view.current);await refresh();navigate(`island/${entry.id}/edit`);}
    catch(e){setMessage(e instanceof Error?e.message:'Your draft could not be started.');}
    finally{setCreating(false);}
  },[creating,refresh]);
  const activeId=opened?.id??'';
  const save=useCallback(async(d:Island)=>{await localRepository.saveDraft(activeId,d);await refresh();},[activeId,refresh]);
  const stage=useCallback((d:Island)=>localRepository.stageDraft(activeId,d),[activeId]);
  const back=useCallback(()=>{void refresh();refreshWorld();navigate('ocean');},[refresh,refreshWorld]);
  const resumeCloud=useCallback(async(id:string)=>{
    try{const localId=await resumeCloudIsland(id);await refresh();navigate(`island/${localId}/edit`);}
    catch(e){setMessage(e instanceof Error?e.message:'The account island could not be opened.');}
  },[refresh]);
  const publish=useCallback(async(d:Island)=>{
    const receipt=await publishIsland(activeId,d);
    if(receipt.siteId)addDestination({id:receipt.id,siteId:receipt.siteId,name:d.name,author:d.author,kind:'online'});
    refreshWorld();return receipt;
  },[activeId,addDestination,refreshWorld]);
  const unpublish=async(id:string)=>{
    await unpublishIsland(id);setCatalogue(old=>old.filter(i=>i.id!==id));setExtra(old=>old.filter(i=>i.id!==id));
    setCloudItems(old=>old.map(item=>item.id===id?{...item,isPublic:false}:item));
    refreshWorld();setMessage('Your island is no longer public. Its address and your saved work are kept.');
  };
  const destinations=[...new Map([...extra,...catalogue].map(item=>[item.id,item])).values()];
  if(error)return <div className="app"><div className="boot-water"/><div className="error-panel" role="alert"><span className="eyebrow">LITTLE SEA STORIES</span><h2>A small interruption.</h2><p>{error}</p><button className="primary-button" onClick={()=>{if(route!=='ocean'){setError('');navigate('ocean');}else location.reload();}}><ArrowLeft size={15}/>{route==='ocean'?'Try again':'Return to the sea'}</button><p className="notice">Your existing local drafts and backups have not been cleared.</p></div></div>;
  if(!initialized||!seaOpen&&(!opened||`island/${opened.id}${opened.mode==='edit'?'/edit':''}`!==route))return <div className="app"><div className="boot-water"/><div className="loading"><Waves size={28}/><span>Little Sea Stories</span><small>Gathering your little worlds…</small></div></div>;
  if(seaOpen)return <>
    <Ocean entries={entries} destinations={destinations} cloudItems={cloudItems} accountEmail={session?.user.email??null} onAccount={()=>setAccountOpen(true)} accountOpen={accountOpen} libraryError={libraryError} seaError={seaError} onRetry={refreshWorld} publishedCount={count} onResumeCloud={id=>void resumeCloud(id)} onUnpublish={unpublish} onSearch={async query=>{const result=await searchOnlineIsland(query);if(result)addDestination(result);return result;}} onVoyage={async previous=>{const result=await arrivalIsland(previous);if(result)addDestination(result);return result;}} jump={jump}
      initialView={view.current} initialDestinationId={destinationId.current} onDestination={id=>{destinationId.current=id;}} onView={updateView} onCreate={()=>void create()} onVisit={id=>navigate(`island/${id}`)} onEdit={id=>navigate(`island/${id}/edit`)} creating={creating} message={message} clearMessage={()=>setMessage('')} regionViewOpen={route==='regions'} onOpenRegion={()=>navigate('regions')} onCloseRegion={()=>navigate('ocean')}/>
    {accountOpen&&<Modal title="Your little sea stories." eyebrow="YOUR ACCOUNT" onClose={accountBusy?undefined:()=>setAccountOpen(false)}><PublishPanel accountOnly onBusyChange={setAccountBusy}/></Modal>}
  </>;
  if(!opened)return null;
  const ownCloud=cloudItems.find(i=>i.id===opened.id);
  return <IslandEditor key={`${opened.id}:${opened.mode}`} initialIsland={opened.document} initialStarted={opened.entry.started} readOnly={opened.mode==='visit'} sample={opened.sample??false} online={opened.online} address={opened.online&&opened.entry.siteId?addressFor(opened.entry.siteId):null} onSave={save} onStage={stage} onBack={back} onEdit={ownCloud?()=>void resumeCloud(ownCloud.id):undefined} onPreparePublish={()=>rememberPublish(activeId)} onPublish={publish} onVisitOnline={id=>navigate(`island/${id}`)}/>;
}
