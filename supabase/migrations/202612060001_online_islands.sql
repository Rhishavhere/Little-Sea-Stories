-- Little Sea Stories / first invited beta. Run this complete file once in SQL Editor.
-- No existing local/browser data is uploaded or deleted by this migration.
begin;

create schema if not exists lss_private;
revoke all on schema lss_private from public, anon, authenticated;

create table lss_private.beta_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  island_limit integer not null default 1 check (island_limit between 1 and 10),
  enabled boolean not null default true
);

-- Trusted generated catalogue, NOT client-submitted coordinates. Expand using the generator.
create table lss_private.sites (
  site_id text primary key,
  cell_x integer not null,
  cell_z integer not null,
  world_x double precision not null,
  world_z double precision not null,
  region_id text not null,
  unique(cell_x, cell_z)
);
revoke all on lss_private.beta_members, lss_private.sites from public, anon, authenticated;

create table public.islands (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  local_id text not null check (length(local_id) between 1 and 100),
  document jsonb not null,
  revision integer not null default 1 check (revision > 0),
  site_id text unique references lss_private.sites(site_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, local_id)
);

create table public.island_publications (
  island_id uuid primary key references public.islands(id) on delete cascade,
  site_id text not null unique references lss_private.sites(site_id),
  region_id text not null,
  world_x double precision not null,
  world_z double precision not null,
  name text not null,
  author text not null,
  document jsonb not null,
  revision integer not null,
  listed boolean not null default true,
  hidden_by_moderator boolean not null default false,
  published_at timestamptz not null default now()
);
create index publications_region on public.island_publications(region_id) where listed and not hidden_by_moderator;

alter table public.islands enable row level security;
alter table public.island_publications enable row level security;
alter table lss_private.beta_members enable row level security;
alter table lss_private.sites enable row level security;
revoke all on public.islands, public.island_publications from public, anon, authenticated;
grant select on public.islands to authenticated;
grant select on public.island_publications to anon, authenticated;
create policy owner_reads_island on public.islands for select to authenticated using (owner_id = (select auth.uid()));
create policy public_reads_publication on public.island_publications for select to anon, authenticated using (listed and not hidden_by_moderator);

-- security_invoker preserves underlying publication RLS. Summaries exclude terrain/story data.
create view public.ocean_islands with (security_invoker = true) as
select island_id, site_id, region_id, world_x, world_z, name, author, revision, published_at
from public.island_publications;
revoke all on public.ocean_islands from public, anon, authenticated;
grant select on public.ocean_islands to anon, authenticated;

