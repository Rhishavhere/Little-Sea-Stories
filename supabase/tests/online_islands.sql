-- Run AFTER BOTH migrations in SQL Editor, as postgres, on this development project.
-- All fixture users/islands are inside a ROLLBACK transaction; no emails are sent.
-- On error, run ROLLBACK; before correcting/rerunning. Never use real user IDs here.
begin;
insert into auth.users(id,email) values
  ('da000000-0000-4000-8000-000000000001','lss-test-a@example.invalid'),
  ('da000000-0000-4000-8000-000000000002','lss-test-b@example.invalid'),
  ('da000000-0000-4000-8000-000000000003','lss-test-c@example.invalid');
insert into lss_private.beta_members(user_id,island_limit) values
  ('da000000-0000-4000-8000-000000000001',1), ('da000000-0000-4000-8000-000000000002',1);
-- Session-local test scratchpad, deliberately shared with the simulated test roles.
-- Not a persistent public API table; do not auto-enable RLS on this fixture.
create temp table lss_test_data(fixture_id integer primary key default 1 check (fixture_id = 1), document jsonb, ack jsonb, other_ack jsonb);
insert into lss_test_data(document) select jsonb_build_object(
  'version',1,'name','SQL test shore','author','Test traveler','note','Temporary test', 'template','haven',
  'heights',(select jsonb_agg(0.5) from generate_series(1,9409)),
  'grass',(select jsonb_agg(0.5) from generate_series(1,9409)), 'objects','[]'::jsonb,'points','[]'::jsonb);
grant select,update on lss_test_data to anon,authenticated;
do $$ begin
  execute format('grant usage on schema %I to anon, authenticated',
    (select nspname from pg_namespace where oid = pg_my_temp_schema()));
end $$;

create function pg_temp.lss_expect_error(statement text, expected_state text) returns void
language plpgsql security invoker set search_path = '' as $$
declare failed boolean := false;
begin
  begin execute statement;
  exception when others then
    if sqlstate <> expected_state then raise exception 'Wrong error: %, expected %: %', sqlstate, expected_state, sqlerrm; end if;
    failed := true;
  end;
  if not failed then raise exception 'Expected failure: %', statement; end if;
end $$;

set local role anon;
select pg_temp.lss_expect_error($q$select public.save_island('draft',document,0,true) from lss_test_data$q$,'42501');
select pg_temp.lss_expect_error('select * from public.islands','42501');
select pg_temp.lss_expect_error('select * from lss_private.beta_members','42501');
reset role;

select set_config('request.jwt.claims','{"sub":"da000000-0000-4000-8000-000000000003","is_anonymous":false}',true);
set local role authenticated;
select pg_temp.lss_expect_error($q$select public.save_island('draft',document,0,true) from lss_test_data$q$,'42501');
reset role;

select set_config('request.jwt.claims','{"sub":"da000000-0000-4000-8000-000000000001","is_anonymous":true}',true);
set local role authenticated;
select pg_temp.lss_expect_error($q$select public.save_island('draft',document,0,true) from lss_test_data$q$,'42501');
reset role;

select set_config('request.jwt.claims','{"sub":"da000000-0000-4000-8000-000000000001","is_anonymous":false}',true);
set local role authenticated;
select pg_temp.lss_expect_error($q$select public.save_island('bad', document || '{"owner_id":"forged"}',0,true) from lss_test_data$q$,'22023');
select pg_temp.lss_expect_error($q$select public.save_island('bad', jsonb_set(document,'{heights,0}','null'),0,true) from lss_test_data$q$,'22023');
select pg_temp.lss_expect_error($q$select public.save_island('bad', jsonb_set(document,'{objects}','[{"id":"x","kind":"script","x":0,"z":0,"rotation":0,"scale":1}]'),0,true) from lss_test_data$q$,'22023');
update lss_test_data set ack = public.save_island('draft',document,0,true) where fixture_id = 1;
do $$ begin
  if (select ack->>'revision' from lss_test_data) <> '1' then raise exception 'Wrong first revision'; end if;
  if (select ack->>'siteId' from lss_test_data) is null then raise exception 'Missing address'; end if;
  if (select ack from lss_test_data) <> (select public.save_island('draft',document,0,true) from lss_test_data) then raise exception 'Retry changed acknowledgment'; end if;
  if (select count(*) from public.islands) <> 1 then raise exception 'Duplicate retry created another island'; end if;
