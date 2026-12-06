-- Run after migrations 003 and 004. Reads only, with transaction-local role changes.
begin;
do $$ begin
  if (select count(*) from public.islands where is_sample and owner_id is null) <> 3 then
    raise exception 'Expected three administrator-seeded samples without fake accounts';
  end if;
  if exists(select 1 from public.islands where owner_id is null and not is_sample) then
    raise exception 'A normal island has no owner';
  end if;
end $$;
set local role anon;
do $$ declare first_id uuid; next_id uuid; public_count bigint; begin
  select count(*) into public_count from public.ocean_islands;
  if public_count < 3 then raise exception 'Seed samples are not publicly discoverable'; end if;
  if (public.sea_counts()->>'publishedIslands')::bigint <> public_count then raise exception 'Public count differs from catalogue'; end if;
  select island_id into first_id from public.arrival_island(null);
  select island_id into next_id from public.arrival_island(first_id);
  if first_id is null or next_id is null or first_id = next_id then raise exception 'Arrival freshness failed'; end if;
  if not exists(select 1 from public.island_publications where island_id = next_id and is_sample) and public_count = 3 then
    raise exception 'Arrival is not backed by a sample publication';
  end if;
end $$;
reset role;
rollback;
select 'PASS: server samples, public catalogue/counts, arrival freshness' as result;
