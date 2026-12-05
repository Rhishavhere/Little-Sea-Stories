// Behavioral and runtime checks only. Visual review belongs to the user.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const browser=await chromium.launch({headless:true,channel:'msedge',args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const context=await browser.newContext({viewport:{width:1440,height:900}});
const page=await context.newPage();
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
try {
  await page.goto(process.env.OCENIA_TEST_URL||'http://127.0.0.1:5173/');
  await page.getByRole('dialog',{name:'Somewhere to call your own.'}).waitFor();
  await page.getByRole('textbox',{name:'Island name',exact:true}).fill('A browser test island');
  await page.getByRole('button',{name:'Make this my island'}).click();
  await page.waitForSelector('[data-testid="world-host"][data-ready="true"]');
  await page.getByRole('heading',{name:'A browser test island',exact:true}).waitFor();
  await page.waitForFunction(()=>localStorage.getItem('ocenia.island.v1'));

  assert.equal(await page.getByRole('button',{name:'Carve land',exact:true}).count(),1);
  assert.equal(await page.getByRole('button',{name:'Carve water',exact:true}).count(),0);
  const cameraOnlyBefore=await page.evaluate(()=>localStorage.getItem('ocenia.island.v1'));
  assert.equal(await page.getByRole('slider',{name:'Island rotation',exact:true}).count(),0,'no viewing-angle slider');
  const defaultAngle=Math.atan2(23,34)*180/Math.PI;
  const waitAngle=angle=>page.waitForFunction(expected=>Math.abs(Number(document.querySelector('[data-testid="world-host"]').dataset.viewAngle)-expected)<.02,angle);
  await page.getByRole('button',{name:'Orbit camera',exact:true}).click();
  await page.mouse.move(700,450);await page.mouse.down();await page.mouse.move(1000,520,{steps:10});await page.mouse.up();
  await waitAngle(defaultAngle-45);
  await page.mouse.move(1000,450);await page.mouse.down();await page.mouse.move(400,450,{steps:10});await page.mouse.up();
  await waitAngle(defaultAngle+45);
  await page.getByRole('button',{name:'Center island'}).click();await waitAngle(defaultAngle);
  await page.mouse.move(700,400);await page.mouse.down();await page.mouse.move(700,550,{steps:8});await page.mouse.up();
  await waitAngle(defaultAngle);
  await page.getByRole('button',{name:'Pan camera',exact:true}).click();
  await page.mouse.move(700,450);await page.mouse.down({button:'right'});await page.mouse.move(780,450,{steps:8});await page.mouse.up({button:'right'});
  await waitAngle(defaultAngle-24);
  await page.getByRole('button',{name:'Center island'}).click();await waitAngle(defaultAngle);
  assert.equal(await page.evaluate(()=>localStorage.getItem('ocenia.island.v1')),cameraOnlyBefore,'view rotation does not edit island content');

  await page.getByRole('button',{name:'Creator’s note'}).click();
  await page.getByRole('textbox',{name:'Creator note',exact:true}).fill('A persisted note from a browser check.');
  await page.getByRole('button',{name:'Keep these words'}).click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('ocenia.island.v1')).note==='A persisted note from a browser check.');
  await page.reload();
  await page.getByRole('heading',{name:'A browser test island',exact:true}).waitFor();
  await page.getByRole('button',{name:'Visit your island'}).click();
  assert.equal(await page.getByRole('region',{name:'Island editor'}).count(),0);
  await page.getByRole('button',{name:'Orbit camera',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Back to creating'}).count(),1,'orbit selection preserves visit mode');
  await page.getByRole('button',{name:'Creator’s note'}).click();
  await page.getByText('A persisted note from a browser check.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Back to the island',exact:true}).click();
  await page.getByRole('button',{name:'Back to creating'}).click();

  await page.getByRole('button',{name:'Grow land',exact:true}).click();
  const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('ocenia.island.v1')).heights);
  await page.mouse.move(830,410);await page.mouse.down();await page.waitForTimeout(350);await page.mouse.move(850,430,{steps:8});await page.mouse.up();
  await page.waitForTimeout(900);
  const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('ocenia.island.v1')).heights);
  assert.notDeepEqual(before,after,'painting changes terrain');
  await page.getByRole('button',{name:'Undo',exact:true}).click();await page.waitForTimeout(900);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('ocenia.island.v1')).heights),before,'undo restores the full stroke');
  await page.getByRole('button',{name:'Redo',exact:true}).click();await page.waitForTimeout(900);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('ocenia.island.v1')).heights),after,'redo restores the full stroke');

  // A short two-finger gesture must not start a one-finger terrain stroke.
  const cdp=await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:700,y:450,id:0}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:700,y:450,id:0},{x:800,y:450,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:680,y:450,id:0},{x:820,y:450,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForTimeout(800);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('ocenia.island.v1')).heights),after,'pinching does not paint');
  await page.getByRole('button',{name:'Center island'}).click();await page.waitForTimeout(600);

  await page.getByRole('tab',{name:'Stories',exact:true}).click();
  await page.mouse.click(720,450);
  await page.getByRole('textbox',{name:'Story title',exact:true}).pressSequentially('A small discovery');
  await page.getByRole('textbox',{name:'Story text',exact:true}).fill('These words belong to a place.');
  await page.getByRole('button',{name:'Plant this story'}).click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('ocenia.island.v1')).points.length===1);
  await page.getByRole('button',{name:'Visit your island'}).click();
  await page.getByRole('button',{name:/01 A small discovery/}).click();
  await page.getByText('These words belong to a place.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Back to the island',exact:true}).click();
  await page.getByRole('button',{name:'Back to creating'}).click();

  await page.getByRole('button',{name:'Island settings'}).click();
  const downloadEvent=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export island',exact:true}).click();
  const download=await downloadEvent;
  const exported=JSON.parse(await readFile(await download.path(),'utf8'));
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ocenia.island.v1')));
  assert.deepEqual(exported,saved,'export contains the full authored document');
  await page.getByLabel('Import island file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"version":1}')});
  await page.getByText('This file is not a supported Ocenia island.',{exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('ocenia.island.v1'))),saved,'invalid import leaves the existing island intact');
  const imported={...saved,name:'Imported test island'};
  await page.getByLabel('Import island file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(imported))});
  await page.getByRole('heading',{name:'Imported test island',exact:true}).waitFor();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('ocenia.island.v1')).name==='Imported test island');
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  await page.getByRole('heading',{name:'A browser test island',exact:true}).waitFor();

  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'mobile layout has no horizontal page overflow');
  assert.equal(await page.getByRole('button',{name:'Zoom in'}).isVisible(),true);
  assert.equal(await page.getByRole('button',{name:'Orbit camera',exact:true}).isVisible(),true,'touch-sized layout includes orbit tool');
  await page.getByRole('button',{name:'Island settings'}).click();
  await page.getByRole('switch',{name:'Reduced motion'}).click();
  assert.deepEqual(errors,[],'no browser runtime or WebGL shader errors');
  console.log('PASS: renderer startup, front-orbit controls/bounds/reset, onboarding, note persistence, reading mode, terrain stroke/undo/redo, pinch gesture isolation, story placement/reading, full export, invalid/valid import and undo, mobile DOM layout, and settings. No screenshots or visual assessment performed.');
} catch(error) {console.error('Browser errors:',errors);console.error('Dialog text:',await page.getByRole('dialog').allTextContents());throw error;} finally {await browser.close();}
