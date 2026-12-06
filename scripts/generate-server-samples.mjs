// Authoring tool only. Production/browser code does not import or recreate these stories.
import {writeFileSync} from 'node:fs';
import {createIsland} from '../src/game/island.ts';
const samples=[
  ['5ea00000-0000-4000-8000-000000000001','sample-lantern','haven','The light we leave','The lighthouse keeper','The light stays on, even when nobody is expected.\n\nThere is a kind of hope in that.\n\nIf you found this shore today, consider this a small welcome.',45,45],
  ['5ea00000-0000-4000-8000-000000000002','sample-garden','crescent','A garden for no reason','A patient gardener','Nothing here needs to be useful.\n\nThe flowers can simply be flowers. The bench can simply wait.\n\nYou can simply be here.',45,45],
  ['5ea00000-0000-4000-8000-000000000003','sample-tide','wildflower','Letters to the tide','A traveler from the next shore','Somewhere beyond the familiar water, there is always another little story.\n\nI left this one here so the crossing would have somewhere to end.',345,-75],
];
const rows=samples.map(([id,localId,template,name,author,note,x,z])=>{
  const doc=createIsland(template,name);doc.author=author;doc.note=note;
  if(localId==='sample-garden')doc.objects=doc.objects.filter(o=>o.kind!=='lighthouse');
  if(localId==='sample-tide')doc.objects=doc.objects.filter(o=>o.kind!=='cottage');
  doc.objects.forEach((o,i)=>o.id=`decoration-${i}`);
  doc.points=[{id:'first-story',x:-3,z:1,title:'A small thing to remember',text:'You do not have to go very far to find something worth keeping.'}];
  return `('${id}'::uuid,'${localId}',$story$${JSON.stringify(doc)}$story$::jsonb,${x},${z})`;
});
const sql=`-- GENERATED: npm run db:samples. Run AFTER migration 003, as postgres.
-- Three clearly labeled public sample stories. No fake Auth accounts or user ownership.
-- Idempotent: existing samples, moderation state and addresses are left untouched.
begin;
do $seed$
declare sample record; chosen lss_private.sites; existing public.islands;
begin
  perform pg_advisory_xact_lock(20261206,1);
  for sample in select * from (values
${rows.join(',\n')}
  ) as data(id,local_id,document,origin_x,origin_z) loop
    select * into existing from public.islands where id = sample.id;
    if existing.id is not null then
      if not existing.is_sample or existing.owner_id is not null then raise exception 'SAMPLE_ID_CONFLICT'; end if;
      continue;
    end if;
    perform lss_private.validate_document(sample.document);
    select s.* into chosen from lss_private.sites s
      where not exists(select 1 from public.islands i where i.site_id = s.site_id)
      order by power(s.world_x-sample.origin_x,2)+power(s.world_z-sample.origin_z,2),s.site_id limit 1;
    if chosen.site_id is null then raise exception 'NO_SAMPLE_SITE_AVAILABLE'; end if;
    insert into public.islands(id,owner_id,local_id,document,site_id,is_sample)
      values(sample.id,null,sample.local_id,sample.document,chosen.site_id,true);
    insert into public.island_publications(island_id,site_id,region_id,world_x,world_z,name,author,document,revision,is_sample)
      values(sample.id,chosen.site_id,chosen.region_id,chosen.world_x,chosen.world_z,
        sample.document->>'name',sample.document->>'author',sample.document,1,true);
  end loop;
end $seed$;
commit;
`;
writeFileSync(new URL('../supabase/migrations/202612060004_server_samples.sql',import.meta.url),sql);
console.log('Generated three server samples. Apply 003 then 004 in SQL Editor.');
