# First online database: Little Sea Stories

## Status and scope

User chose the browser SQL Editor route, without MCP. Project: `mytviukyrrrarjtsniic`. The user reported the 001/002 smoke tests passed. New discovery/sample migrations 003/004 are prepared but have not been confirmed applied. Existing `.env.local` contains client settings; no administrative secrets are needed in chat. See [ONLINE_PLAYTEST.md](ONLINE_PLAYTEST.md) for the current setup steps.

This milestone provides Auth-backed ownership, private cloud saves, explicit public snapshots, summaries, permanent automatic addresses, invited-beta write admission, moderation hiding, and counts. Frontend integration now uses the official Supabase SDK, email/password account access at Publish, a server-backed ocean/search/arrival flow, public links, an account library, and unpublishing. Guestbooks, reporting UI, private/invite-only islands, payments, uploads, and real-time boats remain future milestones.

## Run these files in order

Open your project in the Supabase website, select **SQL Editor**, create a new query, and paste each entire file. Use the `postgres` role. Run one file at a time and check success before continuing.

1. [202612060001_online_islands.sql](../supabase/migrations/202612060001_online_islands.sql): tables, validation, policies and functions. This is a once-only transactional migration. If any statement fails, roll back and fix the error; do not drop existing tables or selectively rerun its middle. A second run should fail instead of silently replacing data.
2. [202612060002_beta_sites.sql](../supabase/migrations/202612060002_beta_sites.sql): 524 trusted eligible sites from the existing world-v1 generator. This file is safe to rerun; it never overwrites coordinates.
3. [online_islands.sql](../supabase/tests/online_islands.sql): transactional smoke tests. Expected last result: `PASS: online island smoke tests; fixtures rolled back`. Creates three temporary test Auth users in the transaction and rolls back every fixture. It sends no emails. Use the new development project; a real collision with a fixture UUID intentionally fails. If a test errors, run `ROLLBACK;` and retain the error for diagnosis.

No database migrations have been run by the agent. The user reported the original island smoke tests passed; this is user-provided remote verification, distinct from the agent's local tests. Do not rerun migration 001. Next apply 003, 004 and discovery verification as described in ONLINE_PLAYTEST.md.

The smoke test deliberately creates a session-local temporary scratch table, `lss_test_data`, without RLS, then grants the simulated roles access to that fixture. If SQL Editor warns about this table, choose **Run without RLS** for this test script only. Auto-enabling RLS would block the fixture accesses and invalidate the tests. Every actual game table has RLS enabled by migration 001. All test updates are scoped to fixture rows/users, and the transaction ends in rollback.

Historical fix: first application reported a PL/pgSQL syntax error at the sample-range `CASE` comparison in migration 001. Both `CASE` expressions were parenthesized, and test UPDATEs were restricted to fixture users. The user subsequently reported a successful smoke-test run.

## What is stored

| Record | Read access | Writes |
| --- | --- | --- |
| `islands` | Signed-in owner only | Validated save RPC only |
| `island_publications` | Everyone, only when listed and not moderator-hidden | Explicit publishing RPC; trusted moderator operations |
| `ocean_islands` | Same visibility as publications; metadata only | Read-only view |
| `lss_private.beta_members` | Project administrator only | Administrator SQL |
| `lss_private.sites` | Project administrator only | Generated catalogue migration |

Auth email, UUID and local draft IDs never appear in public summaries. `author` is a creator-chosen display signature, not a verified unique username. Initial implementation uses the existing document's signature rather than inventing profiles or a username claim system. The publication table holds one bounded current snapshot, not an unlimited history. Editing cloud work does not silently change that snapshot.

## Client contract for the next implementation

Build/resume stays entirely local. Sign-in by itself does not upload all drafts. After an explicit Done/Publish action and confirmed Auth session:

```ts
supabase.rpc('save_island', {
  p_local_id: localEntry.id,
  p_document: islandDocument,
  p_expected_revision: lastAcknowledgedRevision ?? 0,
  p_publish: true, // false = private account save, no new address
});
```

Response: `{ id, revision, siteId, publishedRevision, isPublic }`. Persist the server ID/revision mapping in IndexedDB only after success; retain the local document/export even then. An identical payload retried with the same account/local ID returns its existing acknowledgement, including when the original response was lost. Authentication alone is not success. Local sample IDs/addresses are never authority and cannot claim their old local locations online.

Changing existing work requires its latest revision; a stale client receives `REVISION_CONFLICT`. Refetch/reconcile rather than blindly retrying a new overwrite. Requests that change content are spaced at least two seconds apart; use explicit save/debounce, not a request per brush stroke. Identical idempotent retries do not create another copy or advance the revision.

Use `unpublish_island({ p_island_id: serverId })` to stop public reads while retaining ownership/address and cloud work. It does not delete or free the address. New saves are limited to approved accounts; the owner can unpublish even after their beta membership is disabled.

Public queries:

```ts
// Fetch only neighboring metadata; never fetch all documents on each ocean frame.
supabase.from('ocean_islands').select('*').eq('region_id', regionId).limit(100);
// Visit/search using ID, or query summary by site_id first.
supabase.from('island_publications').select('document,revision').eq('island_id', id).single();
supabase.rpc('sea_counts'); // { publishedIslands }, not a human/player count
// Private account library:
supabase.from('islands').select('id,local_id,revision,site_id,updated_at');
```

