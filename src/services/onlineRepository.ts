import { parseIsland, type Island } from '../game/island.ts';
import { siteFromId, findDestination, type OceanDestination } from '../game/ocean.ts';
import { localRepository } from './localRepository';
import { getSupabase, clearPendingPublish } from './supabaseClient';
import { parseReceipt, parseSummary, publishFailure, uuidPattern, type CloudReceipt, type CloudLibraryItem } from './cloudProtocol.ts';

export async function publishIsland(localId: string, document: Island): Promise<CloudReceipt> {
  // This local acknowledgement is required BEFORE any remote write.
  await localRepository.saveDraft(localId, document);
  const client = getSupabase();
  const {data:{session},error:sessionError}=await client.auth.getSession();
  if(sessionError||!session)throw new Error('Please sign in again to publish. Your island is saved locally.');
  const {data:identity,error:identityError} = await client.auth.getUser(session.access_token);
  if (identityError || !identity.user) throw new Error('Please sign in again to publish. Your island is saved locally.');
  const ownerId = identity.user.id;
  const binding = await localRepository.readCloudBinding(ownerId,localId);
  const {data,error} = await client.rpc('save_island', {
    p_local_id:localId, p_document:document, p_expected_revision:binding?.receipt.revision ?? 0, p_publish:true,
  }).setHeader('Authorization',`Bearer ${session.access_token}`);
  if (error) throw new Error(publishFailure(error));
  const receipt = parseReceipt(data);
  if (!receipt.isPublic || !receipt.siteId || receipt.publishedRevision !== receipt.revision) {
    throw new Error('The server saved this island but did not confirm publication. Your local copy is safe.');
  }
  // Never clear/delete the local document. Retry remains safe even if this receipt save fails.
  await localRepository.saveCloudBinding({ownerId,localId,receipt});
  clearPendingPublish();
  return receipt;
}

export async function readOnlineIsland(id: string): Promise<{document:Island;siteId:string;isSample:boolean}> {
  if (!uuidPattern.test(id)) throw new Error('This is not a valid online island address.');
  const {data,error} = await getSupabase().from('island_publications').select('document,site_id,is_sample').eq('island_id',id).single();
  if (error || !data) throw new Error('This island is unavailable. It may be unpublished, or the connection may have been interrupted.');
  if(typeof data.site_id!=='string'||!siteFromId(data.site_id))throw new Error('This island address could not be loaded.');
  return {document:parseIsland(JSON.stringify(data.document)),siteId:data.site_id,isSample:data.is_sample===true};
}

export async function arrivalIsland(previousId:string|null):Promise<OceanDestination|null> {
  const {data,error}=await getSupabase().rpc('arrival_island',{p_previous_id:previousId&&uuidPattern.test(previousId)?previousId:null});
  if(error)throw new Error('The shared sea could not be reached. Your local drafts are safe.');
  return data?.length?parseSummary(data[0]):null;
}

export async function neighborhoodIslands(regionId:string,signal?:AbortSignal):Promise<OceanDestination[]> {
  const match=/^r(-?\d+)_(-?\d+)$/.exec(regionId);if(!match)return [];
  const x=Number(match[1]),z=Number(match[2]),regions:string[]=[];
  for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)regions.push(`r${x+dx}_${z+dz}`);
  const items:OceanDestination[]=[];
  for(let offset=0;offset<1000;offset+=100){
    let query=getSupabase().from('ocean_islands').select('*').in('region_id',regions).order('island_id').range(offset,offset+99);
    if(signal)query=query.abortSignal(signal);
    const {data,error}=await query;
    if(error)throw new Error('Nearby stories could not be loaded. Check your connection; your drafts are safe.');
    items.push(...(data??[]).map(parseSummary));if((data?.length??0)<100)break;
  }
  return items;
}

export async function searchOnlineIsland(query:string):Promise<OceanDestination|null> {
  const text=query.trim();if(!text)return null;
  const link=/[\/#]island\/([a-z0-9-]+)/i.exec(text),id=link?.[1]??text;
  let request=getSupabase().from('ocean_islands').select('*');
  if(uuidPattern.test(id))request=request.eq('island_id',id);
  else {
    const direct=siteFromId(text),coords=/(-?\d+)\s*,\s*(-?\d+)\s*\)?$/.exec(text);
    const site=direct??(coords?siteFromId(`v1:${Number(coords[1])}:${Number(coords[2])}`):null);
    if(!site)return null;
    request=request.eq('site_id',site.id);
  }
  const {data,error}=await request.maybeSingle();
  if(error)throw new Error('Search could not reach the shared sea. Please try again.');
  if(!data)return null;
  const result=parseSummary(data);
  return findDestination([result],query)?result:null;
}

export async function cloudLibrary(ownerId:string):Promise<CloudLibraryItem[]> {
  const {data,error}=await getSupabase().from('islands').select('id,local_id,document,revision,site_id,updated_at').eq('owner_id',ownerId).eq('is_sample',false).order('updated_at',{ascending:false}).limit(10);
  if(error)throw new Error('Your account islands could not be loaded. Local drafts are still available.');
  if(!data?.length)return [];
  const {data:publicRows,error:publicError}=await getSupabase().from('ocean_islands').select('island_id').in('island_id',(data??[]).map(i=>i.id));
  if(publicError)throw new Error('Your published status could not be checked. Please try again.');
  const visible=new Set((publicRows??[]).map(i=>i.island_id));
  return (data??[]).map(row=>{const doc=parseIsland(JSON.stringify(row.document));return {id:row.id,localId:row.local_id,name:doc.name,author:doc.author,revision:row.revision,siteId:row.site_id,updatedAt:row.updated_at,isPublic:visible.has(row.id)};});
}

export async function resumeCloudIsland(id:string):Promise<string> {
  const client=getSupabase();const {data:identity,error:identityError}=await client.auth.getUser();
  if(identityError||!identity.user)throw new Error('Please sign in again to open your cloud island.');
  const {data,error}=await client.from('islands').select('local_id,document,revision,site_id').eq('id',id).single();
  if(error||!data)throw new Error('This cloud island could not be opened by your account.');
  const doc=parseIsland(JSON.stringify(data.document));
  if(!/^[a-zA-Z0-9-]{1,100}$/.test(data.local_id))throw new Error('This cloud island needs a compatible local draft ID.');
  const existing=(await localRepository.list()).find(e=>e.id===data.local_id);
  if(existing){
    // Existing unsynced edits always win locally; never overwrite them with a cloud fetch.
    const local=await localRepository.read(existing.id,'draft');
    if(JSON.stringify(local)!==JSON.stringify(doc))return existing.id;
  } else await localRepository.restoreCloudDraft(data.local_id,doc);
  await localRepository.saveCloudBinding({ownerId:identity.user.id,localId:data.local_id,receipt:{id,revision:data.revision,siteId:data.site_id,publishedRevision:null,isPublic:false}});
  return data.local_id;
}

export async function unpublishIsland(id:string):Promise<void> {
  const {error}=await getSupabase().rpc('unpublish_island',{p_island_id:id});
  if(error)throw new Error('The island could not be unpublished. Please try again.');
}