-- All author-supplied content is plain text/data, never executable markup.
create function lss_private.validate_document(d jsonb) returns void
language plpgsql set search_path = '' as $$
declare item jsonb; n jsonb; ids text[] := '{}'; k text;
begin
  if d is null or jsonb_typeof(d) <> 'object' or octet_length(d::text) > 1048576 then
    raise exception 'INVALID_DOCUMENT' using errcode = '22023';
  end if;
  for k in select jsonb_object_keys(d) loop
    if k <> all(array['version','name','author','note','template','heights','grass','objects','points']) then
      raise exception 'UNKNOWN_DOCUMENT_FIELD' using errcode = '22023';
    end if;
  end loop;
  if not (d ?& array['version','name','author','note','template','heights','grass','objects','points'])
    or d->'version' <> '1'::jsonb then raise exception 'INVALID_VERSION' using errcode = '22023'; end if;
  foreach k in array array['name','author','note','template'] loop
    if jsonb_typeof(d->k) <> 'string' then raise exception 'INVALID_TEXT' using errcode = '22023'; end if;
  end loop;
  if length(btrim(d->>'name')) not between 1 and 60 or length(btrim(d->>'author')) not between 1 and 50
    or length(d->>'note') > 12000 or d->>'template' not in ('haven','crescent','wildflower') then
    raise exception 'INVALID_TEXT' using errcode = '22023';
  end if;
  foreach k in array array['heights','grass','objects','points'] loop
    if jsonb_typeof(d->k) <> 'array' then raise exception 'INVALID_ARRAY' using errcode = '22023'; end if;
  end loop;
  if jsonb_array_length(d->'heights') <> 9409 or jsonb_array_length(d->'grass') <> 9409
    or jsonb_array_length(d->'objects') > 180 or jsonb_array_length(d->'points') > 5 then
    raise exception 'INVALID_ARRAY_SIZE' using errcode = '22023';
  end if;
  foreach k in array array['heights','grass'] loop
    for n in select value from jsonb_array_elements(d->k) loop
      if jsonb_typeof(n) <> 'number' then raise exception 'INVALID_SAMPLE' using errcode = '22023'; end if;
      if (n::text)::numeric < (case when k = 'grass' then 0 else -1 end)
        or (n::text)::numeric > (case when k = 'grass' then 1 else 3 end) then
        raise exception 'INVALID_SAMPLE' using errcode = '22023';
      end if;
    end loop;
  end loop;
  foreach k in array array['objects','points'] loop
    for item in select value from jsonb_array_elements(d->k) loop
      if jsonb_typeof(item) <> 'object' or jsonb_typeof(item->'id') is distinct from 'string'
        or length(item->>'id') not between 1 and 100 or (item->>'id') = any(ids)
        or jsonb_typeof(item->'x') is distinct from 'number' or jsonb_typeof(item->'z') is distinct from 'number' then
        raise exception 'INVALID_PLACEMENT' using errcode = '22023';
      end if;
      ids := array_append(ids, item->>'id');
      if abs((item->>'x')::numeric) > 17.5 or abs((item->>'z')::numeric) > 17.5 then
        raise exception 'INVALID_PLACEMENT' using errcode = '22023';
      end if;
      if k = 'objects' then
        if not (item ?& array['id','kind','x','z','rotation','scale']) or (select count(*) from jsonb_object_keys(item)) <> 6
          or jsonb_typeof(item->'kind') is distinct from 'string'
          or item->>'kind' not in ('tree','pine','flowers','rock','cottage','bench','lighthouse','dock')
          or jsonb_typeof(item->'rotation') is distinct from 'number' or jsonb_typeof(item->'scale') is distinct from 'number' then
          raise exception 'INVALID_OBJECT' using errcode = '22023';
        end if;
        if abs((item->>'rotation')::numeric) > 100 or (item->>'scale')::numeric not between 0.2 and 3 then
          raise exception 'INVALID_OBJECT' using errcode = '22023';
        end if;
      else
        if not (item ?& array['id','x','z','title','text']) or (select count(*) from jsonb_object_keys(item)) <> 5
          or jsonb_typeof(item->'title') is distinct from 'string' or jsonb_typeof(item->'text') is distinct from 'string'
          or length(item->>'title') > 80 or length(item->>'text') > 2400 then
          raise exception 'INVALID_POINT' using errcode = '22023';
        end if;
      end if;
    end loop;
  end loop;
end $$;
revoke all on function lss_private.validate_document(jsonb) from public, anon, authenticated;

-- A local_id is an idempotency key within the authenticated account, never ownership proof.
create function public.save_island(p_local_id text, p_document jsonb, p_expected_revision integer default 0, p_publish boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); current_row public.islands; chosen lss_private.sites;
  quota integer; existing_count integer; pub public.island_publications;
