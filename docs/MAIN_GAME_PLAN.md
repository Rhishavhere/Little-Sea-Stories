# Main game: architecture and beta plan

## Status and authority

The user has accepted the terrain/editor prototype as beautiful and functional and requested planning for the full game, including prerequisites, multiple islands, persistence, beta capacity/counts, and manual asset creation. Preserve the accepted look and controls. This plan does not authorize purchasing services, creating cloud resources, or publishing.

Existing product decisions remain in `DECISIONS.md`. The technical choices below are the agent's planning selections under the user's request to decide the foundations. Beta size, budget, and account-flow preferences were asked asynchronously and remain pending until answered. Proposed defaults are not answers.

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
| Hosting | Cloudflare Pages recommended for the static frontend | Serves the Vite build/CDN assets; provider setup and budget still need user confirmation. |
| Assets | Blender source files → GLB exports → Three.js asset catalogue | Hand-authored models can replace procedural models without changing saved object identities. |
| Audio | Native Web Audio initially | Preserve separate ambience/music controls; add a library only for an actual unmet need. |
| Verification | Existing Node domain tests + Playwright behavior checks + CI build | Add database permission/transaction tests and controlled load testing as backend arrives. |

Keep the current pinned working versions until an upgrade is justified. New libraries should be added at their milestone, not installed merely because they appear here. No Next.js conversion, custom real-time server, physics engine, Redis, or second rendering engine is needed for the proposed beta.

## Product slice for beta

Recommended first beta: public exploration and publishing, one owned island per creator identity, account linking/recovery, a main note and five story points, owner-controlled island guestbook, stable regional addresses, and core statistics/reporting. A shared persistent world is sufficient; other visitors' live boats need not be synchronized.

Keep public/private-draft separation from the first schema. Multi-island account entitlements, invitation-only visits, fully featured private islands, payments, expanded story allowances, and complex live multiplayer are later features unless the user enlarges beta scope. The data model must support multiple islands per owner even if beta limits each owner to one.

This narrowing is a recommendation for scope, not deletion of the broader vision. Do not show privacy or paid-product controls that do not actually work.

## World and scene architecture

One renderer/canvas with controlled ocean and island scene lifecycles. Retain the accepted island scene as the foundation. Scene transitions preserve voyage location, zoom, and region context; leaving a visit returns to the same ocean location.

The ocean has fixed procedural slots generated from a world seed and a pinned geography version. A noise field determines dense neighborhoods and sparse travel waters. Use stable candidate identifiers and cross-chunk spacing checks; generation must not depend on chunk load order. Free sites are generated on demand, not pre-inserted as infinite database rows.

Technical streaming chunks and player-facing regions are different concepts. A region needs a stable ID, arrival location, boundary/membership rule, and display name. Do not recompute region identity from current occupancy or a newly tuned noise threshold. Ship and test a deterministic region scheme before creators receive permanent addresses.

Only nearby chunks and lightweight slot summaries are rendered. Ocean markers may use instancing, simplified geometry, and distance-dependent labels. Full terrain, objects, and notes load only when entering an owned island. Unowned slots open the claim/name/template flow. Return navigation restores the previous map state.

Region APIs return a bounded set of claimed summaries and a summary revision, not every user's full island. The client combines these with deterministic free slots. The server validates the world/version/slot when claiming. An unavailable server must not cause an unknown slot to be advertised as definitely free.

Friend links identify the stable island and region. Navigation arrives in the region and guides a local voyage to the destination. The direct island ID is the canonical identity; region/name changes need redirects or an enduring alias. Owner-private data must never leak through marker summaries, previews, or social metadata.

Ocean control recommendation for beta: drag/pan the chart, choose a destination, and let a small boat make a short local approach, with sparse crossings available for deliberate exploration. Exact manual boat controls and crossing durations still need a focused interaction test; topology and address semantics do not depend on choosing them now.

## Code boundaries

