import test from 'node:test';
import assert from 'node:assert/strict';
import { parseReceipt, parseSummary, publishFailure, islandShareUrl } from '../src/services/cloudProtocol.ts';
import { siteAt } from '../src/game/ocean.ts';

const site = [...Array(10)].flatMap((_,z)=>[...Array(10)].map((_,x)=>siteAt(x,z))).find(Boolean);
const receipt={id:'ba000000-0000-4000-8000-000000000001',revision:2,siteId:site.id,publishedRevision:2,isPublic:true};
test('online acknowledgement rejects malformed versions/addresses instead of marking a draft synced',()=>{
  assert.deepEqual(parseReceipt(receipt),receipt);
  for(const patch of [{id:'sample-lantern'},{revision:0},{siteId:'v2:0:0'},{publishedRevision:3},{isPublic:'true'}])assert.throws(()=>parseReceipt({...receipt,...patch}));
});
test('publish errors preserve actionable recovery without exposing SQL details',()=>{
  assert.match(publishFailure({message:'BETA_INVITE_REQUIRED'}),/beta invitation/);
  assert.match(publishFailure({message:'REVISION_CONFLICT'}),/Nothing was overwritten/);
  assert.match(publishFailure({message:'database password secret sql stack'}),/local draft has been kept/);
  assert.doesNotMatch(publishFailure({message:'database password secret sql stack'}),/secret/);
});
test('share links remove transient query/hash credentials and target a server ID',()=>{
  const url=islandShareUrl(receipt.id,'https://example.com/game/?code=private#/island/local/edit');
  assert.equal(url,`https://example.com/game/#/island/${receipt.id}`);
  assert.throws(()=>islandShareUrl('sample-lantern','https://example.com/'));
});
test('public summaries preserve server sample labels and discard unexpected document data',()=>{
  const row={island_id:receipt.id,site_id:site.id,region_id:site.regionId,name:'A shore',author:'A traveler',is_sample:true,document:{note:'not summary metadata'}};
  assert.deepEqual(parseSummary(row),{id:receipt.id,siteId:site.id,name:row.name,author:row.author,kind:'sample'});
  assert.equal(parseSummary({...row,is_sample:false}).kind,'online');
  assert.throws(()=>parseSummary({...row,region_id:'r999_999'}));
});
