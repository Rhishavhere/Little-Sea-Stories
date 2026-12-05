# Main game: architecture and beta plan

Implementation update: the game's official name is **Little Sea Stories**. The local scene/draft/ocean loop is implemented; see `LOCAL_SEA_MILESTONE.md`. By explicit user instruction, this test build places completed local creations in nearby automatic slots without accounts, solely to exercise exploration on one device. The future online publication/account rules below remain planned; local placement is not a public upload.

## Status and authority

The user has accepted the terrain/editor prototype as beautiful and functional and requested planning for the full game, including prerequisites, multiple islands, persistence, beta capacity/counts, and manual asset creation. Preserve the accepted look and controls. This plan does not authorize purchasing services, creating cloud resources, or publishing.

Existing product decisions remain in `DECISIONS.md`. The user selected a very small invited beta, free tiers on Vercel and Supabase, and no account requirement until finishing/publishing. Before that point, all authored island content is local and resumable. The current procedural models remain; custom assets and their pipeline are explicitly deferred. Other technical choices below are planning selections under the user's request to decide the foundations.

Latest world change: no player-selected claims or reservations. The server randomly assigns permanent addresses to published creations. Empty procedural islands are scenery, not clickable build sites. Only eligible published player islands show hover title/author and open on click. Spawns can be in dense or sparse regions; see `DISCOVERY_AND_COORDINATES.md` for active-world allocation recommendations.

## Foundation choices

| Concern | Main-game baseline | Reason |
| --- | --- | --- |
| Language | TypeScript, strict checking | Shared typed contracts across editor, world generation, and services. |
| UI/build | Retain React and Vite | Accepted prototype, browser-first delivery, straightforward static build. |
| Rendering | Retain direct Three.js with WebGLRenderer | Existing terrain and camera are proven; keep one graphics foundation for ocean and island scenes. |
| Styling | Regular CSS with shared design tokens; CSS Modules for new feature components | Preserve current art/UI. No Tailwind migration; organize rather than replace styling. |
| Navigation | React Router | Direct island/region URLs, back navigation, reload-safe entry. |
| UI/session state | Zustand when splitting the application | Active mode, selected tools, overlays, voyage state. Do not publish frame-by-frame movement through React. |
| Remote state | TanStack Query | Cache region/island metadata, handle request cancellation and mutations. Explicit stale/cache policies. |
| Local drafts | IndexedDB behind a repository abstraction | More appropriate than synchronous localStorage for multiple larger drafts. Migrate the prototype save and retain JSON export/import. |
| Backend | Supabase: PostgreSQL, Auth, narrowly scoped database functions/Edge Functions | Managed persistence and identity with transactional claims and database-enforced access. |
| Validation | Shared versioned schemas, with server-side enforcement | Browser validation helps UX; backend validation is authoritative. Pick Zod for application request/document parsing when implementing the shared contracts. |
| Media storage | Supabase Storage for generated thumbnails; versioned static assets with frontend | Terrain begins as database snapshots. No arbitrary user media uploads in the first beta. |
| Hosting | Vercel free tier, selected by user | Serves the Vite frontend; no paid upgrades authorized. Review Hobby eligibility before any commercial launch. |
| Assets | Keep current procedural models | User explicitly deferred custom asset production, GLB loading, catalogue, and preview tooling. |
| Audio | Native Web Audio initially | Preserve separate ambience/music controls; add a library only for an actual unmet need. |
| Verification | Existing Node domain tests + Playwright behavior checks + CI build | Add database permission/transaction tests and controlled load testing as backend arrives. |

Keep the current pinned working versions until an upgrade is justified. New libraries should be added at their milestone, not installed merely because they appear here. No Next.js conversion, custom real-time server, physics engine, Redis, or second rendering engine is needed for the proposed beta.

## Product slice for beta

Selected first beta: very small invited testing, free exploration and local building, account creation/sign-in at Done/Publish, server-backed owned/published islands, a main note and five story points, owner-controlled island guestbook, stable regional addresses, and core statistics/reporting. A one-server-island-per-account beta limit remains a scope recommendation. A shared persistent world is sufficient; other visitors' live boats need not be synchronized.

Keep public/private-draft separation from the first schema. Multi-island account entitlements, invitation-only visits, fully featured private islands, payments, expanded story allowances, and complex live multiplayer are later features unless the user enlarges beta scope. The data model must support multiple islands per owner even if beta limits each owner to one.

This narrowing is a recommendation for scope, not deletion of the broader vision. Do not show privacy or paid-product controls that do not actually work.

## World and scene architecture