```text
src/
  app/                 routing, application shell, error boundaries
  features/
    ocean/             chunk stream, region arrivals, navigation UI
    island/            visiting, stories, guestbook
    editor/            tools, commands, draft/publish UI
    account/           guest identity, linking, recovery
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
| `islands` | Stable island ID, owner ID, unique slot claim, region, visibility, moderation status, published/draft revision references. |
| `island_drafts` | Owner-only latest editable snapshot and revision. |
| `island_publications` | Public published snapshot/revision and public metadata. Retention is bounded. |
| `guestbook_entries` | Paginated text replies, author identity, owner visibility controls, moderation state. |
| `reports` / moderation audit | Reports and authorized hide/restore decisions. |
| `daily_metrics` | Aggregated counts; raw events retained only as necessary. |

Use a unique constraint on `(world_id, slot_id)` and a transaction for claiming. Repeated requests carry an idempotency key. The server checks quotas and slot validity; a conflict returns a helpful result without discarding the creator's work. Opening a free site does not silently acquire it.

The owner ID comes from the authenticated session. IDs supplied by the browser never authorize ownership. RLS restricts owner drafts and management operations; public reads expose only eligible publications. Privileged keys remain on the server. The small schema should be tested as at least two distinct creators plus an unauthenticated visitor.

Publishing validates the complete document, materializes a new public revision and lightweight summary atomically, then invalidates relevant caches. Draft autosaves never immediately replace the public island. A visitor loads one coherent published revision, not a mixture of terrain from one save and story text from another.

Use expected/base revision checks for saves. If two tabs or devices edit the same island, reject a stale write and offer a recovery choice instead of silently overwriting. Keep local drafts during failed requests and mark local versus server-saved status clearly. A reconnect retries idempotent saves, not an unbounded queue of individual brush samples.

Initial online document cap proposal: 512 KiB, existing 97 × 97 terrain, five points, and the current 180-decoration upper bound, subject also to asset rendering-cost budgets. The online cap and the offline import-file cap are separate. Text limits remain provisional. Preserve imported prototype creations with explicit versioned migration.

For the small beta, snapshots can start as bounded JSONB documents. Add a terrain codec only when needed and measure it before committing to a format. Retain schema/version/dimensions in the document; switching resolution or coordinate meanings requires migration. Do not accumulate every autosave as an everlasting version.

## Identity, recovery, and access

Recommended guest-first flow, pending the user's answer: browsing does not create an auth user; claiming creates an anonymous authenticated identity. Link verified email credentials to recover ownership or use it on another device. Supabase supports anonymous identities and linking, but a guest session alone is lost when its local session is lost. One identity is not proof of one human.

Provide a clear recovery prompt at a meaningful moment without blocking exploration. A JSON design export is not an ownership-transfer credential. Multiple-island quotas and future paid entitlements must be enforced server-side, not inferred from local browser storage.

Anonymous creation needs server rate limits and bot protection. Invitation-only beta access, if selected, must be enforced server-side for claiming/writing, not just by hiding a button. Use no arbitrary HTML, scripts, external embeds, or image uploads in user content for the first beta.

## Beta size, counts, and costs

Pending recommendation: 100–300 invited testers, 25–50 simultaneous active visitors, and 300 authored islands as an initial capacity test. These are test targets, not a guarantee provided by a framework or hosting plan. Expand in waves after measuring.

Measure visitors, creators, islands, and concurrency separately. Suggested basic public counter is the number of public published islands; developer metrics also show creator identities, daily active sessions, publish/save failures, and load latency. These do not establish a verified human count. An optional “sailing now” counter needs expiring session heartbeats and must be labeled approximate, not inferred from total auth accounts. It is not necessary to synchronize boats.

Local measurement on the current templates: around 215–216 KB raw JSON and 87–88 KB gzip per island, with 9,409 terrain samples and 21–26 objects. These are prototype examples, not worst-case bounds or measured PostgreSQL storage. Two full snapshots for 300 such islands total roughly 130 MB raw document data, before auth, indexes, comments, backups, extra assets, and retained revisions. At 1,000 islands that baseline is roughly 430 MB, so free database space cannot be assumed to support unlimited growth.

Illustrative traffic: 50 concurrent visitors entering one island every two minutes means about 25 island loads per minute, not 50 per frame. Use this only to design a realistic test mix; comments, saves, regions, and assets add traffic. Browser asset caching, region summaries, and bounded retries matter more than marketing claims about supporting millions of users.

For an invited beta, free tiers can be evaluated with explicit caps and an off-site backup process. A published persistent world needs a budget and restore procedure. Provider quotas/pricing can change; verify them before provisioning. Supabase's documentation distinguishes paid daily database backups from free-plan export recommendations, and database backups do not include Storage object bodies. Media backups must be handled separately.

## Minimum release gates

- Claims cannot collide; quotas hold during concurrent requests.
- One creator cannot read another's draft or edit another's island; unpublished/restricted content is absent from public summaries and metadata.
- Claim → build → save → publish → second-browser visit → guestbook reply → owner review works through real services.
- Account linking preserves the island owner ID, with an actual recovery test on another browser.
- Local drafts survive network failure; stale saves cannot overwrite newer work silently.
- Back/forward, region links, direct links, arrival, and returning from an island preserve navigation state.
- Report/hide/delete flows exist for owner and moderator; privileged access is auditable. Do not open public text submission before this is usable.
- Backups restore both essential database data and referenced media in a rehearsal.
- Test a declared midrange phone/browser and desktop at target island complexity, including orbit, brush strokes, navigation, and memory after repeated island switches. The user handles visual review; functional profiling can be automated.
- Run a controlled load test against an authorized staging environment at agreed concurrency, check database/API latency, errors, resource usage, and spend. Never load-test production as an unannounced substitute.
- HTTPS production URL, environment-separated credentials, migration history, CI build/tests, error monitoring without note contents/tokens in logs, content/data policies, and a named person handling beta reports.

## Build order and exit criteria

1. **Preserve and structure.** Keep a working prototype checkpoint; split renderer, editor commands, UI, repositories, and style tokens. Add asset manifest/GLB loading and a small asset preview scene so manual art has a stable contract. Exit: the same existing saves and controls still work, plus one custom GLB can replace a prototype asset.
2. **Build the local ocean.** Deterministic slot generation, chunk loading, stable regions/addresses, summaries, owned/free selection, region arrivals, and island/ocean transitions. Use explicitly labeled local sample islands. Exit: two neighborhoods and a sparse crossing work, slot positions survive reload, and a visit returns to the same map state.
3. **Connect one online loop.** Schema/migrations, identity, atomic claim, local drafts and remote saves, publication, direct regional link, second-browser read. Exit: two independent testers can create/visit without sharing storage or violating ownership.
4. **Complete beta interaction.** Recovery/account linking, guestbook, reports/owner controls, counters, share metadata, initial hand-authored catalogue. Exit: the intended player loop and moderation workflow are complete.
5. **Harden and invite.** Device profiling, bounded caching/retention, backup restore, staging load test, quotas and error monitoring. Invite a small wave before expanding toward the agreed beta capacity.

Do not rebuild the accepted prototype in another framework. The first implementation task after planning is structural foundations and the asset pipeline, followed by the two-neighborhood ocean slice.

## Pending user inputs

Beta admission/size, monthly budget ceiling, and guest-first versus email-before-claim were asked asynchronously. Other product details that need a focused design pass before their milestone: ocean boat/pan controls and travel timing, region dimensions/arrival rules, exact text and asset budgets, whether unclaimed sites are all claimable, guestbook scope, and final beta visibility/multi-island features. These do not block organizing the code or building a GLB test pipeline.

## Checked primary references

Provider/library documentation checked during planning; recheck commercial terms and quotas before deployment.

- [Supabase anonymous identity and linking](https://supabase.com/docs/guides/auth/auth-anonymous)
- [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase backups and Storage distinction](https://supabase.com/docs/guides/platform/backups)
- [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/)
- [TanStack Query defaults](https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults)
- [Zustand introduction](https://zustand.docs.pmnd.rs/learn/getting-started/introduction)
- [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html)