The current integration adds bounded pagination, neighborhood metadata reads, server-selected arrivals and explicit empty/offline handling. There are no fabricated remote islands. Migration 004 seeds the three administrator-managed sample stories, and the browser no longer creates sample islands. Local sample/placement backups remain stored but never become shared destinations automatically.

## Geography and allocation

The database does not need infinite rows. `scripts/generate-beta-sites.mjs` imports the existing geography and emits only real, nonreserved candidates in cells -18 through 18 on each axis (524 sites). Reserved scenery is excluded by exactly the same pinned predicate as the game. Rendering/scenery thinning settings do not change this catalogue.

Run `node --experimental-strip-types scripts/generate-beta-sites.mjs` to reproduce the checked-in catalogue. Changing the pinned geography requires a world-version decision. To expand the catalogue later, emit a new additive migration; do not rewrite applied migration history or update existing site coordinates.

For this small beta, first publication randomly selects among the seven closest currently available catalogue sites to `(45,45)`. This deliberately keeps online test islands nearby, as requested, and expands outward as sites fill. It is a beta allocation rule, not a final global density strategy. Publication does not accept a requested site or position from the browser.

Per-account transaction locks protect first-upload idempotency, revision changes and quotas. First-address allocations additionally share a short transaction lock; a database unique constraint prevents two creations from owning one site. The site remains on the island forever, including after unpublishing/moderator hiding. The catalogue is bounded, and exhaustion returns `NEARBY_SEA_FULL`, retaining the local draft. No address is silently moved to another world.

## Content and access rules

Server validation matches version-1 editor structure: exactly 9,409 height and grass samples, height -1..3, grass 0..1, 180 decorations, five story points, position within +/-17.5, permitted object/template enums, unique placement IDs, scale .2..3 and rotation -100..100. One document has a 1 MiB serialized JSON ceiling. Name/author cannot be blank. Current text ceilings are 60/50/12,000 characters for name/author/note and 80/2,400 for point title/text. These preserve existing limits rather than settling the earlier speculative 1,500-word proposal. PostgreSQL counts Unicode characters; the JS validator's UTF-16 check may be stricter for emoji. Unknown fields are rejected; stored JSON is plain content and still must be rendered as text in React.

Only signed-in, non-anonymous, approved Auth users may save/publish. Initial conservative beta quota is one cloud island per admitted account, configurable 1..10 by the project administrator. This is an implementation default, not a permanent product/paywall decision. Approval is by Auth UUID, never editable Auth user metadata or a client-provided owner ID. Anyone may still explore/build locally. An unapproved account can sign in but cloud writes return `BETA_INVITE_REQUIRED` without losing work.

Approve testers and manage hiding using the commented [beta operations reference](../supabase/admin/beta-operations.sql). A tester first signs up; approve their exact Auth user ID through SQL Editor. We have not automated invitations or configured email redirects yet. For the first owner, sign up yourself and approve your own ID. Never paste a service-role key in client env or chat.

Publications hidden by a moderator disappear from direct queries, summaries and public counts. A creator's new Publish request cannot remove the hide. Owner unpublishing is distinct from moderator hiding. Supabase project administrators can inspect all rows through SQL Editor; browser RLS is not meant to restrict a trusted project administrator.

## Errors the UI must handle

`SIGN_IN_REQUIRED`, `BETA_INVITE_REQUIRED`, `INVALID_*`, `UNKNOWN_DOCUMENT_FIELD`, `ISLAND_LIMIT_REACHED`, `SAVE_TOO_FAST`, `REVISION_CONFLICT`, `NEARBY_SEA_FULL`, `ISLAND_UNDER_REVIEW`, `ISLAND_NOT_FOUND`. Display useful recovery text; preserve drafts on every failure. Do not log document bodies, notes, tokens, or credentials.

## Verification and remaining release work

The SQL smoke test exercises anonymous/uninvited/anonymous-Auth denial, malformed document rejection, retry idempotency, per-account quota, optimistic revisions, direct-write denial, cross-account isolation, distinct addresses, private edits, unpublishing and moderator-hide protection. It simulates JWT claims/roles inside the database; a later two-real-account browser test must verify actual Auth/API behavior. True concurrent address/quotas tests need independent connections to the authorized development database, not this sequential script.

No local PostgreSQL/Docker executable is available here. Installing the embedded PostgreSQL test engine was blocked by the environment's network EACCES; no dependency was added. SQL execution and Supabase compatibility remain unverified until the browser tests run. Existing game checks and catalogue regeneration are separate checks, not evidence the database accepted the migrations.

Local verification for this checkpoint: all 35 Node tests pass, including catalogue-to-renderer coordinate parity and exclusion of reserved scenery; TypeScript/production build and `git diff --check` pass. The existing Three.js bundle-size advisory remains. No visual checks or remote writes were performed.

Before invited release: frontend account/verification return handling, safe local handoff, actual two-device tests, concurrent allocation tests, API request limits/bot protection, moderator/report workflow, error monitoring, project Auth URLs/email settings, off-site exports and restore rehearsal. The RPC cooldown/quota limits writes; it is not complete API abuse protection. Guestbooks remain disabled/unimplemented until moderation exists. No paid plan or deployment was requested/performed.

Design follows Supabase guidance on [row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) and [database function privileges/search paths](https://supabase.com/docs/guides/database/functions). Public functions explicitly revoke default execution before granting only necessary roles. Definer functions fix `search_path` and recheck authenticated ownership/admission. The summaries view uses invoker security so it respects publication RLS.