One renderer/canvas with controlled ocean and island scene lifecycles. Retain the accepted island scene as the foundation. Scene transitions preserve voyage location, zoom, and region context; leaving a visit returns to the same ocean location.

The ocean has fixed procedural sites generated from a world seed and a pinned geography version. A noise field determines dense neighborhoods and sparse travel waters. Use stable candidate identifiers and cross-chunk spacing checks; generation must not depend on chunk load order. Empty sites are scenery generated on demand, not pre-inserted as infinite database rows or offered as claimable destinations. The server assigns eligible sites to published creations.

Technical streaming chunks and player-facing regions are different concepts. A region needs a stable ID, arrival location, boundary/membership rule, and display name. Do not recompute region identity from current occupancy or a newly tuned noise threshold. Ship and test a deterministic region scheme before creators receive permanent addresses.

Only nearby chunks and lightweight published-island summaries are rendered. Ocean markers may use instancing and simplified geometry. Full terrain, objects, and notes load only when entering a visitable published island. Desktop hover shows its title and author; touch needs an equivalent information/visit action. Empty procedural islands are noninteractive scenery. Create Island is a separate action opening the name/template/local editor, without a geographic choice. Return navigation restores the previous map state.

Region APIs return a bounded set of eligible published summaries and a summary revision, not every user's full island. The client combines these with deterministic scenery. The server validates world/version/site during automatic address allocation. If summaries cannot load, show a loading/error state; do not advertise unknown scenery as a creator's real island.

Friend links identify the stable island and region. Navigation arrives in the region and guides a local voyage to the destination. The direct island ID is the canonical identity; region/name changes need redirects or an enduring alias. Owner-private data must never leak through marker summaries, previews, or social metadata.

Latest accepted ocean controls replace the earlier chart-pan recommendation: hold WASD/arrows or hold a direction on screen (including touch) to sail, with the camera following the boat. The small static hull faces travel direction; soft water ripples/trail provide motion cues. Local automatic detours around island bounding boxes prevent land crossings. Quick taps still visit islands and pinch/wheel zoom remains. Search offers compass guidance or neighborhood jumps. Tune speed/spacing using OCEAN_TUNING.md; longer crossing durations still need user feel testing.

## Code boundaries

This is a target separation of responsibilities, not a requirement to create every folder now. Asset/source directories below are future placeholders; the user explicitly deferred their implementation.

```text
src/
  app/                 routing, application shell, error boundaries
  features/
    ocean/             chunk stream, region arrivals, navigation UI
    island/            visiting, stories, guestbook
    editor/            tools, commands, draft/publish UI
    account/           Done/Publish sign-up/sign-in, handoff, recovery
    moderation/        owner controls and authorized moderation UI
  engine/              renderer lifecycle, scene transitions, camera/input
  domain/              island documents, commands, codecs, deterministic geography
  assets/              catalogue/manifest and asset loading
  services/            repository interfaces and Supabase/local adapters
  styles/              design tokens and shared primitives
supabase/
  migrations/          schema, indexes, functions, row-level policies
  functions/           privileged/rate-limited HTTP operations where needed
tests/                 domain, backend integration, browser workflows
art/                   editable source assets and export guidance
public/assets/         runtime exports with stable versioned paths
```

Refactor incrementally without a visual rewrite. Brush code should not know how Supabase works; scene/model code should not contain account logic. Remote cache objects must not be mutated by the terrain editor. Editors work on their own document copies.

## Persistence model

Use relational metadata with versioned island snapshots. Do not create a database write for every vertex or brush sample.

| Record | Responsibility |
| --- | --- |
| `profiles` | Non-sensitive display name and account preferences; separate from authentication records. |
| `worlds` / `regions` | Pinned geography version/seed, stable region identity and arrivals. |
| `islands` | Stable island ID, owner ID, unique automatically allocated site/address, region, visibility, moderation status, published/draft revision references. |
| `island_drafts` | Owner-only latest editable snapshot and revision. |
| `island_publications` | Public published snapshot/revision and public metadata. Retention is bounded. |
| `guestbook_entries` | Paginated text replies, author identity, owner visibility controls, moderation state. |
| `reports` / moderation audit | Reports and authorized hide/restore decisions. |
| `daily_metrics` | Aggregated counts; raw events retained only as necessary. |

Use a unique constraint on `(world_id, slot_id)` and a transaction for automatic address allocation, recommended at first publication. The server chooses a random eligible unassigned site within the current active allocation footprint; it validates geography and quotas. Concurrent allocation collisions retry internally. Repeated requests carry an idempotency key so a retry does not create another island/address. Opening scenery or starting a local draft creates no server claim. Once assigned, the address remains stable across sessions and edits. The earlier provisional local-slot selection and nearby-conflict dialog are superseded.