begin
  if u is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then
    raise exception 'SIGN_IN_REQUIRED' using errcode = '42501';
  end if;
  -- Per-account lock protects quotas, first upload retries, revisions, and concurrent tabs.
  perform pg_advisory_xact_lock(hashtextextended(u::text, 0));
  select island_limit into quota from lss_private.beta_members where user_id = u and enabled;
  if quota is null then raise exception 'BETA_INVITE_REQUIRED' using errcode = '42501'; end if;
  if p_local_id is null or length(p_local_id) not between 1 and 100 or p_expected_revision is null
    or p_expected_revision < 0 or p_publish is null then raise exception 'INVALID_REQUEST' using errcode = '22023'; end if;
  perform lss_private.validate_document(p_document);
  select * into current_row from public.islands where owner_id = u and local_id = p_local_id for update;
  if current_row.id is not null then
    select * into pub from public.island_publications where island_id = current_row.id;
    if p_publish and pub.hidden_by_moderator then raise exception 'ISLAND_UNDER_REVIEW' using errcode = '42501'; end if;
    if current_row.document = p_document and (not p_publish or (pub.listed and pub.document = p_document)) then
      return jsonb_build_object('id', current_row.id, 'revision', current_row.revision, 'siteId', current_row.site_id,
        'publishedRevision', pub.revision, 'isPublic', coalesce(pub.listed and not pub.hidden_by_moderator, false));
    end if;
    if current_row.revision <> p_expected_revision then raise exception 'REVISION_CONFLICT' using errcode = '40001'; end if;
    if current_row.updated_at > clock_timestamp() - interval '2 seconds' then raise exception 'SAVE_TOO_FAST' using errcode = 'P0001'; end if;
  else
    if p_expected_revision <> 0 then raise exception 'REVISION_CONFLICT' using errcode = '40001'; end if;
    select count(*) into existing_count from public.islands where owner_id = u;
    if existing_count >= quota then raise exception 'ISLAND_LIMIT_REACHED' using errcode = 'P0001'; end if;
    if exists(select 1 from public.islands where owner_id = u and updated_at > clock_timestamp() - interval '2 seconds') then
      raise exception 'SAVE_TOO_FAST' using errcode = 'P0001';
    end if;
    insert into public.islands(owner_id, local_id, document) values(u, p_local_id, p_document) returning * into current_row;
  end if;
  if p_publish and current_row.site_id is null then
    -- Small beta: serialize only first-address allocations. Unique constraint is the final guard.
    perform pg_advisory_xact_lock(20261206, 1);
    select pool.* into chosen from (
      select s.* from lss_private.sites s where not exists(select 1 from public.islands i where i.site_id = s.site_id)
      order by power(s.world_x - 45, 2) + power(s.world_z - 45, 2), s.site_id limit 7
    ) pool order by random() limit 1;
    if chosen.site_id is null then raise exception 'NEARBY_SEA_FULL' using errcode = 'P0001'; end if;
    current_row.site_id := chosen.site_id;
  end if;
  -- First upload is revision 1; every later non-identical save/publish increments it.
  update public.islands set document = p_document, site_id = current_row.site_id,
    revision = case when document = p_document and p_expected_revision = 0 then revision else revision + 1 end,
    updated_at = clock_timestamp() where id = current_row.id returning * into current_row;
  if p_publish then
    select * into chosen from lss_private.sites where site_id = current_row.site_id;
    insert into public.island_publications(island_id, site_id, region_id, world_x, world_z, name, author, document, revision)
    values(current_row.id, chosen.site_id, chosen.region_id, chosen.world_x, chosen.world_z,
      p_document->>'name', p_document->>'author', p_document, current_row.revision)
    on conflict (island_id) do update set name = excluded.name, author = excluded.author, document = excluded.document,
      revision = excluded.revision, listed = true, published_at = clock_timestamp();
    -- Deliberately never clears hidden_by_moderator.
  end if;
  select * into pub from public.island_publications where island_id = current_row.id;
  return jsonb_build_object('id', current_row.id, 'revision', current_row.revision, 'siteId', current_row.site_id,
    'publishedRevision', pub.revision, 'isPublic', coalesce(pub.listed and not pub.hidden_by_moderator, false));
end $$;
revoke all on function public.save_island(text,jsonb,integer,boolean) from public, anon, authenticated;
grant execute on function public.save_island(text,jsonb,integer,boolean) to authenticated;

create function public.unpublish_island(p_island_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'SIGN_IN_REQUIRED' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text, 0));
  if not exists(select 1 from public.islands where id = p_island_id and owner_id = u) then
    raise exception 'ISLAND_NOT_FOUND' using errcode = '42501';
  end if;
  update public.island_publications set listed = false where island_id = p_island_id;
  -- Keep the assigned address forever; unpublishing never releases or relocates it.
end $$;
revoke all on function public.unpublish_island(uuid) from public, anon, authenticated;
grant execute on function public.unpublish_island(uuid) to authenticated;

create function public.sea_counts() returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('publishedIslands', count(*)) from public.island_publications;
$$;
revoke all on function public.sea_counts() from public, anon, authenticated;
grant execute on function public.sea_counts() to anon, authenticated;
commit;
