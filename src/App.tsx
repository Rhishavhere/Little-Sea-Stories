import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDownToLine, ArrowLeft, ArrowRight, Check, ChevronDown, Compass, Eye, Flag, Flower2, Hand, House, Info, Leaf, MapPin, Mountain, MoveUpRight, PanelLeftClose, PanelLeftOpen, Pencil, Plus, Redo2, RotateCcw, Sailboat, Save, Settings2, Shovel, Sprout, Sun, Trash2, Trees, Undo2, Upload, Volume2, VolumeX, Waves, X, ZoomIn, ZoomOut } from 'lucide-react';
import { clone, createIsland, History, MAX_OBJECTS, MAX_POINTS, OBJECTS, parseIsland, sample, SEA, STORAGE_KEY, uid, type Island, type ObjectKind, type StoryPoint, type Template, type Tool } from './game/island';
import { World } from './game/World';

const templates: {id:Template;name:string;subtitle:string}[] = [
  {id:'haven',name:'Little haven',subtitle:'A soft shore. A place to begin.'},
  {id:'crescent',name:'Crescent cove',subtitle:'A quiet curve around the water.'},
  {id:'wildflower',name:'Wildflower isle',subtitle:'A long, wandering patch of green.'},
];
const terrainTools: {id:Tool;label:string;icon:typeof Waves;hint:string}[] = [
  {id:'land',label:'Grow land',icon:Mountain,hint:'Gently raise land from the ocean.'},
  {id:'water',label:'Carve land',icon:Waves,hint:'Carve away land to shape the shore. Land under objects is protected.'},
  {id:'grass',label:'Paint grass',icon:Sprout,hint:'Brush a little green into your island.'},
  {id:'sand',label:'Paint sand',icon:Sun,hint:'Make room for a warm sandy shore.'},
  {id:'smooth',label:'Soften',icon:Leaf,hint:'Smooth the ground with slow, gentle strokes.'},
];
const decorationTools: {id:ObjectKind;label:string;icon:typeof Trees}[] = [
  {id:'tree',label:'Leafy tree',icon:Trees},{id:'pine',label:'Pine tree',icon:Sprout},{id:'flowers',label:'Wildflowers',icon:Flower2},{id:'rock',label:'Shore rocks',icon:Mountain},
  {id:'cottage',label:'Cottage',icon:House},{id:'bench',label:'Little bench',icon:Leaf},{id:'lighthouse',label:'Lighthouse',icon:Compass},{id:'dock',label:'Dock & boat',icon:Sailboat},
];

function loadInitial(): {island:Island;started:boolean;warning:string} {
  try {
    const raw=localStorage.getItem(STORAGE_KEY);
    if(raw)return {island:parseIsland(raw),started:true,warning:''};
  } catch {return {island:createIsland(),started:true,warning:'Your previous save could not be read. A fresh local island is open; the old save will not be overwritten until you make an edit.'};}
  const empty=createIsland();empty.heights.fill(-0.85);empty.grass.fill(0);empty.objects=[];
  return {island:empty,started:false,warning:''};
}

function Modal({title,eyebrow,children,onClose,wide=false}: {title:string;eyebrow:string;children:ReactNode;onClose?:()=>void;wide?:boolean}) {
  const panel=useRef<HTMLDivElement>(null);
  const closeRef=useRef(onClose);closeRef.current=onClose;
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;
    const root=panel.current;const first=root?.querySelector<HTMLElement>('input,textarea')??root?.querySelector<HTMLElement>('button');first?.focus();
    const key=(e:KeyboardEvent)=>{
      if(e.key==='Escape'&&closeRef.current){e.preventDefault();closeRef.current();}
      if(e.key==='Tab'&&root){const nodes=[...root.querySelectorAll<HTMLElement>('button:not(:disabled),input,textarea,select,a[href]')];if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
    };
    document.addEventListener('keydown',key);return()=>{document.removeEventListener('keydown',key);previous?.focus();};
  },[]);
  return <div className="modal-backdrop"><div ref={panel} className={`modal ${wide?'modal-wide':''}`} role="dialog" aria-modal="true" aria-label={title}>
    {onClose&&<button className="icon-button modal-close" onClick={onClose} aria-label="Close dialog"><X size={19}/></button>}
    <span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{children}
  </div></div>;
}