end $$;
select pg_temp.lss_expect_error($q$select public.save_island('second',document,0,true) from lss_test_data$q$,'P0001');
select pg_temp.lss_expect_error($q$select public.save_island('draft',jsonb_set(document,'{note}','"stale"'),0,true) from lss_test_data$q$,'40001');
select pg_temp.lss_expect_error('update public.islands set owner_id = gen_random_uuid() where owner_id = auth.uid()','42501');
select pg_temp.lss_expect_error($q$update public.island_publications set hidden_by_moderator = false where island_id = (select (ack->>'id')::uuid from lss_test_data)$q$,'42501');
reset role;

-- Another invited account cannot read/edit A's private document or unpublish it.
select set_config('request.jwt.claims','{"sub":"da000000-0000-4000-8000-000000000002","is_anonymous":false}',true);
set local role authenticated;
do $$ begin if (select count(*) from public.islands) <> 0 then raise exception 'Private draft leaked'; end if; end $$;
select pg_temp.lss_expect_error($q$select public.unpublish_island((ack->>'id')::uuid) from lss_test_data$q$,'42501');
update lss_test_data set other_ack = public.save_island('draft',document,0,true) where fixture_id = 1;
do $$ begin if (select ack->>'siteId' = other_ack->>'siteId' from lss_test_data) then raise exception 'Address collision'; end if; end $$;
reset role;

-- Local-draft upload is private, publication changes only on explicit publish.
update public.islands set updated_at = now() - interval '10 seconds'
  where owner_id in ('da000000-0000-4000-8000-000000000001'::uuid,
    'da000000-0000-4000-8000-000000000002'::uuid);
select set_config('request.jwt.claims','{"sub":"da000000-0000-4000-8000-000000000001","is_anonymous":false}',true);
set local role authenticated;
update lss_test_data set ack = public.save_island('draft',jsonb_set(document,'{note}','"private work"'),1,false) where fixture_id = 1;
do $$ begin
  if (select document->>'note' from public.island_publications where island_id = (select (ack->>'id')::uuid from lss_test_data)) <> 'Temporary test' then
    raise exception 'Draft silently changed publication';
  end if;
end $$;
select public.unpublish_island((ack->>'id')::uuid) from lss_test_data;
reset role;
set local role anon;
do $$ begin
  if exists(select 1 from public.island_publications where island_id = (select (ack->>'id')::uuid from lss_test_data)) then raise exception 'Unpublished island leaked'; end if;
  if exists(select 1 from public.ocean_islands where island_id = (select (ack->>'id')::uuid from lss_test_data)) then raise exception 'Unpublished summary leaked'; end if;
end $$;
reset role;

-- Account C can save privately after admission, then publish at the same server ID.
insert into lss_private.beta_members(user_id) values ('da000000-0000-4000-8000-000000000003');
select set_config('request.jwt.claims','{"sub":"da000000-0000-4000-8000-000000000003","is_anonymous":false}',true);
set local role authenticated;
do $$ declare saved jsonb; begin
  select public.save_island('private-first',document,0,false) into saved from lss_test_data;
  if saved->>'siteId' is not null or (saved->>'isPublic')::boolean then raise exception 'Private save allocated/published'; end if;
  if exists(select 1 from public.ocean_islands where island_id = (saved->>'id')::uuid) then raise exception 'Private save leaked'; end if;
end $$;
reset role;
update public.islands set updated_at = now() - interval '10 seconds'
  where owner_id = 'da000000-0000-4000-8000-000000000003';
set local role authenticated;
do $$ declare before_id uuid; saved jsonb; begin
  select id into before_id from public.islands where local_id = 'private-first';
  select public.save_island('private-first',document,1,true) into saved from lss_test_data;
  if (saved->>'id')::uuid <> before_id or saved->>'siteId' is null or not (saved->>'isPublic')::boolean then
    raise exception 'Private-to-public handoff changed identity or failed';
  end if;
end $$;
reset role;

-- Moderator hide cannot be cleared by creator publication.
update public.island_publications set hidden_by_moderator = true where island_id = (select (other_ack->>'id')::uuid from lss_test_data);
select set_config('request.jwt.claims','{"sub":"da000000-0000-4000-8000-000000000002","is_anonymous":false}',true);
set local role authenticated;
select pg_temp.lss_expect_error($q$select public.save_island('draft',document,1,true) from lss_test_data$q$,'42501');
reset role;
set local role anon;
do $$ begin
  if exists(select 1 from public.ocean_islands where island_id = (select (other_ack->>'id')::uuid from lss_test_data)) then raise exception 'Moderated summary leaked'; end if;
  if (public.sea_counts()->>'publishedIslands')::bigint <> (select count(*) from public.ocean_islands) then raise exception 'Count bypassed visibility'; end if;
end $$;
reset role;
rollback;
select 'PASS: online island smoke tests; fixtures rolled back' as result;