The owner ID comes from the authenticated session. IDs supplied by the browser never authorize ownership. RLS restricts owner drafts and management operations; public reads expose only eligible publications. Privileged keys remain on the server. The small schema should be tested as at least two distinct creators plus an unauthenticated visitor.

Publishing validates the complete document, materializes a new public revision and lightweight summary atomically, then invalidates relevant caches. Draft autosaves never immediately replace the public island. A visitor loads one coherent published revision, not a mixture of terrain from one save and story text from another.

Use expected/base revision checks for saves. If two tabs or devices edit the same island, reject a stale write and offer a recovery choice instead of silently overwriting. Keep local drafts during failed requests and mark local versus server-saved status clearly. A reconnect retries idempotent saves, not an unbounded queue of individual brush samples.

Initial online document cap proposal: 512 KiB, existing 97 × 97 terrain, five points, and the current 180-decoration upper bound, subject also to asset rendering-cost budgets. The online cap and the offline import-file cap are separate. Text limits remain provisional. Preserve imported prototype creations with explicit versioned migration.

For the small beta, snapshots can start as bounded JSONB documents. Add a terrain codec only when needed and measure it before committing to a format. Retain schema/version/dimensions in the document; switching resolution or coordinate meanings requires migration. Do not accumulate every autosave as an everlasting version.

## Identity, recovery, and access

User-selected flow: **explore → Create Island → choose template/build/autosave locally → Done/Publish → create account or sign in → validate/upload → automatically assign an address when publishing → confirm success**. Do not create anonymous Supabase accounts or upload authored content merely to start editing. Players do not select or claim world sites.

Use IndexedDB for resumable local documents containing island content and a stable local draft ID; no chosen world address is required. Preserve ocean navigation context separately. Existing browser-local saves must migrate without deletion. Local draft recovery is limited to that browser/origin unless the user exports a backup. Account creation is needed for server ownership and cross-device recovery.

Before leaving the editor for authentication, flush the local draft and store the intended return action. Canceling sign-up or returning from email verification must resume the draft without losing work. If the email is already registered, offer sign-in and retain the same draft.

The authenticated server validates the document, establishes owner identity, and acknowledges the stored revision. Publication automatically allocates a permanent address if none exists. Keep the local copy until success, then mark it synchronized rather than immediately deleting the only local backup. Authentication success alone is not upload success. Use the local draft ID as an idempotency input so retries do not create duplicate islands.

Publication stays a separate explicit state: choosing Publish should complete the handoff and publish when validation succeeds. Recommended Done behavior is to save to the account as an unpublished draft rather than making it public unexpectedly; exact button copy is still to finalize. Account creation/sign-in without an explicit Done/Publish action does not imply permission to bulk-upload every local draft.

Provide a clear recovery prompt at a meaningful moment without blocking exploration. A JSON design export is not an ownership-transfer credential. Multiple-island quotas and future paid entitlements must be enforced server-side, not inferred from local browser storage.

Account creation, authenticated handoff, publishing, and commenting need server rate limits and bot protection. Invited-beta access must be enforced server-side for cloud writes, not just by hiding a button. Local building does not grant invite authorization. Use no arbitrary HTML, scripts, external embeds, or image uploads in user content for the first beta.

## Beta size, counts, and costs

User selected very basic invited testing. Start with a handful of testers, then expand in waves. The earlier 100–300 testers / 25–50 simultaneous visitors figures are later planning/load-test scenarios, not a required first-wave size, an accepted numeric commitment, or a guarantee provided by a framework/hosting plan. No paid upgrades are authorized.

Measure visitors, creators, islands, and concurrency separately. Suggested basic public counter is the number of public published islands; developer metrics also show creator identities, daily active sessions, publish/save failures, and load latency. These do not establish a verified human count. An optional “sailing now” counter needs expiring session heartbeats and must be labeled approximate, not inferred from total auth accounts. It is not necessary to synchronize boats.

Local measurement on the current templates: around 215–216 KB raw JSON and 87–88 KB gzip per island, with 9,409 terrain samples and 21–26 objects. These are prototype examples, not worst-case bounds or measured PostgreSQL storage. Two full snapshots for 300 such islands total roughly 130 MB raw document data, before auth, indexes, comments, backups, extra assets, and retained revisions. At 1,000 islands that baseline is roughly 430 MB, so free database space cannot be assumed to support unlimited growth.

Illustrative traffic: 50 concurrent visitors entering one island every two minutes means about 25 island loads per minute, not 50 per frame. Use this only to design a realistic test mix; comments, saves, regions, and assets add traffic. Browser asset caching, region summaries, and bounded retries matter more than marketing claims about supporting millions of users.

