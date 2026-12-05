import test from 'node:test';
import assert from 'node:assert/strict';
import { addressFor, allocateNearby, CELL_SIZE, CHUNK_CELLS, chooseArrival, densityAt, findDestination, guideAt, HOME, neighborhoodArrival, previewHeight, regionAt, showScenery, siteAt, siteFromId, sitesInChunk } from '../src/game/ocean.ts';

test('procedural sites are independent of chunk generation order, including negative chunks',()=>{
  const coordinates=[[0,0],[-1,0],[1,-1],[-2,-2],[3,4]];
  const first=coordinates.flatMap(([x,z])=>sitesInChunk(x,z));
  const second=coordinates.toReversed().flatMap(([x,z])=>sitesInChunk(x,z));
  assert.deepEqual(first.sort((a,b)=>a.id.localeCompare(b.id)),second.sort((a,b)=>a.id.localeCompare(b.id)));
  assert.equal(new Set(first.map(site=>site.id)).size,first.length);
  for(const site of first)assert.deepEqual(siteFromId(site.id),site);
});

test('scenery thinning is stable, spaced, and leaves underlying address records intact',()=>{
  const sites=[];for(let z=-2;z<=2;z++)for(let x=-2;x<=2;x++)sites.push(...sitesInChunk(x,z));
  const shown=sites.filter(showScenery);assert.ok(shown.length<sites.length/3);assert.ok(shown.length>0);
  for(let i=0;i<shown.length;i++)for(let j=i+1;j<shown.length;j++)assert.ok(Math.hypot(shown[i].x-shown[j].x,shown[i].z-shown[j].z)>55);
  for(const site of sites)assert.deepEqual(siteFromId(site.id),site,'thinning never changes existing slots');
});

test('smooth preview surfaces include dry interiors, submerged boundaries, and varying coastlines',()=>{
  const sites=sitesInChunk(0,0);
  for(const site of sites){assert.ok(previewHeight(site,site.x,site.z)>.8);assert.ok(previewHeight(site,site.x+site.radius*1.5,site.z)<.1);}
  assert.notEqual(previewHeight(sites[0],sites[0].x+sites[0].radius*.7,sites[0].z),previewHeight(sites[1],sites[1].x+sites[1].radius*.7,sites[1].z));
});

test('arrivals choose only actual destinations and avoid the previous choice where possible',()=>{
  const sites=sitesInChunk(0,0).slice(0,3);
  const destinations=sites.map((site,i)=>({id:`island-${i}`,siteId:site.id,name:'A story',author:'A person',kind:'local'}));
  assert.equal(chooseArrival([],null,.5),null);
  for(const random of [0,.2,.99,1])assert.notEqual(chooseArrival(destinations,'island-0',random).id,'island-0');
  assert.equal(chooseArrival(destinations.slice(0,1),'island-0',.1).id,'island-0');
  for(const site of sites){const arrival=neighborhoodArrival(site);assert.equal(regionAt(arrival.x,arrival.z),site.regionId);assert.ok(Math.hypot(arrival.x-site.x,arrival.z-site.z)<20);}
});

test('search resolves IDs, addresses, and links without exposing scenery or mistaking coordinates',()=>{
  const site=sitesInChunk(0,0)[0];const destination={id:'local-123',siteId:site.id,name:'Quiet',author:'Me',kind:'local'};
  for(const query of ['local-123',site.id,addressFor(site.id),`https://example.test/#/island/local-123`,`${site.regionId} / ${site.cellX},${site.cellZ}`])assert.equal(findDestination([destination],query),destination);
  assert.equal(findDestination([destination],'Wrong region / '+`${site.cellX},${site.cellZ}`),null);
  assert.equal(findDestination([],site.id),null);assert.equal(findDestination([destination],'not a real island'),null);
});

test('edge compass points within the viewport and distinguishes visible destinations',()=>{
  for(const [x,y] of [[-500,450],[2200,450],[700,-800],[700,1800],[2500,-900]]){
    const guide=guideAt(x,y,1440,900,500);assert.equal(guide.onScreen,false);assert.ok(guide.x>=27&&guide.x<=1413);assert.ok(guide.y>=99&&guide.y<=811);assert.ok(Number.isFinite(guide.angle));
  }
  assert.equal(guideAt(720,400,1440,900,20).onScreen,true);
});

test('jittered sites and silhouettes leave a gap across cell and chunk edges',()=>{
  const sites=[];
  for(let z=-CHUNK_CELLS;z<=CHUNK_CELLS;z++)for(let x=-CHUNK_CELLS;x<=CHUNK_CELLS;x++){const site=siteAt(x,z);if(site)sites.push(site);}
  for(let i=0;i<sites.length;i++)for(let j=i+1;j<sites.length;j++){
    const a=sites[i],b=sites[j];
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>a.radius*1.18+b.radius*1.18,'irregular silhouettes do not overlap');
  }
});

test('noise creates reproducible dense and sparse areas',()=>{
  const densities=[];
  for(let z=-1200;z<=1200;z+=80)for(let x=-1200;x<=1200;x+=80)densities.push(densityAt(x,z));
  assert.ok(Math.max(...densities)>.75);
  assert.ok(Math.min(...densities)<.2);
  assert.equal(densityAt(-120,450),densityAt(-120,450));
});

test('local-test placement assigns nearby unique sites and stable addresses',()=>{
  const used=new Set();
  for(let i=0;i<18;i++){
    const id=`local-${i}`,site=allocateNearby(used,id,HOME);
    assert.ok(!used.has(site.id));assert.deepEqual(allocateNearby(used,id,HOME),site);
    assert.ok(Math.hypot(site.x-HOME.x,site.z-HOME.z)<CELL_SIZE*5);
    assert.ok(addressFor(site.id).includes(`${site.cellX}, ${site.cellZ}`));used.add(site.id);
  }
  assert.equal(siteFromId('v2:0:0'),null);
  assert.equal(siteFromId('v1:1.5:0'),null);
  assert.equal(siteFromId('v1:1000001:0'),null);
});