export default function App(){
  const [initial]=useState(loadInitial);
  const [island,setIsland]=useState(initial.island);
  const islandRef=useRef(island);islandRef.current=island;
  const [started,setStarted]=useState(initial.started);
  const [revision,setRevision]=useState(0);
  const dirty=useRef(false);
  const history=useRef(new History());
  const strokeSnapshot=useRef<Island|null>(null);
  const [tool,setTool]=useState<Tool>('hand');
  const [tab,setTab]=useState<'terrain'|'nature'|'stories'>('terrain');
  const [radius,setRadius]=useState(1.7);
  const [rotation,setRotation]=useState(0);
  const [preview,setPreview]=useState(false);
  const [markers,setMarkers]=useState(true);
  const [sidebar,setSidebar]=useState(true);
  const [reducedMotion,setReducedMotion]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [ready,setReady]=useState(false);
  const [error,setError]=useState('');
  const [toast,setToast]=useState(initial.warning);
  const [saveState,setSaveState]=useState<'saved'|'saving'|'error'>('saved');
  const [modal,setModal]=useState<'templates'|'note'|'point'|'help'|'settings'|null>(initial.started?null:'templates');
  const [chosenTemplate,setChosenTemplate]=useState<Template>('haven');
  const [draftName,setDraftName]=useState('Somewhere quiet');
  const [draftAuthor,setDraftAuthor]=useState(island.author);
  const [draftNote,setDraftNote]=useState(island.note);
  const [pointDraft,setPointDraft]=useState<StoryPoint|null>(null);
  const [sound,setSound]=useState(false);
  const audioRef=useRef<AudioContext|null>(null);
  const world=useRef<World|null>(null);
  const host=useRef<HTMLDivElement>(null);
  const importInput=useRef<HTMLInputElement>(null);
  const handlers=useRef({place:(_x:number,_z:number)=>{},openPoint:(_id:string)=>{}});

  const announce=useCallback((message:string)=>setToast(message),[]);
  const changed=useCallback(()=>{dirty.current=true;setRevision(v=>v+1);setSaveState('saving');},[]);
  const edit=useCallback((fn:(doc:Island)=>void)=>{
    history.current.checkpoint(islandRef.current);
    fn(islandRef.current);setIsland({...islandRef.current});changed();
  },[changed]);

  const openPoint=(id:string)=>{const p=islandRef.current.points.find(p=>p.id===id);if(p){setPointDraft({...p});setModal('point');}};
  handlers.current={openPoint,place:(x,z)=>{
    const doc=islandRef.current;
    if(tool==='erase'){
      const candidates=[...doc.objects,...doc.points].map(o=>({id:o.id,d:Math.hypot(o.x-x,o.z-z)})).sort((a,b)=>a.d-b.d);
      if(candidates[0]?.d<1.7){edit(d=>{d.objects=d.objects.filter(o=>o.id!==candidates[0].id);d.points=d.points.filter(p=>p.id!==candidates[0].id);});announce('Removed. You can undo this.');}
      else announce('Click closer to the object you want to remove.');
      return;
    }
    if(sample(doc.heights,x,z)<SEA+0.28){announce('Choose a patch of dry land first.');return;}
    if(tool==='point'){
      if(doc.points.length>=MAX_POINTS){announce('Your five story points are already placed. Edit or remove one to make room.');return;}
      setPointDraft({id:uid(),x,z,title:'',text:''});setModal('point');return;
    }
    if(OBJECTS.includes(tool as ObjectKind)){
      if(doc.objects.length>=MAX_OBJECTS){announce(`This prototype supports ${MAX_OBJECTS} decorations.`);return;}
      if(doc.objects.some(o=>Math.hypot(o.x-x,o.z-z)<0.55)){announce('Give this object a little more room.');return;}
      edit(d=>d.objects.push({id:uid(),kind:tool as ObjectKind,x,z,rotation:rotation*Math.PI/180,scale:1}));
    }
  }};

  useEffect(()=>{
    if(!host.current)return;
    try{
      const instance=new World(host.current,islandRef.current,{
        strokeStart:()=>{strokeSnapshot.current=clone(islandRef.current);},
        strokeEnd:()=>{if(strokeSnapshot.current)history.current.checkpoint(strokeSnapshot.current);strokeSnapshot.current=null;changed();},
        strokeCancel:()=>{strokeSnapshot.current=null;changed();},
        place:(x,z)=>handlers.current.place(x,z),openPoint:id=>handlers.current.openPoint(id),ready:()=>setReady(true),error:setError,
      });
      world.current=instance;
      return()=>{instance.dispose();world.current=null;if(host.current)delete host.current.dataset.ready;};
    }catch(e){setError(`We couldn't start the island renderer. ${e instanceof Error?e.message:'WebGL may be unavailable.'}`);}
  },[changed]);

  useEffect(()=>{world.current?.setDocument(island);},[island]);
  useEffect(()=>{world.current?.setOptions(modal?'hand':tool,radius,preview||!!modal,markers,reducedMotion);},[tool,radius,preview,markers,reducedMotion,modal]);

  const saveNow=useCallback(()=>{
    if(!started)return;
    try{localStorage.setItem(STORAGE_KEY,JSON.stringify(islandRef.current));dirty.current=false;setSaveState('saved');}
    catch{setSaveState('error');announce('Browser storage is unavailable or full. Export your island to keep a copy.');}
  },[started,announce]);
  useEffect(()=>{if(!started||!dirty.current)return;const timer=window.setTimeout(saveNow,650);return()=>window.clearTimeout(timer);},[island,revision,started,saveNow]);
  useEffect(()=>{const save=()=>{if(dirty.current)saveNow();};window.addEventListener('pagehide',save);const visibility=()=>{if(document.hidden)save();};document.addEventListener('visibilitychange',visibility);return()=>{window.removeEventListener('pagehide',save);document.removeEventListener('visibilitychange',visibility);};},[saveNow]);
  useEffect(()=>{if(!toast)return;const timer=window.setTimeout(()=>setToast(''),6500);return()=>window.clearTimeout(timer);},[toast]);

  const travelHistory=useCallback((direction:'undo'|'redo')=>{
    const result=history.current[direction](islandRef.current);if(result){setIsland(result);changed();}
  },[changed]);
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if((e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable]')||modal)return;
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();travelHistory(e.shiftKey?'redo':'undo');}
      else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();travelHistory('redo');}
      else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();saveNow();announce('Saved on this browser.');}
      else if(e.key.toLowerCase()==='h')setTool('hand');
      else if(e.key.toLowerCase()==='r')setRotation(v=>(v+45)%360);
      else if(e.key==='Escape'){setTool('hand');setPreview(false);}
      else if(e.key==='[')setRadius(v=>Math.max(.65,v-.25));
      else if(e.key===']')setRadius(v=>Math.min(3.5,v+.25));
    };
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
  },[modal,travelHistory,saveNow,announce]);
  useEffect(()=>()=>{void audioRef.current?.close();},[]);

  const toggleSound=async()=>{
    try{
      if(audioRef.current){await audioRef.current.close();audioRef.current=null;setSound(false);return;}
      const ctx=new AudioContext();audioRef.current=ctx;
      const buffer=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate);const data=buffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(.65+.35*Math.sin(i/data.length*Math.PI*2));
      const source=ctx.createBufferSource();source.buffer=buffer;source.loop=true;
      const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=550;
      const gain=ctx.createGain();gain.gain.value=0.09;source.connect(filter);filter.connect(gain);gain.connect(ctx.destination);source.start();await ctx.resume();setSound(true);
    }catch{announce('Ambient audio is not available in this browser.');}
  };
  const resetView=()=>{world.current?.resetCamera();};
  const chooseTemplate=()=>{
    if(started)history.current.checkpoint(islandRef.current);
    setIsland(createIsland(chosenTemplate,draftName.trim()||'Somewhere quiet'));setStarted(true);setPreview(false);setModal(null);setTool('hand');changed();resetView();announce('Your island is ready. There is no wrong place to begin.');
  };
  const openNote=()=>{setDraftName(island.name);setDraftAuthor(island.author);setDraftNote(island.note);setModal('note');};
  const exportIsland=()=>{
    const blob=new Blob([JSON.stringify(islandRef.current)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`${island.name.replace(/[^a-z0-9]+/gi,'-').toLowerCase()||'my-island'}.ocenia.json`;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);announce('Island exported. Keep the file to restore it later.');
  };
  const selectTool=(next:Tool)=>{setTool(next);if(next!=='hand'&&next!=='orbit')setPreview(false);};
  const selectedTerrain=terrainTools.find(t=>t.id===tool);
  const activeLabel=tool==='hand'?'Take a look around':tool==='orbit'?'Drag left or right to orbit':tool==='point'?'Leave a little story':tool==='erase'?'Remove a decoration':selectedTerrain?.label||decorationTools.find(t=>t.id===tool)?.label||'Explore';
  const pointExisting=!!pointDraft&&island.points.some(p=>p.id===pointDraft.id);

  return <div className={`app ${preview?'is-preview':''} ${sidebar?'':'sidebar-hidden'}`}>
    <div ref={host} className="world-host" data-testid="world-host"/>
    {!ready&&!error&&<div className="loading"><Waves size={25}/><span>A little world is waking up…</span></div>}
    <div className="screen-grain" aria-hidden="true"/>
    <header className="topbar">
      <a className="brand" href="#" onClick={e=>{e.preventDefault();resetView();}} aria-label="Ocenia, center island"><span className="brand-mark"><Waves size={24}/></span><span>ocenia<span className="brand-dot">.</span></span></a>
      <div className="top-divider"/><div className="project-label">a little place of your own</div>
      <div className="top-actions">
        <span className="local-badge"><span/> LOCAL PROTOTYPE</span>
        <button className={`mode-button ${preview?'selected':''}`} onClick={()=>{setPreview(v=>!v);setTool('hand');}} disabled={!started} aria-pressed={preview}>{preview?<Pencil size={15}/>:<Eye size={16}/>}<span>{preview?'Back to creating':'Visit your island'}</span></button>
        <button className="icon-button help-button" onClick={()=>setModal('help')} aria-label="Help and controls"><Info size={19}/></button>
      </div>
    </header>

    {started&&<>
      <aside className={`island-panel ${sidebar?'':'collapsed'}`} aria-label="Your island">
        <div className="panel-overline"><span><span className="tiny-sun"/> YOUR LITTLE CORNER</span><button className="icon-button" onClick={()=>setSidebar(false)} aria-label="Hide island details"><PanelLeftClose size={16}/></button></div>
        <h1>{island.name}</h1><p className="byline">made by <span>{island.author}</span></p>
        <div className="island-rule"/>
        <button className="creator-card" onClick={openNote}><span className="note-symbol"><Pencil size={16}/></span><span><strong>Creator’s note</strong><small>A few words from this shore</small></span><MoveUpRight size={16}/></button>
        <p className="note-excerpt">“{island.note.trim()?island.note.trim().slice(0,125)+(island.note.trim().length>125?'…':''):'A story waiting to be written.'}”</p>
        <div className="story-heading"><span>STORIES ON THIS ISLAND</span><span>{island.points.length} / {MAX_POINTS}</span></div>
        {island.points.length===0?<div className="empty-story"><Flag size={19}/><p>Some places have a story.<br/>Give yours a place to live.</p></div>:<div className="story-list">{island.points.map((p,i)=><button key={p.id} onClick={()=>openPoint(p.id)}><span className="story-number">{String(i+1).padStart(2,'0')}</span><span>{p.title||'An untitled thought'}</span><ArrowRight size={14}/></button>)}</div>}
        {!preview&&<button className={`add-story ${tool==='point'?'active':''}`} onClick={()=>{setTab('stories');selectTool('point');}} disabled={island.points.length>=MAX_POINTS}><Plus size={16}/> Place a story point</button>}
        <div className="panel-footer"><span><MapPin size={13}/> Private to this browser</span><button onClick={()=>setModal('settings')} className="text-button">Details <ArrowRight size={12}/></button></div>
      </aside>
      {!sidebar&&<button className="details-toggle icon-button" onClick={()=>setSidebar(true)} aria-label="Show island details"><PanelLeftOpen size={19}/></button>}

      <div className="world-caption"><span className="eyebrow">{preview?'STAY A LITTLE WHILE':'MAKE SOMETHING THAT FEELS LIKE YOU'}</span><p>{preview?'Every little place has a story.':'A shore. A story. A little piece of you.'}</p></div>

      <nav className="camera-controls" aria-label="Camera controls">
        <button className={`icon-button ${tool==='hand'?'active':''}`} onClick={()=>selectTool('hand')} aria-label="Pan camera" aria-pressed={tool==='hand'} title="Pan · left-drag to pan, right-drag to orbit · H"><Hand size={19}/></button>
        <button className={`icon-button ${tool==='orbit'?'active':''}`} onClick={()=>selectTool('orbit')} aria-label="Orbit camera" aria-pressed={tool==='orbit'} title="Orbit · drag horizontally · 90° arc"><RotateCcw size={19}/></button>
        <div/>
        <button className="icon-button" onClick={()=>world.current?.zoomBy(1.2)} aria-label="Zoom in"><ZoomIn size={19}/></button>
        <button className="icon-button" onClick={()=>world.current?.zoomBy(1/1.2)} aria-label="Zoom out"><ZoomOut size={19}/></button>
        <button className="icon-button" onClick={resetView} aria-label="Center island" title="Center island"><Compass size={19}/></button>
      </nav>

      {!preview&&<section className="editor-dock" aria-label="Island editor">
        <div className="dock-topline"><div className="dock-tabs" role="tablist" aria-label="Editor categories">
          <button role="tab" aria-selected={tab==='terrain'} onClick={()=>{setTab('terrain');selectTool('land');}}><Shovel size={15}/> Shape</button>
          <button role="tab" aria-selected={tab==='nature'} onClick={()=>{setTab('nature');selectTool('tree');}}><Trees size={16}/> Decorate</button>
          <button role="tab" aria-selected={tab==='stories'} onClick={()=>{setTab('stories');selectTool('point');}}><Flag size={15}/> Stories</button>
        </div><div className="history-actions"><button className="icon-button" disabled={!history.current.canUndo} onClick={()=>travelHistory('undo')} aria-label="Undo" title="Undo · Ctrl Z"><Undo2 size={17}/></button><button className="icon-button" disabled={!history.current.canRedo} onClick={()=>travelHistory('redo')} aria-label="Redo" title="Redo · Ctrl Shift Z"><Redo2 size={17}/></button></div></div>
        <div className="tool-row">
          {tab==='terrain'&&terrainTools.map(t=><button key={t.id} className={`tool ${tool===t.id?'active':''}`} onClick={()=>selectTool(t.id)} title={t.hint} aria-pressed={tool===t.id}><span className={`tool-art ${t.id}`}><t.icon size={24} strokeWidth={1.5}/></span><span>{t.label}</span></button>)}
          {tab==='nature'&&decorationTools.map(t=><button key={t.id} className={`tool compact ${tool===t.id?'active':''}`} onClick={()=>selectTool(t.id)} aria-pressed={tool===t.id}><span className={`tool-art ${t.id}`}><t.icon size={23} strokeWidth={1.5}/></span><span>{t.label}</span></button>)}
          {tab==='stories'&&<><button className={`tool ${tool==='point'?'active':''}`} onClick={()=>selectTool('point')} aria-pressed={tool==='point'}><span className="tool-art point"><Flag size={24}/></span><span>Story point</span></button><div className="story-tool-copy"><strong>Leave a thought somewhere.</strong><p>Choose a patch of land. Give it a title and a few words.</p><span>{MAX_POINTS-island.points.length} of {MAX_POINTS} points available · free</span></div></>}
          <div className="tool-separator"/><button className={`tool erase-tool ${tool==='erase'?'active':''}`} onClick={()=>selectTool('erase')} aria-pressed={tool==='erase'} title="Remove a decoration or story point"><span className="tool-art"><Trash2 size={20} strokeWidth={1.5}/></span><span>Remove</span></button>
        </div>
        <div className="brush-row"><span className="selected-tool"><span className="status-dot"/>{activeLabel}</span>
          {tab==='terrain'?<label className="brush-size">Brush size <input aria-label="Brush size" type="range" min="0.65" max="3.5" step="0.05" value={radius} onChange={e=>setRadius(Number(e.target.value))}/><span>{radius<1.3?'Small':radius>2.5?'Large':'Medium'}</span></label>:tab==='nature'?<button className="rotation-button" onClick={()=>setRotation(v=>(v+45)%360)}><RotateCcw size={13}/> Rotate {rotation}° <kbd>R</kbd></button>:<span className="small-hint">Click the island to place</span>}
        </div>
      </section>}

      <footer className="bottom-bar"><div className="control-hint"><span><Hand size={13}/> {tool==='orbit'?'Drag horizontally to orbit':tool==='hand'?'Left-drag to pan · right-drag to orbit':'Space + drag to pan'}</span><span>Scroll to zoom</span></div><div className="bottom-actions">
        <button className="sound-button" onClick={()=>void toggleSound()} aria-pressed={sound}>{sound?<Volume2 size={16}/>:<VolumeX size={16}/>}<span>{sound?'Ocean sounds on':'Ocean sounds off'}</span></button>
        <span className={`save-indicator ${saveState}`} role="status">{saveState==='saved'?<Check size={13}/>:<Save size={13}/>} {saveState==='saved'?'Saved on this browser':saveState==='saving'?'Saving…':'Save unavailable'}</span>
        <button className="icon-button" onClick={()=>setModal('settings')} aria-label="Island settings"><Settings2 size={17}/></button>
      </div></footer>
    </>}

    {toast&&<div className="toast" role="status"><Leaf size={16}/><span>{toast}</span><button className="icon-button" onClick={()=>setToast('')} aria-label="Dismiss message"><X size={14}/></button></div>}
    {error&&<div className="error-panel" role="alert"><h2>A small interruption</h2><p>{error}</p><button className="primary-button" onClick={exportIsland}><ArrowDownToLine size={16}/> Export island backup</button><button className="secondary-button" onClick={()=>location.reload()}>Reload</button></div>}

    {modal==='templates'&&<Modal title={started?'A new little beginning.':'Somewhere to call your own.'} eyebrow="WELCOME TO OCENIA" wide onClose={started?()=>setModal(null):undefined}>
      <p className="modal-intro">Start with a shore you love. Shape it, plant something, leave a story. There’s no rush here.</p>
      <label className="field-label">WHAT WILL YOU CALL YOUR ISLAND?<input autoComplete="off" maxLength={60} value={draftName} onChange={e=>setDraftName(e.target.value)} placeholder="Somewhere quiet" aria-label="Island name"/></label>
      <span className="field-label template-label">CHOOSE YOUR STARTING SHORE</span>
      <div className="template-grid">{templates.map(t=><button key={t.id} className={`template-card ${chosenTemplate===t.id?'selected':''}`} onClick={()=>setChosenTemplate(t.id)} aria-pressed={chosenTemplate===t.id}>
        <span className={`template-preview ${t.id}`}><span className="template-land"><span/><i/><b/></span><span className="template-ripple"/>{chosenTemplate===t.id&&<span className="template-check"><Check size={13}/></span>}</span><strong>{t.name}</strong><small>{t.subtitle}</small>
      </button>)}</div>
      {started&&<p className="notice">This replaces the current canvas. Export it first to keep a separate copy, or use Undo after starting over.</p>}
      <div className="modal-bottom"><span><Leaf size={14}/> A starting point, never a limit.</span><button className="primary-button" onClick={chooseTemplate}>Make this my island <ArrowRight size={17}/></button></div>
    </Modal>}

    {modal==='note'&&<Modal title={preview?island.name:'A few words from your shore.'} eyebrow={preview?`CREATOR’S NOTE · ${island.author}`:'YOUR ISLAND’S IDENTITY'} onClose={()=>setModal(null)}>
      {preview?<><div className="reading-text">{island.note||'No note left here yet.'}</div><div className="letter-signature">With a little piece of me,<br/><em>{island.author}</em></div><button className="secondary-button" onClick={()=>setModal(null)}><ArrowLeft size={15}/> Back to the island</button></>:<form onSubmit={e=>{e.preventDefault();edit(d=>{d.name=draftName.trim()||'Somewhere quiet';d.author=draftAuthor.trim()||'a quiet traveler';d.note=draftNote;});setModal(null);announce('Your words have a home.');}}>
        <label className="field-label">ISLAND NAME<input maxLength={60} value={draftName} onChange={e=>setDraftName(e.target.value)} required/></label><label className="field-label">YOUR SIGNATURE<input maxLength={50} value={draftAuthor} onChange={e=>setDraftAuthor(e.target.value)} placeholder="a quiet traveler"/></label>
        <label className="field-label">CREATOR’S NOTE<textarea aria-label="Creator note" rows={8} maxLength={12000} value={draftNote} onChange={e=>setDraftNote(e.target.value)} placeholder="A memory, a welcome, something you want to leave behind…"/></label><span className="character-count">{draftNote.length.toLocaleString()} / 12,000 characters · prototype limit</span><button className="primary-button full-width" type="submit">Keep these words <Check size={16}/></button>
      </form>}
    </Modal>}

    {modal==='point'&&pointDraft&&<Modal title={preview?pointDraft.title:pointExisting?'A story, rooted here.':'Leave a little thought.'} eyebrow={`STORY POINT ${pointExisting?String(island.points.findIndex(p=>p.id===pointDraft.id)+1).padStart(2,'0'):String(island.points.length+1).padStart(2,'0')}`} onClose={()=>{setModal(null);setPointDraft(null);}}>
      {preview?<><div className="reading-text">{pointDraft.text}</div><button className="secondary-button" onClick={()=>setModal(null)}><ArrowLeft size={15}/> Back to the island</button></>:<form onSubmit={e=>{e.preventDefault();edit(d=>{const index=d.points.findIndex(p=>p.id===pointDraft.id);const p={...pointDraft,title:pointDraft.title.trim()||'A little thought'};if(index>=0)d.points[index]=p;else if(d.points.length<MAX_POINTS)d.points.push(p);});setModal(null);setPointDraft(null);announce('A little story, planted.');}}>
        <p className="modal-intro">A memory by a tree. A welcome near the shore. Something only this little place could say.</p><label className="field-label">A TITLE<input aria-label="Story title" maxLength={80} value={pointDraft.title} onChange={e=>setPointDraft({...pointDraft,title:e.target.value})} placeholder="Where the light falls" required/></label>
        <label className="field-label">YOUR WORDS<textarea aria-label="Story text" rows={7} maxLength={2400} value={pointDraft.text} onChange={e=>setPointDraft({...pointDraft,text:e.target.value})} placeholder="What would you like someone to find here?" required/></label><span className="character-count">{pointDraft.text.length.toLocaleString()} / 2,400 characters</span>
        <div className="form-actions">{pointExisting&&<button type="button" className="danger-button" onClick={()=>{edit(d=>{d.points=d.points.filter(p=>p.id!==pointDraft.id);});setModal(null);setPointDraft(null);}}><Trash2 size={15}/> Remove</button>}<button className="primary-button" type="submit">{pointExisting?'Save this story':'Plant this story'} <Flag size={15}/></button></div>
      </form>}
    </Modal>}

    {modal==='help'&&<Modal title="Take your time here." eyebrow="A SMALL FIELD GUIDE" onClose={()=>setModal(null)}>
      <p className="modal-intro">This first little prototype is a place to shape an island and try out its stories. The shared ocean is still ahead of us.</p>
      <div className="help-grid"><span>Look around</span><strong>Pan tool: left-drag. Hold Space or middle-drag to pan from any tool.</strong><span>Viewing angle</span><strong>Orbit tool: drag horizontally. In Pan mode, right-drag also orbits. Limited to 45° either side of the starting view; tilt stays fixed.</strong><span>Zoom</span><strong>Mouse wheel, pinch, or + / − buttons</strong><span>Shape terrain</span><strong>Select a brush, then click and drag</strong><span>Decorate</span><strong>Select an object, then click dry land</strong><span>Rotate next object</span><strong>R or the rotation button</strong><span>Undo / redo</span><strong>Ctrl / ⌘ Z · Ctrl / ⌘ Shift Z</strong><span>Try a visit</span><strong>“Visit your island” opens reading mode</strong></div>
      <p className="notice">Two fingers zoom on touch screens; choose the hand tool to pan. Land beneath objects and story points is protected. Remove the object first to carve that shore.</p><p className="notice">Your island saves in this browser only. Export a backup in Settings. There are no accounts, public publishing, payments, or visitor comments yet.</p><button className="primary-button full-width" onClick={()=>setModal(null)}>Back to my little world <ArrowRight size={16}/></button>
    </Modal>}

    {modal==='settings'&&<Modal title="Keep your little world." eyebrow="ISLAND SETTINGS" onClose={()=>setModal(null)}>
      <p className="modal-intro">A local island, for now. Export a copy before clearing browser data or moving to another device.</p>
      <div className="settings-row"><span><strong>Story markers</strong><small>Show the points scattered across your island</small></span><button className={`toggle ${markers?'on':''}`} role="switch" aria-checked={markers} aria-label="Show story markers" onClick={()=>setMarkers(v=>!v)}><span/></button></div>
      <div className="settings-row"><span><strong>Reduced motion</strong><small>Still water, quiet trees, no flying birds</small></span><button className={`toggle ${reducedMotion?'on':''}`} role="switch" aria-checked={reducedMotion} aria-label="Reduced motion" onClick={()=>setReducedMotion(v=>!v)}><span/></button></div>
      <div className="settings-buttons"><button className="secondary-button" onClick={exportIsland}><ArrowDownToLine size={16}/> Export island</button><button className="secondary-button" onClick={()=>importInput.current?.click()}><Upload size={16}/> Import backup</button></div>
      <p className="notice">Import replaces this canvas and can be undone. Files stay on your device.</p>
      <button className="new-island-button" onClick={()=>{setDraftName('Somewhere new');setModal('templates');}}><Plus size={17}/><span>Try another starting shore<small>Replace this canvas with a new template</small></span><ChevronDown size={15}/></button>
    </Modal>}

    <input hidden ref={importInput} type="file" accept=".json,application/json" aria-label="Import island file" onChange={async e=>{
      const file=e.target.files?.[0];e.target.value='';if(!file)return;
      try{if(file.size>2_000_000)throw new Error('Please choose an island file smaller than 2 MB.');const imported=parseIsland(await file.text());history.current.checkpoint(islandRef.current);setIsland(clone(imported));setStarted(true);changed();setModal(null);resetView();announce('Your island is back. Welcome home.');}catch(error){announce(error instanceof Error?error.message:'Could not read this island file.');}
    }}/>
  </div>;
}
