# Technical architecture

The user has accepted the visual/editor prototype and moved to main-game planning. The canonical architecture, beta scope, persistence model, release gates, and build order are in [MAIN_GAME_PLAN.md](MAIN_GAME_PLAN.md). This file replaces outdated pre-prototype alternatives.

## Existing foundation to retain

- Browser delivery, TypeScript, React, Vite, and direct Three.js/WebGLRenderer.
- Real heightfield terrain, shader water, procedural models, and orthographic camera.
- Pan/zoom and drag Orbit tool; 90-degree total front-facing arc with fixed elevation. No walking.
- Main note, five story flags, editor command history, and local JSON backups.
- Ordinary CSS; split new feature styles with CSS Modules and share design tokens. No Tailwind migration.

## Main-game planning selections

- One renderer with controlled ocean/island scene lifecycles, streaming nearby chunks and summarized slot records.
- Stable world/region/site identifiers and pinned deterministic geography. The server randomly assigns permanent addresses, recommended at publication, with transactional uniqueness/idempotency. No user-selected claims or reservations. Empty procedural scenery is noninteractive; real eligible published markers show hover/tap identity and open the saved island.
- React Router for navigation; Zustand for UI/session state; TanStack Query for remote data/cache behavior. These additions are planned, not installed yet.
- IndexedDB for multiple local drafts behind a repository interface; migrate the existing localStorage document.
- Supabase free tier for PostgreSQL/Auth, server ownership, bounded draft/publication snapshots, guestbooks, and moderation. No account or authored-data upload before Done/Publish; no anonymous Supabase identity is needed just to build. Server-side validation and RLS; no client-admin keys.
- Vercel free tier for hosting, explicitly selected by the user. No paid upgrades, new resources, or deployment actions have been authorized by choosing this plan.
- Keep current procedural models. Blender/GLB catalogue, loading, and preview tooling are deferred at the user's request; [ASSET_WORKFLOW.md](ASSET_WORKFLOW.md) is future reference only.
- Shared persistent islands for beta; live synchronized boats and payments are deferred scope proposals.

## Important data boundaries

Terrain editing works locally and produces versioned documents. Remote queries return public summaries or specific publication revisions, not a mutable document shared directly with the editor. Owner drafts stay separate from public publications. Autosave, publishing, history retention, and backups serve different purposes.

The data model allows multiple islands per owner, although a one-island beta quota is recommended. Slot density, claim occupancy, and public-content density are distinct. A region is a player-facing address/neighborhood, not necessarily a streaming chunk.

Empty procedural scenery does not require infinite database rows. A real island's address assignment is a unique server-validated record. Browsers never choose their geographic site or authorize their own ownership, content visibility, quotas, or coordinates.

## Product/operational choices

The user selected very basic invited testing, free Vercel/Supabase, and local-only building with account creation/sign-in at Done/Publish. Save pre-account authored content locally until server acknowledgement. Create Island is separate from ocean scenery. There is no provisional local geographic choice; the backend allocates the address. Spawns may be dense or sparse. Exact tester counts, active random-allocation/spawn footprint, ocean travel durations, region scale/arrivals, final content budgets, Done/Publish copy, and beta privacy/multi-island scope remain milestone-level decisions.

No extra rendering framework, physics engine, custom WebSocket server, Redis, or separate microservice fleet is needed to begin this architecture.

## Validation

Retain existing data/camera/browser tests. Add deterministic geography/streaming tests, two-user permission tests, claim-race and idempotency tests, publication consistency and stale-save checks, recovery/backup restore tests, and a declared staging load test. The user handles visual review. Capacity targets and phone performance require measurement and are not guaranteed by the selected libraries.
