# Online playtest setup

## Current checkpoint

The user reported `PASS: online island smoke tests; fixtures rolled back` after applying migrations 001/002. Do not rerun migration 001. The game now uses the official Supabase client for account access, shared discovery/search/arrival, public visits, publishing, account-library download, and unpublishing. This is prepared and browser-tested integration; the new migrations below still require manual application and real-service verification.

Do not clear browser storage. Existing editable drafts, legacy saves, recovery journals, old local snapshots and backups are preserved. A normal refresh loads code changes. Old browser samples and local placements no longer become shared destinations. The local-placement UI has been removed; the production action is **Publish**. There is no automatic bulk upload of old drafts.

## Apply the remaining SQL

In the same Supabase project (`mytviukyrrrarjtsniic`), use SQL Editor as `postgres`, one whole file at a time:

1. [003: online discovery](../supabase/migrations/202612060003_online_discovery.sql). Run once. Adds the server sample marker and public random-arrival RPC.
2. [004: server sample stories](../supabase/migrations/202612060004_server_samples.sql). Adds the three existing sample designs/notes to the database. Safe to rerun: existing sample content, addresses and moderation state are kept. The 647 KB generated file includes the actual terrain/decorations, not links back to browser code.
3. [Discovery verification](../supabase/tests/online_discovery.sql). Read-only transaction-local checks for the three samples, visible counts, and different arrivals. Expected final message: `PASS: server samples, public catalogue/counts, arrival freshness`. Run initially while all three samples are intended to be visible.

Samples are administrator-seeded `is_sample=true` records, without fake Auth users or assigning ownership to a tester. Only sample islands may have a null owner. Normal users cannot write these flags/rows directly. Samples are labeled in the ocean and visit view; account libraries exclude them. Their sites are picked transactionally from eligible nonreserved catalogue sites, skipping existing owners. The migration never relies on browser sample IDs/coordinates.

The sample authoring generator remains in `scripts/generate-server-samples.mjs` as a development tool (`npm run db:samples`). It is not imported by the browser. Runtime stories come from Supabase, while procedural ocean scenery and decorative shapes still come from the pinned world generator. A later content change belongs in a new migration/admin operation, not a silent regeneration on every browser entry.

## Configure sign-up returns

In Supabase Authentication URL configuration, set the correct Site URL and allow the actual application URLs used for testing, for example:

```text
http://127.0.0.1:5173/
http://localhost:5173/
```

Add the exact current LAN origin if using the phone server, and later the actual Vercel URL. The app sends email confirmation back to its current origin/path. A localhost link is accessible only on that machine; generate/use a LAN link for same-Wi-Fi testing or the deployed HTTPS link for outside visitors. A database hosted online does not make a local development web server publicly reachable.

Supabase's default mail service sends only to project-team email addresses and has restrictive rates. Use your own project-team email for the first test. Before inviting other addresses, configure an appropriate SMTP service and test delivery. This work does not provision/pay for SMTP, change Auth policies, disable email verification, or invite organization members. See [Supabase mail setup](https://supabase.com/docs/guides/auth/auth-smtp) and [allowed redirects](https://supabase.com/docs/guides/auth/redirect-urls).

## First real publication

1. Refresh the game. You should arrive near a server sample after discovery connects; samples no longer appear just because IndexedDB was initialized.
2. Create/resume a local draft and choose **Publish**. Create an account with email/password or sign in. Confirmation returns to the pending draft on this browser, when available; reopen Publish afterward. Sign-up/sign-in/confirmation never uploads the island automatically.
3. First cloud write will say the account needs a beta invitation. Copy the displayed **Beta account ID**. In SQL Editor approve that ID:

```sql
insert into lss_private.beta_members(user_id, island_limit)
values ('PASTE_BETA_ACCOUNT_UUID_HERE'::uuid, 1)
on conflict(user_id) do update set enabled = true;
```

4. Retry **Publish island**. Success shows the permanent address and public link, and retains the local editable document. The account and public catalogue refresh.
5. Open the link in a separate/private browser or phone. Public visits do not require sign-in. Search the shared ocean using the UUID/link/address and try Compass and Jump to neighborhood. Server allocation stays near the existing home area for the beta.
6. Sign in on the other device using **My islands → Sign in / create account**. Account copies appear separately from local drafts. **Continue building** downloads a private account snapshot into a local editable draft. Existing unsynced local work is never overwritten automatically.
7. Edit locally: the public snapshot must stay unchanged. Publish explicitly to update it. A revision conflict stops the upload rather than replacing newer cloud work.
8. From **My islands**, choose **Unpublish**, then confirm. Public discovery/direct reads disappear, while the owner retains the work/address. Export a local JSON backup as well.

## Runtime behavior

- Anonymous exploration performs public reads only; no anonymous Auth identities are created.
- Ocean requests metadata for the current region and its eight neighbors, in bounded pages (100/page, beta cap 1,000). Full terrain/story documents load only when visiting. Search/arrival operate on the full public catalogue rather than the browser's loaded neighborhood.
- Metadata/account library refresh every 30 seconds and immediately after publish/unpublish. A small public-story count includes clearly labeled samples; it is not a count of people or simultaneous players.
- Empty/scenery islands remain noninteractive. Actual eligible server publications receive docks/flags. Only explicit search destinations get highlights.
- Region chart geography/names remain deterministic client-side; they are not private content and do not require database records for every square of ocean. Existing rendering, sailing, chart limits and frame style remain intact.
- Network/configuration errors show a retry notice and never fabricate public sample stories. Local drafting remains available. A truly empty server catalogue stays empty until seeded/published.
- Draft autosave is still local. Publishing is one explicit validated snapshot operation. Last acknowledged server revisions are saved separately by account/local ID in IndexedDB. Local documents are never deleted on acknowledgement or failed signup/upload.
- Opening an account copy preserves different existing local edits. Full conflict comparison/merge UX remains a later improvement; export and coordinate recovery before discarding work.

## Verification and release boundaries

Automated browser checks use mocked Supabase responses and no real emails/accounts/writes. They exercise server-sourced samples, arrivals, cross-neighborhood search, editor/sailing/chart behavior, publishing, beta denial/retry, local preservation, public visits, second-device account resume, and confirmation returns. Actual two-account/phone/SMTP/API checks still need the live project after new SQL is applied. The user handles visual review; no screenshots are generated.

Checkpoint results: all 40 Node tests, TypeScript/production build, `check:browser`, `check:publish`, and `check:discovery` passed. The latter additionally verifies global search beyond loaded neighborhoods, owner-confirmed unpublishing/removal from direct reads, a truly empty catalogue with no browser samples, and local drafting while the API is offline. The build still reports large JavaScript chunks, including the original Three.js bundle; this is a profiling/code-splitting follow-up, not a failed build. New SQL 003/004/discovery execution remains unverified until the user runs it.

The game is not declared production-ready by this checkpoint. Pending release work includes real concurrent allocation checks, email/recovery polish, rate limits/bot protection beyond SQL quotas, report/moderation UI, guestbooks, a backup/restore rehearsal, phone profiling, and Vercel deployment/metadata. Payments, uploads, private invitation islands, and real-time shared boats are not part of this integration. No paid resource or deployment has been created.

For Vercel later: use the Vite build (`npm run build`, output `dist`) and configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in its environment. Add the deployed URL to Auth settings. Hash routes work without a separate page server. Do not put a database password/service-role key in Vercel client variables or the repository.
