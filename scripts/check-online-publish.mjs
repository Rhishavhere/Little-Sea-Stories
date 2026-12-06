// Functional checks only, all Supabase network responses mocked; no remote writes/emails.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {makeMockSea} from './mock-sea.mjs';

const base=process.env.OCENIA_TEST_URL||'http://127.0.0.1:5173/';
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const context=await browser.newContext({viewport:{width:1440,height:900}});
const errors=[],server=makeMockSea({approved:false}),{owner,user}=server;
await context.route('https://*.supabase.co/**',server.handle);
const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
try{
  await page.goto(base);await page.waitForSelector('[data-testid="ocean-host"][data-ready="true"]');
  await page.getByRole('button',{name:'Create an island',exact:true}).click();
  await page.getByRole('textbox',{name:'Island name',exact:true}).fill('Online test shore');
  await page.getByRole('button',{name:'Make this my island',exact:false}).click();
  await page.waitForSelector('[data-testid="world-host"][data-ready="true"]');
  const localId=page.url().match(/island\/([^/]+)\/edit/)[1];
  await page.getByRole('button',{name:'Publish',exact:true}).click();
  await page.getByRole('textbox',{name:'Account email'}).fill(user.email);
  await page.getByLabel('Account password',{exact:true}).fill('test-password-only');
  await page.getByRole('button',{name:'Create account',exact:true}).last().click();
  await page.getByRole('status').filter({hasText:/Check your email/}).waitFor();
  assert.equal(server.calls,0,'Signup confirmation must never upload a draft');
  await page.getByRole('textbox',{name:'Account email'}).fill(user.email);
  await page.getByLabel('Account password',{exact:true}).fill('test-password-only');
  await page.getByRole('button',{name:'Sign in',exact:true}).last().click();
  await page.getByRole('button',{name:'Publish island',exact:true}).waitFor();
  assert.equal(server.calls,0,'Signing in alone must never publish');
  await page.getByRole('button',{name:'Publish island',exact:true}).click();
  await page.getByRole('alert').filter({hasText:/beta invitation/}).waitFor();
  assert.equal(await page.getByLabel('Beta account ID').inputValue(),owner);
  const draft=()=>page.evaluate(async id=>{const {localRepository}=await import('/src/services/localRepository.ts');return localRepository.read(id,'draft');},localId);
  assert.equal((await draft()).name,'Online test shore','Failed publication preserves the local draft');
  server.approved=true;
  await page.getByRole('button',{name:'Publish island',exact:true}).click();
  await page.getByLabel('Published island link').waitFor();
  const link=await page.getByLabel('Published island link').inputValue(),islandId=server.byLocalId.get(localId),uploaded=server.publications.get(islandId).document,siteId=server.publications.get(islandId).site_id;assert.equal(link,`${base}#/island/${islandId}`);
  const binding=await page.evaluate(async ({owner,localId})=>{const {localRepository}=await import('/src/services/localRepository.ts');return localRepository.readCloudBinding(owner,localId);},{owner,localId});
  assert.equal(binding.receipt.revision,1);assert.equal(binding.receipt.siteId,siteId);
  assert.deepEqual(await draft(),uploaded,'Acknowledgement never deletes or changes the local copy');
  // Fresh storage/session: the share link must load a public snapshot without signing in.
  const visitor=await browser.newContext({viewport:{width:390,height:844}});await visitor.route('https://*.supabase.co/**',server.handle);
  const visit=await visitor.newPage();visit.on('pageerror',e=>errors.push(e.message));await visit.goto(link);
  await visit.waitForSelector('[data-testid="world-host"][data-ready="true"]');
  assert.equal(await visit.getByRole('heading',{name:'Online test shore',exact:true}).count(),1);
  assert.equal(await visit.getByRole('button',{name:'Publish',exact:true}).count(),0);
  assert.equal(await visit.getByRole('button',{name:'Edit island',exact:true}).count(),0);
  assert.match(await visit.locator('.local-badge').textContent(),/PUBLIC ISLAND/);
  // Sign in on a fresh device and explicitly resume the owner cloud copy.
  await visit.getByRole('button',{name:'Return to the sea',exact:true}).click();
  await visit.waitForSelector('[data-testid="ocean-host"][data-ready="true"]');
  await visit.getByRole('button',{name:'My islands',exact:false}).click();
  await visit.getByRole('button',{name:'Sign in / create account',exact:true}).click();
  await visit.getByRole('button',{name:'Sign in',exact:true}).first().click();
  await visit.getByLabel('Account email').fill(user.email);await visit.getByLabel('Account password').fill('test-password-only');
  await visit.getByRole('button',{name:'Sign in',exact:true}).last().click();
  await visit.getByText('Signed in as',{exact:false}).waitFor();
  await visit.getByRole('button',{name:'Close dialog',exact:true}).click();
  await visit.getByRole('button',{name:'My islands',exact:false}).click();
  await visit.getByRole('button',{name:'Open account island Online test shore',exact:true}).click();
  await visit.waitForSelector('[data-testid="world-host"][data-ready="true"]');
  assert.match(visit.url(),new RegExp(`/island/${localId}/edit$`));
  assert.deepEqual(await visit.evaluate(async id=>{const {localRepository}=await import('/src/services/localRepository.ts');return localRepository.read(id,'draft');},localId),uploaded);
  await visitor.close();
  // Cancel leaves draft, and the mobile editor still exposes the primary Publish action.
  await page.getByRole('button',{name:'Close dialog',exact:true}).click();
  await page.setViewportSize({width:390,height:844});assert.equal(await page.getByRole('button',{name:'Publish',exact:true}).isVisible(),true);
  await page.reload();await page.waitForSelector('[data-testid="world-host"][data-ready="true"]');assert.equal((await draft()).name,'Online test shore');
  // Email-confirmation return restores the pending draft, strips tokens and never uploads.
  const callsBefore=server.calls;
  await page.evaluate(id=>localStorage.setItem('little-sea-stories.pending-publish',JSON.stringify({localId:id,at:Date.now()})),localId);
  await page.goto(`${base}#access_token=${server.token}&refresh_token=test-refresh&expires_in=3600&token_type=bearer&type=signup`);
  await page.waitForSelector('[data-testid="world-host"][data-ready="true"]');
  assert.match(page.url(),new RegExp(`/island/${localId}/edit$`));assert.equal(page.url().includes('access_token'),false);
  assert.equal(server.calls,callsBefore,'Confirmation return must not publish automatically');
  assert.deepEqual(errors,[]);
  console.log('PASS: Publish/sign-in, no upload on login, beta denial and retry, local draft/receipt preservation, public share-link visit in a fresh phone-sized session, read-only access, mobile Publish, reload. Supabase mocked; no remote writes or visual checks.');
}finally{await browser.close();}
