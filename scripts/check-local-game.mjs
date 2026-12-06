// Runtime/data/DOM checks only. The user owns visual review; no screenshots.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {makeMockSea} from './mock-sea.mjs';
import { readFile } from 'node:fs/promises';

const browser=await chromium.launch({headless:true,channel:'msedge',args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const context=await browser.newContext({viewport:{width:1440,height:900},hasTouch:true});
await context.addInitScript(()=>{const Original=window.AudioContext;window.__oceanAudioContexts=[];window.AudioContext=class extends Original{constructor(...args){super(...args);window.__oceanAudioContexts.push(this);}};});
const server=makeMockSea();await context.route('https://*.supabase.co/**',server.handle);await server.signIn(context);
const page=await context.newPage();
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
const url=process.env.OCENIA_TEST_URL||'http://127.0.0.1:5173/';
const entries=()=>page.evaluate(async()=>{const {localRepository}=await import('/src/services/localRepository.ts');return localRepository.list();});
const draft=id=>page.evaluate(async id=>{const {localRepository}=await import('/src/services/localRepository.ts');return localRepository.read(id,'draft');},id);
const publication=async id=>structuredClone(server.publications.get(server.byLocalId.get(id)??id)?.document);
async function waitSaved(id,field,value){
  const deadline=Date.now()+10000;
  while(Date.now()<deadline){if((await draft(id))[field]===value)return;await page.waitForTimeout(80);}
  assert.equal((await draft(id))[field],value,`draft ${field} should finish saving`);
}
const oceanReady=()=>page.waitForSelector('[data-testid="ocean-host"][data-ready="true"]');
const editorReady=()=>page.waitForSelector('[data-testid="world-host"][data-ready="true"]');
const seaView=()=>page.evaluate(async()=>{const {localRepository}=await import('/src/services/localRepository.ts');return localRepository.readView();});
async function searchIsland(query,mode='jump'){
  query=server.byLocalId.get(query)??query;
  await page.getByRole('button',{name:'Search islands',exact:true}).click();
  await page.getByRole('textbox',{name:'Island address or ID',exact:true}).fill(query);
  await page.getByRole('button',{name:'Find island',exact:true}).click();
  await page.getByRole('button',{name:mode==='jump'?'Jump to neighborhood':'Use compass',exact:false}).click();
  await page.waitForTimeout(650);
}
async function islandPoint(id){
  await page.waitForTimeout(500);
  const row=server.publications.get(server.byLocalId.get(id)??id);
  return page.evaluate(async siteId=>{
    const {localRepository}=await import('/src/services/localRepository.ts');const {siteFromId,OCEAN_HALF_HEIGHT}=await import('/src/game/ocean.ts');
    const site=siteFromId(siteId),view=await localRepository.readView(),scale=innerHeight/(OCEAN_HALF_HEIGHT*2)*view.zoom;
    return {x:innerWidth/2+(site.x-view.x)*scale,y:innerHeight/2+(site.z-view.z)*(120/Math.hypot(120,85))*scale};
  },row.site_id);
}
async function publishCurrent(){
  await page.getByRole('button',{name:'Publish',exact:true}).click();
  await page.getByRole('button',{name:'Publish island',exact:true}).click();
  await page.getByLabel('Published island link').waitFor();
  await page.getByRole('button',{name:'Close dialog',exact:true}).click();
  await page.getByRole('button',{name:'Return to the sea',exact:true}).click();await oceanReady();
}

async function visitIsland(id){await searchIsland(id);const p=await islandPoint(id);await page.mouse.click(p.x,p.y);await editorReady();}

try{
  await page.goto(url);await oceanReady();
  assert.match(await page.title(),/Little Sea Stories/);
  let records=server.summaries().map(row=>({id:row.island_id,siteId:row.site_id,publishedName:row.name}));assert.equal(records.length,3);assert.equal((await entries()).filter(entry=>entry.kind==='sample').length,0,'samples are not created in browser storage');await page.waitForFunction(()=>sessionStorage.getItem('little-sea-stories.last-arrival'));
  const chunkCount=await page.locator('[data-testid="ocean-host"]').getAttribute('data-loaded-chunks');assert.ok(Number(chunkCount)>0&&Number(chunkCount)<30,'ocean streams a bounded neighborhood');
  assert.equal(await page.locator('[data-testid="ocean-host"]').getAttribute('data-boat-present'),'true');
  assert.ok(Number(await page.locator('[data-testid="ocean-host"]').getAttribute('data-visible-islands'))<=6,'arrival is framed locally rather than showing a sea of tiny islands');
  assert.equal(await page.getByRole('complementary',{name:'Explore the sea'}).count(),0,'left story list is removed');
  const firstArrival=await page.evaluate(()=>sessionStorage.getItem('little-sea-stories.last-arrival'));assert.ok(records.some(entry=>entry.id===firstArrival&&entry.siteId&&entry.publishedName));
  assert.equal(await page.locator('[data-testid="ocean-host"]').getAttribute('data-search-highlight-count'),'0','owned islands do not get default highlight rings');
  assert.equal(await page.locator('[data-testid="ocean-host"]').getAttribute('data-owned-dock-count'),await page.locator('[data-testid="ocean-host"]').getAttribute('data-visitable-count'),'each loaded visitable island has a dock and flag');
  await page.reload();await oceanReady();await page.waitForFunction(previous=>sessionStorage.getItem('little-sea-stories.last-arrival')!==previous,firstArrival);const nextArrival=await page.evaluate(()=>sessionStorage.getItem('little-sea-stories.last-arrival'));assert.notEqual(nextArrival,firstArrival,'new entry starts near a different published destination');

  // The atlas has its own pan/zoom camera and never sails or recreates the ocean.
  const boatBeforeChart=await page.locator('[data-testid="ocean-host"]').evaluate(host=>({x:host.dataset.boatX,z:host.dataset.boatZ}));
  await page.getByRole('button',{name:'Open region view',exact:true}).click();
  await page.waitForSelector('[data-testid="region-canvas"][data-ready="true"]');assert.match(page.url(),/#\/regions$/);
  const mapBox=await page.getByRole('dialog',{name:'Region view',exact:true}).boundingBox();assert.ok(mapBox.width<1440&&mapBox.height<900,'the chart opens as a smaller paper-map modal');
  assert.equal(await page.locator('[data-testid="ocean-canvas"]').isVisible(),true,'the ocean stays visible behind the map');
  assert.ok(await page.locator('.region-modal-backdrop').evaluate(element=>getComputedStyle(element).backdropFilter.includes('blur')),'the ocean backdrop is blurred');
  const chart=page.locator('[data-testid="region-canvas"]');const mapBefore=await chart.getAttribute('data-map-x');
  await page.mouse.move(700,450);await page.mouse.down();await page.mouse.move(900,520,{steps:6});await page.mouse.up();
  assert.notEqual(await chart.getAttribute('data-map-x'),mapBefore,'chart can be freely dragged');
  const chartScale=Number(await chart.getAttribute('data-half-height'));await page.mouse.wheel(0,-100);await page.waitForFunction(scale=>Number(document.querySelector('[data-testid="region-canvas"]').dataset.halfHeight)<scale,chartScale);
  assert.ok(Number(await chart.getAttribute('data-half-height'))<chartScale,'chart wheel zoom works');
  await page.keyboard.down('w');await page.waitForTimeout(200);await page.keyboard.up('w');
  assert.deepEqual(await page.locator('[data-testid="ocean-host"]').evaluate(host=>({x:host.dataset.boatX,z:host.dataset.boatZ})),boatBeforeChart,'map navigation never moves the boat');
  assert.equal(await page.getByRole('button',{name:'Show whole sea',exact:true}).count(),0,'there is no whole-sea reveal');
  for(let i=0;i<5;i++)await page.getByRole('button',{name:'Zoom region map out',exact:true}).click();
  await page.waitForFunction(()=>Number(document.querySelector('[data-testid="region-canvas"]').dataset.halfHeight)===1080);assert.ok(Number(await chart.getAttribute('data-half-height'))<=1080,'zoom-out preserves local discovery');
  await page.getByRole('button',{name:'Locate my boat',exact:true}).click();await page.waitForFunction(x=>Number(document.querySelector('[data-testid="region-canvas"]').dataset.mapX)===Number(x),boatBeforeChart.x);
  assert.equal(Number(await chart.getAttribute('data-map-x')),Number(boatBeforeChart.x));
  await page.getByRole('button',{name:'Return to ocean view',exact:true}).click();await oceanReady();
  assert.deepEqual(await page.locator('[data-testid="ocean-host"]').evaluate(host=>({x:host.dataset.boatX,z:host.dataset.boatZ})),boatBeforeChart,'return keeps the same ocean position');
  await page.getByRole('button',{name:'Open region view',exact:true}).click();await page.waitForSelector('[data-testid="region-canvas"][data-ready="true"]');
  await page.goBack();await page.getByRole('dialog',{name:'Region view',exact:true}).waitFor({state:'detached'});await oceanReady();

  await page.waitForTimeout(650);const compassOrigin=await seaView();
  const farId=nextArrival==='5ea00000-0000-4000-8000-000000000003'?'5ea00000-0000-4000-8000-000000000001':'5ea00000-0000-4000-8000-000000000003';await searchIsland(farId,'compass');
  assert.deepEqual(await seaView(),compassOrigin,'compass does not teleport the player');
  await page.getByRole('status',{name:/Compass toward/}).waitFor();
  assert.equal(await page.locator('[data-testid="ocean-host"]').getAttribute('data-destination-id'),farId,'searched island is highlighted');

  assert.equal(await page.evaluate(()=>window.__oceanAudioContexts.length),0,'no audio context or autoplay before explicit sound enable');
  await page.getByRole('button',{name:'Enable ocean sound',exact:true}).click();
  await page.locator('[data-testid="ocean-host"][data-audio-state="running"]').waitFor();
  const volume=page.getByRole('slider',{name:'Ocean sound volume',exact:true});await volume.focus();await volume.press('ArrowLeft');
  await page.waitForFunction(()=>localStorage.getItem('little-sea-stories.ocean-volume')==='34');
  await page.getByRole('button',{name:'Mute ocean sound',exact:true}).click();
  await page.locator('[data-testid="ocean-host"][data-audio-state="off"]').waitFor();
  assert.equal(await page.evaluate(()=>window.__oceanAudioContexts[0].state),'suspended','mute suspends audio processing');
  await page.getByRole('button',{name:'Enable ocean sound',exact:true}).click();
  await page.locator('[data-testid="ocean-host"][data-audio-state="running"]').waitFor();
  assert.equal(await page.evaluate(()=>window.__oceanAudioContexts.length),1,'re-enabling reuses one sound engine');

  // Continuous keyboard steering, no movement while typing, and release/blur safety.
  const liveBoat=()=>page.locator('[data-testid="ocean-host"]').evaluate(host=>({x:Number(host.dataset.boatX),z:Number(host.dataset.boatZ)}));
  await searchIsland('5ea00000-0000-4000-8000-000000000001');
  assert.equal(await page.locator('[data-testid="ocean-host"]').getAttribute('data-search-highlight-count'),'1','a searched island keeps its highlight');
  await page.getByRole('button',{name:'Clear destination',exact:true}).click();
  assert.equal(await page.locator('[data-testid="ocean-host"]').getAttribute('data-search-highlight-count'),'0','clearing search removes the highlight but keeps docks');
  const startSailing=await liveBoat();await page.keyboard.down('w');await page.waitForTimeout(900);
  assert.ok(Number(await page.locator('[data-testid="ocean-host"]').getAttribute('data-wake-points'))>3,'sailing leaves a persistent wake');
  await page.keyboard.up('w');await page.waitForTimeout(100);
  const sailed=await liveBoat();assert.ok(Math.hypot(sailed.x-startSailing.x,sailed.z-startSailing.z)>2,'holding W continuously moves the boat');assert.ok(sailed.z<startSailing.z,'W goes toward the screen top');
  await page.waitForTimeout(250);assert.deepEqual(await liveBoat(),sailed,'releasing the key stops immediately');
  await page.getByRole('button',{name:'Search islands',exact:true}).click();const typingOrigin=await liveBoat();
  await page.getByRole('textbox',{name:'Island address or ID',exact:true}).pressSequentially('wasd');await page.waitForTimeout(200);
  assert.deepEqual(await liveBoat(),typingOrigin,'typing in search cannot sail');await page.getByRole('button',{name:'Close search',exact:true}).click();
  await page.locator('[data-testid="ocean-canvas"]').focus();await page.keyboard.down('d');await page.waitForTimeout(200);await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await page.keyboard.up('d');await page.waitForTimeout(100);
  const blurred=await liveBoat();await page.waitForTimeout(250);assert.deepEqual(await liveBoat(),blurred,'losing focus clears held keys');

  // Holding over a real island steers around its box, rather than visiting it on release.
  await searchIsland('5ea00000-0000-4000-8000-000000000001');const holdPoint=await islandPoint('5ea00000-0000-4000-8000-000000000001');const holdOrigin=await liveBoat();
  const landBounds=await page.evaluate(async siteId=>{const {siteFromId}=await import('/src/game/ocean.ts');const {islandBounds}=await import('/src/game/oceanNavigation.ts');return islandBounds(siteFromId(siteId));},server.publications.get('5ea00000-0000-4000-8000-000000000001').site_id);
  await page.mouse.move(holdPoint.x,holdPoint.y);await page.mouse.down();
  for(let i=0;i<22;i++){await page.waitForTimeout(100);const p=await liveBoat();assert.ok(!(p.x>landBounds.minX&&p.x<landBounds.maxX&&p.z>landBounds.minZ&&p.z<landBounds.maxZ),'actual boat stays outside island bounds');}
  await page.mouse.up();assert.ok(Math.hypot((await liveBoat()).x-holdOrigin.x,(await liveBoat()).z-holdOrigin.z)>4,'hold without dragging sails');
  assert.equal(await page.locator('[data-testid="ocean-canvas"]').count(),1,'steering hold does not become an island click');
  const holdEnd=await liveBoat();await page.waitForTimeout(200);assert.deepEqual(await liveBoat(),holdEnd,'release ends pointer steering');

  // Locate and click an actual destination through the canvas (not a mock click).
  await searchIsland('5ea00000-0000-4000-8000-000000000001');const firstPoint=await islandPoint('5ea00000-0000-4000-8000-000000000001');
  await page.mouse.move(firstPoint.x,firstPoint.y);await page.getByRole('tooltip',{name:'Island information'}).waitFor();
  await page.mouse.click(firstPoint.x,firstPoint.y);await editorReady();
  await page.waitForTimeout(250);assert.ok(await page.evaluate(()=>window.__oceanAudioContexts.every(ctx=>ctx.state==='closed')),'leaving the ocean releases its sound engine');
  await page.getByRole('heading',{name:'The light we leave',exact:true}).waitFor();
  assert.equal(await page.getByRole('region',{name:'Island editor'}).count(),0,'visitors cannot edit');
  await page.keyboard.press('Escape');assert.equal(await page.getByRole('region',{name:'Island editor'}).count(),0,'Escape cannot unlock a sample');
  await page.getByRole('button',{name:'Creator’s note'}).click();await page.getByRole('dialog').getByText(/The light stays on, even when nobody is expected/).waitFor();await page.getByRole('button',{name:'Back to the island',exact:true}).click();
  await page.getByRole('button',{name:'Return to the sea',exact:true}).click();await oceanReady();

  // The center boat/empty water must never open an editor or a claim flow.
  await page.waitForTimeout(650);await seaView();await page.mouse.click(720,450);
  assert.equal(await page.getByRole('dialog',{name:'Somewhere to call your own.'}).count(),0);
  assert.equal(await page.locator('[data-testid="ocean-canvas"]').count(),1,'scenery does not open an editor');

  // Multiple drafts persist locally; the sea gets an explicit snapshot only on placement.
  await page.getByRole('button',{name:'Create an island',exact:true}).click();
  await page.getByRole('textbox',{name:'Island name',exact:true}).fill('A browser test island');
  await page.getByRole('button',{name:'Make this my island',exact:true}).click();await editorReady();
  const id=await page.evaluate(()=>location.hash.split('/')[2]);await waitSaved(id,'name','A browser test island');
  assert.equal((await entries()).find(entry=>entry.id===id).siteId,null,'a local draft has no chosen address');
  await page.getByRole('button',{name:'Creator’s note'}).click();await page.getByRole('textbox',{name:'Creator note',exact:true}).pressSequentially('A persisted note.');
  await page.getByRole('textbox',{name:'Creator note',exact:true}).fill('A persisted note from a browser check.');await page.getByRole('button',{name:'Keep these words'}).click();await waitSaved(id,'note','A persisted note from a browser check.');
  await page.reload();await editorReady();await page.getByRole('heading',{name:'A browser test island',exact:true}).waitFor();
  assert.equal((await draft(id)).note,'A persisted note from a browser check.');
  assert.equal(await page.getByRole('button',{name:'Carve land',exact:true}).count(),1);

  const original=await draft(id);
  await page.getByRole('button',{name:'Orbit camera',exact:true}).click();
  await page.mouse.move(700,450);await page.mouse.down();await page.mouse.move(1000,500,{steps:9});await page.mouse.up();
  const defaultAngle=Math.atan2(23,34)*180/Math.PI;
  await page.waitForFunction(angle=>Math.abs(Number(document.querySelector('[data-testid="world-host"]').dataset.viewAngle)-(angle-45))<.02,defaultAngle);
  assert.deepEqual(await draft(id),original,'orbit does not edit the island');
  await page.getByRole('button',{name:'Center island',exact:true}).click();await page.waitForTimeout(500);

  await page.getByRole('button',{name:'Grow land',exact:true}).click();
  await page.mouse.move(830,410);await page.mouse.down();await page.waitForTimeout(300);await page.mouse.move(850,430,{steps:8});await page.mouse.up();await page.waitForTimeout(850);
  const painted=await draft(id);assert.notDeepEqual(painted.heights,original.heights);
  await page.getByRole('button',{name:'Undo',exact:true}).click();await page.waitForTimeout(850);assert.deepEqual((await draft(id)).heights,original.heights);
  await page.getByRole('button',{name:'Redo',exact:true}).click();await page.waitForTimeout(850);assert.deepEqual((await draft(id)).heights,painted.heights);

  const cdp=await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:700,y:450,id:0}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:700,y:450,id:0},{x:800,y:450,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:680,y:450,id:0},{x:820,y:450,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForTimeout(850);assert.deepEqual((await draft(id)).heights,painted.heights,'pinch never paints');
  await page.getByRole('button',{name:'Center island'}).click();await page.waitForTimeout(600);
  await page.getByRole('tab',{name:'Stories',exact:true}).click();await page.mouse.click(720,450);
  await page.getByRole('textbox',{name:'Story title',exact:true}).pressSequentially('A small discovery');await page.getByRole('textbox',{name:'Story text',exact:true}).fill('These words belong to a place.');await page.getByRole('button',{name:'Plant this story'}).click();await page.waitForTimeout(850);
  assert.equal((await draft(id)).points.length,1);

  await publishCurrent();
  const onlineId=server.byLocalId.get(id),placed={siteId:server.publications.get(onlineId).site_id};assert.ok(placed.siteId);assert.equal((await entries()).find(e=>e.id===id).siteId,null,'local storage does not assign the public address');
  const site=await page.evaluate(async siteId=>{const {siteFromId}=await import('/src/game/ocean.ts');return siteFromId(siteId);},placed.siteId);
  assert.ok(Math.hypot(site.x-45,site.z-45)<150,'created island is automatically placed nearby');
  const fixedSnapshot=await publication(id);assert.equal(fixedSnapshot.points.length,1);
  const address=await page.evaluate(async siteId=>{const {addressFor}=await import('/src/game/ocean.ts');return addressFor(siteId);},placed.siteId);
  await searchIsland(address,'compass');assert.equal(await page.locator('[data-testid="ocean-host"]').getAttribute('data-destination-id'),onlineId,'canonical addresses resolve to placed creations');
  await visitIsland(id);
  assert.equal(await page.getByRole('region',{name:'Island editor'}).count(),0);
  await page.getByRole('button',{name:/01 A small discovery/}).click();await page.getByText('These words belong to a place.',{exact:true}).waitFor();await page.getByRole('button',{name:'Back to the island',exact:true}).click();
  await page.getByRole('button',{name:'Edit island',exact:true}).click();await editorReady();
  await page.getByRole('button',{name:'Creator’s note'}).click();await page.getByRole('textbox',{name:'Creator note',exact:true}).fill('An unfinished revision.');await page.getByRole('button',{name:'Keep these words'}).click();await waitSaved(id,'note','An unfinished revision.');
  assert.equal((await publication(id)).note,fixedSnapshot.note,'autosave never overwrites the placed snapshot');
  await publishCurrent();assert.equal(server.publications.get(onlineId).site_id,placed.siteId,'updates retain the assigned address');assert.equal((await publication(id)).note,'An unfinished revision.');

  // Start another creation; the first one must remain independently editable.
  await page.getByRole('button',{name:'Create an island',exact:true}).click();await page.getByRole('textbox',{name:'Island name',exact:true}).fill('A second little world');await page.getByRole('button',{name:'Make this my island',exact:true}).click();await editorReady();
  const secondId=await page.evaluate(()=>location.hash.split('/')[2]);await waitSaved(secondId,'name','A second little world');
  await page.getByRole('button',{name:'Return to the sea',exact:true}).click();await oceanReady();await page.getByRole('button',{name:'My islands',exact:false}).click();
  await page.getByRole('button',{name:'Continue building A browser test island',exact:true}).click();await editorReady();assert.equal((await draft(id)).note,'An unfinished revision.');assert.equal((await draft(secondId)).name,'A second little world');

  // Full export and defensive import still work after the editor split.
  await page.getByRole('button',{name:'Island settings',exact:true}).click();const downloadEvent=page.waitForEvent('download');await page.getByRole('button',{name:'Export island',exact:true}).click();const download=await downloadEvent;
  assert.deepEqual(JSON.parse(await readFile(await download.path(),'utf8')),await draft(id));
  await page.getByLabel('Import island file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"version":1}')});await page.getByText('This file is not a supported Little Sea Stories island.',{exact:true}).waitFor();
  const valid={...await draft(id),name:'An imported shore'};await page.getByLabel('Import island file').setInputFiles({name:'island.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(valid))});await waitSaved(id,'name','An imported shore');
  await page.getByRole('button',{name:'Undo',exact:true}).click();await waitSaved(id,'name','A browser test island');

  await page.evaluate(async id=>{const {localRepository}=await import('/src/services/localRepository.ts');const document=await localRepository.read(id,'draft');document.note='Recovered after an interrupted save.';localRepository.stageDraft(id,document);},id);
  await page.reload();await editorReady();assert.equal((await draft(id)).note,'Recovered after an interrupted save.','recovery journal restores an unacknowledged local draft');
  assert.equal((await publication(id)).note,'An unfinished revision.','recovery never overwrites the placed snapshot');

  await page.getByRole('button',{name:'Return to the sea',exact:true}).click();await oceanReady();
  await page.locator('[data-testid="ocean-canvas"]').focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowUp');await page.waitForTimeout(700);
  const viewBefore=await page.evaluate(async()=>{const {localRepository}=await import('/src/services/localRepository.ts');return localRepository.readView();});
  await page.evaluate(()=>{location.hash='/island/5ea00000-0000-4000-8000-000000000001';});await editorReady();await page.getByRole('button',{name:'Return to the sea',exact:true}).click();await oceanReady();await page.waitForTimeout(650);
  const viewAfter=await page.evaluate(async()=>{const {localRepository}=await import('/src/services/localRepository.ts');return localRepository.readView();});assert.deepEqual(viewAfter,viewBefore,'returning restores the same ocean camera');

  // Repository integrity under simultaneous local allocation, using real IndexedDB.
  await page.evaluate(async()=>{
    const {localRepository}=await import('/src/services/localRepository.ts');const {createIsland}=await import('/src/game/island.ts');
    const a=await localRepository.createDraft(),b=await localRepository.createDraft();
    const [first,second]=await Promise.all([localRepository.placeInSea(a.id,createIsland('haven','Concurrent A')),localRepository.placeInSea(b.id,createIsland('haven','Concurrent B'))]);
    if(first.siteId===second.siteId)throw new Error('Concurrent local allocation collided');
    const repeat=await localRepository.placeInSea(a.id,createIsland('haven','Concurrent A updated'));if(repeat.siteId!==first.siteId)throw new Error('Repeated placement moved an island');
    let rejected=false;try{await localRepository.saveDraft('5ea00000-0000-4000-8000-000000000001',createIsland());}catch{rejected=true;}if(!rejected)throw new Error('Sample was editable');
  });

  await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.equal(await page.getByRole('button',{name:'Create an island',exact:true}).isVisible(),true);
  await page.getByRole('button',{name:'Open region view',exact:true}).tap();await page.waitForSelector('[data-testid="region-canvas"][data-ready="true"]');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'region UI fits phone width');
  const mobileChartX=await page.locator('[data-testid="region-canvas"]').getAttribute('data-map-x');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:160,y:430,id:0}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:240,y:490,id:0}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForFunction(before=>document.querySelector('[data-testid="region-canvas"]').dataset.mapX!==before,mobileChartX);
  assert.notEqual(await page.locator('[data-testid="region-canvas"]').getAttribute('data-map-x'),mobileChartX,'phone drag pans the atlas');
  const pinchScale=Number(await page.locator('[data-testid="region-canvas"]').getAttribute('data-half-height'));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:140,y:430,id:0},{x:240,y:430,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:110,y:430,id:0},{x:270,y:430,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForFunction(before=>Number(document.querySelector('[data-testid="region-canvas"]').dataset.halfHeight)<before,pinchScale);
  assert.ok(Number(await page.locator('[data-testid="region-canvas"]').getAttribute('data-half-height'))<pinchScale,'phone pinch zooms the atlas');
  await page.getByRole('button',{name:'Return to ocean view',exact:true}).tap();await oceanReady();
  await searchIsland('5ea00000-0000-4000-8000-000000000001');const touchOrigin=await liveBoat();
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:325,y:610,id:0}]});await page.waitForTimeout(900);
  assert.equal(await page.locator('.sea-steer-cursor').isVisible(),true,'touch hold displays the boat cursor');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(100);
  assert.equal(await page.locator('.sea-steer-cursor').isVisible(),false,'touch release clears the cursor');
  const touchEnd=await liveBoat();assert.ok(Math.hypot(touchEnd.x-touchOrigin.x,touchEnd.z-touchOrigin.z)>2,'phone hold steers without dragging');
  await page.waitForTimeout(200);assert.deepEqual(await liveBoat(),touchEnd,'touch release stops sailing');
  await searchIsland('5ea00000-0000-4000-8000-000000000001');const mobilePoint=await islandPoint('5ea00000-0000-4000-8000-000000000001');
  await page.touchscreen.tap(mobilePoint.x,mobilePoint.y);
  await page.getByRole('dialog',{name:'Island information',exact:true}).waitFor();
  await page.getByRole('button',{name:'Visit this island',exact:true}).tap();
  await editorReady();assert.equal(await page.getByRole('button',{name:'Orbit camera',exact:true}).isVisible(),true);
  assert.equal(await page.getByRole('region',{name:'Island editor'}).count(),0);

  const legacy={...await draft(id),name:'A legacy island kept safe'};
  const migrationContext=await browser.newContext({viewport:{width:1200,height:800}});
  await migrationContext.addInitScript(document=>{localStorage.setItem('ocenia.island.v1',JSON.stringify(document));},legacy);
  await migrationContext.route('https://*.supabase.co/**',server.handle);await server.signIn(migrationContext);const migrationPage=await migrationContext.newPage();migrationPage.on('pageerror',error=>errors.push(error.message));
  await migrationPage.goto(url);await migrationPage.waitForSelector('[data-testid="ocean-host"][data-ready="true"]');
  const migrated=await migrationPage.evaluate(async()=>{const {localRepository}=await import('/src/services/localRepository.ts');return {entries:await localRepository.list(),document:await localRepository.read('legacy-prototype','draft'),legacy:JSON.parse(localStorage.getItem('ocenia.island.v1'))};});
  assert.deepEqual(migrated.document,legacy);assert.deepEqual(migrated.legacy,legacy,'the original prototype save is preserved');assert.ok(migrated.entries.find(entry=>entry.id==='legacy-prototype').siteId);
  await migrationPage.reload();await migrationPage.waitForSelector('[data-testid="ocean-host"][data-ready="true"]');
  assert.equal(await migrationPage.evaluate(async()=>{const {localRepository}=await import('/src/services/localRepository.ts');return (await localRepository.list()).filter(entry=>entry.id==='legacy-prototype').length;}),1,'migration is idempotent');await migrationContext.close();
  const regionPage=await context.newPage();regionPage.on('pageerror',error=>errors.push(error.message));await regionPage.goto(url+'#/regions');await regionPage.waitForSelector('[data-testid="region-canvas"][data-ready="true"]');await regionPage.getByRole('button',{name:'Return to ocean view',exact:true}).click();await regionPage.waitForSelector('[data-testid="ocean-host"][data-ready="true"]');await regionPage.close();
  assert.deepEqual(errors,[],'no browser runtime/shader errors');
  console.log('PASS: regional map modal/blur, local zoom cap/no whole-sea reveal, chart mouse/touch pan/pinch, boat preservation, browser Back/direct region routes, audio lifecycle, wake/shaders, sailing/stops/input isolation, bounds avoidance, phone visits, ocean discovery/search, server samples/discovery/publication with mocked Supabase, local drafts/recovery, editor controls/history/pinch, stable allocation/snapshots, backups, migration, and mobile DOM. No visual checks or screenshots.');
}catch(error){console.error('Browser errors:',errors);console.error('Current route:',page.url());console.error('Dialogs:',await page.getByRole('dialog').allTextContents());throw error;}finally{await browser.close();}
