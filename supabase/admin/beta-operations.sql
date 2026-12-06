-- REFERENCE snippets for the project owner in Supabase SQL Editor (postgres).
-- Commands are commented so running this entire reference does nothing.
-- Do not expose these operations or a service-role key to the browser.

-- 1. After a tester signs up, approve their exact Auth user ID (Dashboard > Authentication > Users).
-- insert into lss_private.beta_members(user_id, island_limit)
-- values ('REPLACE_WITH_AUTH_USER_UUID'::uuid, 1)
-- on conflict(user_id) do update set enabled = true;

-- 2. Revoke cloud save/publish access; existing public content stays visible.
-- update lss_private.beta_members set enabled = false where user_id = 'REPLACE_WITH_AUTH_USER_UUID'::uuid;

-- 3. Hide a reported island immediately. Owner cannot override this with Publish.
-- update public.island_publications set hidden_by_moderator = true where island_id = 'REPLACE_WITH_ISLAND_UUID'::uuid;

-- 4. Restore visibility after review (only if owner still wants it published).
-- update public.island_publications set hidden_by_moderator = false where island_id = 'REPLACE_WITH_ISLAND_UUID'::uuid;

-- 5. Private beta counts: accounts are accounts, not verified people or concurrent players.
-- select
--   (select count(*) from auth.users) as auth_accounts,
--   (select count(*) from lss_private.beta_members where enabled) as invited_accounts,
--   (select count(distinct owner_id) from public.islands) as creators_with_cloud_saves,
--   (select count(*) from public.island_publications where listed and not hidden_by_moderator) as public_islands,
--   (select count(*) from lss_private.sites where site_id not in
--      (select site_id from public.islands where site_id is not null)) as available_beta_sites;
