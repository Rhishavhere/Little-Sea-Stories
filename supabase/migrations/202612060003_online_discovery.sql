-- Run after 001/002. Adds server-managed samples and discovery; does not remove local drafts.
begin;
alter table public.islands add column is_sample boolean not null default false;
alter table public.islands alter column owner_id drop not null;
-- Only administrator-seeded sample records may have no account owner.
alter table public.islands add constraint islands_require_real_owner check (owner_id is not null or is_sample);
alter table public.island_publications add column is_sample boolean not null default false;
create or replace view public.ocean_islands with (security_invoker = true) as
select island_id, site_id, region_id, world_x, world_z, name, author, revision, published_at, is_sample
from public.island_publications;

create function public.arrival_island(p_previous_id uuid default null)
returns setof public.ocean_islands language sql volatile security invoker set search_path = '' as $$
  select * from public.ocean_islands
  order by case when island_id = p_previous_id then 1 else 0 end, random() limit 1;
$$;
revoke all on function public.arrival_island(uuid) from public, anon, authenticated;
grant execute on function public.arrival_island(uuid) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