For an invited beta, free tiers can be evaluated with explicit caps and an off-site backup process. A published persistent world needs a budget and restore procedure. Provider quotas/pricing can change; verify them before provisioning. Supabase's documentation distinguishes paid daily database backups from free-plan export recommendations, and database backups do not include Storage object bodies. Media backups must be handled separately.

## Minimum release gates

- Automatic address assignments cannot collide or change on retry; quotas hold during concurrent requests. Empty scenery never opens an editor or exposes a claim interaction.
- One creator cannot read another's draft or edit another's island; unpublished/restricted content is absent from public summaries and metadata.
- Create Island → build → reload/resume → Done/Publish → account creation/sign-in → upload/address acknowledgement → second-browser visit → guestbook reply → owner review works through real services.
- Cancelled/failed sign-up or upload never loses the local draft. Email-verification return restores the action. Duplicate handoff requests are idempotent, and allocator collisions retry without affecting the authored creation.
- Account ownership survives sign-in on another browser; a local JSON file alone cannot claim another account's island.
- Local drafts survive network failure; stale saves cannot overwrite newer work silently.
- Back/forward, region links, direct links, arrival, and returning from an island preserve navigation state.
- Report/hide/delete flows exist for owner and moderator; privileged access is auditable. Do not open public text submission before this is usable.
- Backups restore both essential database data and referenced media in a rehearsal.
- Test a declared midrange phone/browser and desktop at target island complexity, including orbit, brush strokes, navigation, and memory after repeated island switches. The user handles visual review; functional profiling can be automated.
- Run a controlled load test against an authorized staging environment at agreed concurrency, check database/API latency, errors, resource usage, and spend. Never load-test production as an unannounced substitute.
- HTTPS production URL, environment-separated credentials, migration history, CI build/tests, error monitoring without note contents/tokens in logs, content/data policies, and a named person handling beta reports.

## Build order and exit criteria

1. **Preserve and structure.** Keep a working prototype checkpoint; split renderer, editor commands, UI, repositories, and style tokens. Add resumable IndexedDB drafts and migrate the prototype save. Keep current procedural assets; no asset-pipeline work. Exit: existing saves/controls still work and multiple local drafts can be resumed without an account.
2. **Build the local ocean.** Deterministic procedural scenery, chunk loading, stable regions/addresses, dense/sparse arrival choices, interactive published summaries with hover/tap identity, separate Create Island entry, and island/ocean transitions. Use explicitly labeled local sample islands. Exit: two neighborhoods and a sparse crossing work, scenery stays noninteractive, positions survive reload, and a visit returns to the same map state.
3. **Connect one online loop.** Schema/migrations, account creation/sign-in at Done/Publish, idempotent upload and automatic permanent address allocation, publication, direct regional link, second-browser read. Exit: two independent testers can create/visit without sharing storage or violating ownership; interrupted handoff and concurrent allocations preserve work.
4. **Complete beta interaction.** Account recovery, guestbook, reports/owner controls, counters, share metadata. Keep existing models. Exit: the intended player loop and moderation workflow are complete.
5. **Harden and invite.** Device profiling, bounded caching/retention, backup restore, staging load test, quotas and error monitoring. Invite a small wave before expanding toward the agreed beta capacity.

Do not rebuild the accepted prototype in another framework. The next implementation tasks are structural foundations and resumable local drafts, followed by the two-neighborhood ocean slice. Custom models, GLB tooling, catalogue, and asset preview gallery are deferred until the user asks for them.

## Remaining design details

Admission/budget/account timing are answered: very small invited beta, free Vercel/Supabase, and local-only building before account-based handoff. Address assignment is automatic, with no player-selected location. Before their milestones, resolve ocean travel controls/timing, region dimensions/arrivals, random-spawn/allocation footprint and density weighting, touch equivalents to hover, subtle visitable-marker cues, exact text/render budgets, guestbook scope, Done versus Publish wording, and final beta visibility/multi-island features. None requires asset-pipeline work now.

## Checked primary references

Provider/library documentation checked during planning; recheck commercial terms and quotas before deployment.

- [Supabase anonymous identity and linking](https://supabase.com/docs/guides/auth/auth-anonymous)
- [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase backups and Storage distinction](https://supabase.com/docs/guides/platform/backups)
- [Vercel Hobby plan eligibility and limits](https://vercel.com/docs/plans/hobby)
- [TanStack Query defaults](https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults)
- [Zustand introduction](https://zustand.docs.pmnd.rs/learn/getting-started/introduction)
- [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html)
