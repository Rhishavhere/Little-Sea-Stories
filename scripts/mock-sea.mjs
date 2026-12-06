// Test transport only. Stories come from the checked-in server seed SQL, not game runtime.
import {readFileSync} from 'node:fs';
import {siteAt,isReservedScenerySite} from '../src/game/ocean.ts';

export function makeMockSea({approved=true}={}) {
  const owner='ba000000-0000-4000-8000-000000000001';
  const user={id:owner,aud:'authenticated',role:'authenticated',email:'tester@example.invalid',app_metadata:{provider:'email'},user_metadata:{},created_at:new Date().toISOString()};
  const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
  const token=`${enc({alg:'HS256',typ:'JWT'})}.${enc({sub:owner,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})}.test`;
  const session={access_token:token,refresh_token:'test-refresh',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user};
  const sites=[];
  for(let z=-18;z<=18;z++)for(let x=-18;x<=18;x++){const s=siteAt(x,z);if(s&&!isReservedScenerySite(s))sites.push(s);}
  const publications=new Map(),privateRows=new Map(),byLocalId=new Map();
  const allocate=(x,z)=>sites.filter(s=>![...publications.values(),...privateRows.values()].some(r=>r.site_id===s.id)).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)||a.id.localeCompare(b.id))[0];
  const seed=readFileSync(new URL('../supabase/migrations/202612060004_server_samples.sql',import.meta.url),'utf8');
  for(const [,id,,raw,x,z] of seed.matchAll(/\('([a-f0-9-]+)'::uuid,'(sample-[a-z]+)',\$story\$([\s\S]*?)\$story\$::jsonb,(-?\d+),(-?\d+)\)/g)){
    const document=JSON.parse(raw),site=allocate(Number(x),Number(z));
    publications.set(id,{island_id:id,site_id:site.id,region_id:site.regionId,world_x:site.x,world_z:site.z,name:document.name,author:document.author,document,revision:1,is_sample:true,listed:true});
  }
  const summary=row=>Object.fromEntries(Object.entries(row).filter(([key])=>!['document','listed'].includes(key)));
  const state={owner,user,session,token,publications,privateRows,byLocalId,approved,calls:0,failNext:null};
  function filtered(rows,url){
    return rows.filter(row=>[...url.searchParams].every(([key,value])=>{
      if(['select','order','offset','limit'].includes(key))return true;
      if(value.startsWith('eq.'))return String(row[key])===value.slice(3);
      if(value.startsWith('in.('))return value.slice(4,-1).split(',').map(s=>s.replaceAll('"','')).includes(String(row[key]));
      return true;
    }));
  }
  state.handle=async route=>{
    const url=new URL(route.request().url()),req=route.request();
    const json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
    const rowsResponse=rows=>req.headers().accept?.includes('vnd.pgrst.object')?(rows.length?json(rows[0]):json({code:'PGRST116',message:'Not found'},406)):json(rows);
    if(url.pathname.endsWith('/signup'))return json(user);
    if(url.pathname.endsWith('/token'))return json(session);
    if(url.pathname.endsWith('/user'))return json(user);
    if(url.pathname.endsWith('/logout'))return route.fulfill({status:204});
    if(url.pathname.endsWith('/arrival_island')){
      const previous=req.postDataJSON()?.p_previous_id;const available=[...publications.values()].filter(r=>r.listed);
      const row=available.find(r=>r.island_id!==previous)??available[0];return json(row?[summary(row)]:[]);
    }
    if(url.pathname.endsWith('/sea_counts'))return json({publishedIslands:[...publications.values()].filter(r=>r.listed).length});
    if(url.pathname.endsWith('/save_island')){
      state.calls++;const body=req.postDataJSON();
      if(!state.approved)return json({code:'42501',message:'BETA_INVITE_REQUIRED'},403);
      if(state.failNext){const message=state.failNext;state.failNext=null;return json({code:'40001',message},409);}
      const previous=byLocalId.get(body.p_local_id),old=previous?privateRows.get(previous):null;
      const same=old&&JSON.stringify(old.document)===JSON.stringify(body.p_document);
      if(old&&!same&&body.p_expected_revision!==old.revision)return json({code:'40001',message:'REVISION_CONFLICT'},409);
      const id=old?.id??`ba000000-0000-4000-8000-${String(privateRows.size+2).padStart(12,'0')}`;
      const site=old?siteAt(...old.site_id.split(':').slice(1).map(Number)):allocate(45,45);
      const revision=old?(same?old.revision:old.revision+1):1,document=structuredClone(body.p_document);
      const row={id,owner_id:owner,local_id:body.p_local_id,document,revision,site_id:site.id,is_sample:false,updated_at:new Date().toISOString()};
      privateRows.set(id,row);byLocalId.set(body.p_local_id,id);
      publications.set(id,{island_id:id,site_id:site.id,region_id:site.regionId,world_x:site.x,world_z:site.z,name:document.name,author:document.author,document,revision,is_sample:false,listed:true});
      return json({id,revision,siteId:site.id,publishedRevision:revision,isPublic:true});
    }
    if(url.pathname.endsWith('/unpublish_island')){const row=publications.get(req.postDataJSON().p_island_id);if(row)row.listed=false;return json(null);}
    if(url.pathname.endsWith('/ocean_islands'))return rowsResponse(filtered([...publications.values()].filter(r=>r.listed).map(summary),url));
    if(url.pathname.endsWith('/island_publications'))return rowsResponse(filtered([...publications.values()].filter(r=>r.listed),url));
    if(url.pathname.endsWith('/islands'))return rowsResponse(filtered([...privateRows.values()],url));
    return json({message:'Unexpected mocked request'},400);
  };
  state.summaries=()=>[...publications.values()].filter(r=>r.listed).map(summary);
  state.signIn=async context=>{
    const env=readFileSync(new URL('../.env.local',import.meta.url),'utf8');
    const url=/^VITE_SUPABASE_URL=(.+)$/m.exec(env)?.[1].trim();if(!url)throw new Error('Configure .env.local to run online browser checks.');
    const key=`sb-${new URL(url).hostname.split('.')[0]}-auth-token`;
    await context.addInitScript(({key,session})=>localStorage.setItem(key,JSON.stringify(session)),{key,session});
  };
  return state;
}
