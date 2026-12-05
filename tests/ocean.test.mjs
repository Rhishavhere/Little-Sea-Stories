import test from 'node:test';
import assert from 'node:assert/strict';
import { addressFor, allocateNearby, CELL_SIZE, CHUNK_CELLS, densityAt, HOME, siteAt, siteFromId, sitesInChunk } from '../src/game/ocean.ts';

test('procedural sites are independent of chunk generation order, including negative chunks',()=>{
  const coordinates=[[0,0],[-1,0],[1,-1],[-2,-2],[3,4]];
  const first=coordinates.flatMap(([x,z])=>sitesInChunk(x,z));
  const second=coordinates.toReversed().flatMap(([x,z])=>sitesInChunk(x,z));
  assert.deepEqual(first.sort((a,b)=>a.id.localeCompare(b.id)),second.sort((a,b)=>a.id.localeCompare(b.id)));
  assert.equal(new Set(first.map(site=>site.id)).size,first.length);
  for(const site of first)assert.deepEqual(siteFromId(site.id),site);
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
