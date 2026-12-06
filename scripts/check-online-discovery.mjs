// Network/data/DOM checks only. No screenshots and no real Supabase writes.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {makeMockSea} from './mock-sea.mjs';
import {siteAt} from '../src/game/ocean.ts';

const base=process.env.OCENIA_TEST_URL||'http://127.0.0.1:5173/';
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],server=makeMockSea();
const context=await browser.newContext({viewport:{width:1440,height:900}});
await context.route('https://*.supabase.co/**',server.handle);await server.signIn(context);
const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
const farId='ba000000-0000-4000-8000-000000000099';
const farSite=[...Array(10)].map((_,x)=>siteAt(80+x,80)).find(Boolean);
const doc={...structuredClone([...server.publications.values()][0].document),name:'A faraway account story'};
server.publications.set(farId,{island_id:farId,site_id:farSite.id,region_id:farSite.regionId,world_x:farSite.x,world_z:farSite.z,name:doc.name,author:doc.author,document:doc,revision:1,is_sample:false,listed:true});
server.privateRows.set(farId,{id:farId,owner_id:server.owner,local_id:'far-local-draft',document:doc,revision:1,site_id:farSite.id,is_sample:false,updated_at:new Date().toISOString()});
server.byLocalId.set('far-local-draft',farId);
const ready=p=>p.waitForSelector('[data-testid="ocean-host"][data-ready="true"]');
const boat=()=>page.locator('[data-testid="ocean-host"]').evaluate(el=>({x:Number(el.dataset.boatX),z:Number(el.dataset.boatZ)}));
try{
  await page.goto(base);await ready(page);await page.waitForTimeout(600);
  const origin=await boat();assert.ok(Math.abs(origin.x-farSite.x)>1000);
  await page.getByRole('button',{name:'My islands',exact:false}).click();
  await page.getByRole('button',{name:`Use compass for ${doc.name}`,exact:true}).click();
  await page.getByRole('status',{name:`Compass toward ${doc.name}`}).waitFor();
  assert.deepEqual(await boat(),origin,'My islands compass must not move the boat');
  assert.equal(await page.getByRole('complementary',{name:'My islands',exact:true}).count(),0,'Choosing a library route closes the library');
  await page.getByRole('button',{name:'Clear destination',exact:true}).click();
  await page.getByRole('button',{name:'Search islands',exact:true}).click();
  await page.getByLabel('Island address or ID').fill(farId);await page.getByRole('button',{name:'Find island',exact:true}).click();
  await page.getByRole('heading',{name:doc.name,exact:true}).waitFor();
  await page.getByRole('button',{name:'Use compass',exact:false}).click();
  assert.deepEqual(await boat(),origin,'Global server search/compass must not teleport');
  await page.getByRole('status',{name:`Compass toward ${doc.name}`}).waitFor();
  await page.getByRole('button',{name:'Search islands',exact:true}).click();
  await page.getByRole('button',{name:'Jump to neighborhood',exact:false}).click();
  await page.waitForFunction(({x,z})=>{const host=document.querySelector('[data-testid="ocean-host"]');return Math.hypot(Number(host.dataset.boatX)-x,Number(host.dataset.boatZ)-z)<30;},{x:farSite.x,z:farSite.z});
  // A fresh arrival is back near the sample neighborhood; route to the distant account island through My islands.
  await page.reload();await ready(page);
  await page.waitForFunction(x=>Math.abs(Number(document.querySelector('[data-testid="ocean-host"]').dataset.boatX)-x)>1000,farSite.x);
  await page.getByRole('button',{name:'My islands',exact:false}).click();
  await page.getByRole('button',{name:`Jump to neighborhood of ${doc.name}`,exact:true}).click();
  await page.waitForFunction(({x,z})=>{const host=document.querySelector('[data-testid="ocean-host"]');return Math.hypot(Number(host.dataset.boatX)-x,Number(host.dataset.boatZ)-z)<30;},{x:farSite.x,z:farSite.z});
  assert.equal(await page.locator('[data-testid="world-host"]').count(),0,'Library jump arrives in the ocean instead of visiting directly');
  const beforeMap=await boat();
  await page.getByRole('button',{name:'Open region view',exact:true}).click();
  const ownFlag=page.getByRole('button',{name:`Your published island: ${doc.name}`,exact:true});
  await ownFlag.waitFor();assert.equal(await page.locator('.chart-owned-island').count(),1,'Only the signed-in owner publications get personal chart flags');
  await ownFlag.click();
  await page.waitForFunction(x=>Number(document.querySelector('[data-testid="region-canvas"]').dataset.mapX)===x,farSite.x);
  assert.deepEqual(await boat(),beforeMap,'Centering an island flag changes only the chart camera');
  await page.setViewportSize({width:390,height:844});await ownFlag.waitFor();
  await page.waitForFunction(()=>document.querySelector('[data-testid="region-canvas"]').clientWidth<390);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.getByRole('button',{name:'Return to ocean view',exact:true}).click();
  assert.deepEqual(await boat(),beforeMap,'Folding the chart preserves boat position');
  await page.setViewportSize({width:1440,height:900});
  await page.getByRole('button',{name:'My islands',exact:false}).click();
  const card=page.locator('.library-entries article').filter({has:page.getByRole('heading',{name:doc.name,exact:true})});
  await card.getByRole('button',{name:'Unpublish',exact:true}).click();
  await card.getByRole('button',{name:'Yes, unpublish',exact:true}).click();
  await page.getByText('Your island is no longer public.',{exact:false}).waitFor();
  assert.equal(server.publications.get(farId).listed,false);
  await page.waitForFunction(()=>!document.querySelector('[aria-label="Use compass for A faraway account story"]'));
  await page.getByRole('button',{name:'Close my islands',exact:true}).click();
  await page.getByRole('button',{name:'Open region view',exact:true}).click();
  await page.waitForSelector('[data-testid="region-canvas"][data-ready="true"]');
  assert.equal(await page.locator('.chart-owned-island').count(),0,'Unpublished account islands leave the chart');
  await page.getByRole('button',{name:'Return to ocean view',exact:true}).click();
  await page.getByRole('button',{name:'Search islands',exact:true}).click();
  await page.getByLabel('Island address or ID').fill(farId);await page.getByRole('button',{name:'Find island',exact:true}).click();
  await page.getByText('No public island matches that address.',{exact:false}).waitFor();
  const anonymous=await browser.newContext();await anonymous.route('https://*.supabase.co/**',server.handle);
  const hidden=await anonymous.newPage();hidden.on('pageerror',e=>errors.push(e.message));await hidden.goto(`${base}#/island/${farId}`);
  await hidden.getByRole('alert').filter({hasText:/island is unavailable/}).waitFor();await anonymous.close();

  // Empty server means empty public content, never browser-generated sample stories.
  const emptyServer=makeMockSea();emptyServer.publications.clear();
  const empty=await browser.newContext();await empty.route('https://*.supabase.co/**',emptyServer.handle);
  const emptyPage=await empty.newPage();emptyPage.on('pageerror',e=>errors.push(e.message));await emptyPage.goto(base);await ready(emptyPage);
  await emptyPage.getByText('0 public stories',{exact:true}).waitFor();
  assert.equal(await emptyPage.locator('[data-testid="ocean-host"]').getAttribute('data-owned-dock-count'),'0');
  assert.equal(await emptyPage.evaluate(async()=>{const {localRepository}=await import('/src/services/localRepository.ts');return (await localRepository.list()).length;}),0);
  await empty.close();

  // Offline API does not block local creation or manufacture public content.
  const offline=await browser.newContext();await offline.route('https://*.supabase.co/**',route=>route.abort('failed'));
  const offlinePage=await offline.newPage();offlinePage.on('pageerror',e=>errors.push(e.message));await offlinePage.goto(base);await ready(offlinePage);
  await offlinePage.locator('.sea-online-status').waitFor();
  await offlinePage.getByRole('button',{name:'Create an island',exact:true}).click();await offlinePage.getByLabel('Island name',{exact:true}).fill('An offline draft');
  await offlinePage.getByRole('button',{name:'Make this my island',exact:true}).click();await offlinePage.waitForSelector('[data-testid="world-host"][data-ready="true"]');
  await offlinePage.waitForTimeout(800);
  assert.equal(await offlinePage.evaluate(async()=>{const {localRepository}=await import('/src/services/localRepository.ts');return (await localRepository.list()).filter(e=>e.name==='An offline draft').length;}),1);
  await offline.close();assert.deepEqual(errors,[]);
  console.log('PASS: global search, My islands compass/jump, published owner chart flags/centering/phone resize with boat preservation, unpublish flag/search/direct-read removal, empty catalogue without browser samples, and offline local drafting. Supabase mocked; no remote writes/screenshots.');
}finally{await browser.close();}
