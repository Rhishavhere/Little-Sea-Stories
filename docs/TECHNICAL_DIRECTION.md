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
- Stable world/region/slot identifiers, pinned deterministic geography version, and transactional claims.
- React Router for navigation; Zustand for UI/session state; TanStack Query for remote data/cache behavior. These additions are planned, not installed yet.
- IndexedDB for multiple local drafts behind a repository interface; migrate the existing localStorage document.
- Supabase PostgreSQL/Auth for identity, ownership, bounded draft/publication snapshots, guestbooks, and moderation. Server-side validation and RLS; no client-admin keys.
- Cloudflare Pages recommended for static hosting, subject to provider/account and budget choices. No resources have been provisioned and nothing has been deployed.
- Blender/GLB asset catalogue with cacheable exports, stable kind IDs, and explicit shared-resource lifecycle. See [ASSET_WORKFLOW.md](ASSET_WORKFLOW.md).
- Shared persistent islands for beta; live synchronized boats and payments are deferred scope proposals.

## Important data boundaries

Terrain editing works locally and produces versioned documents. Remote queries return public summaries or specific publication revisions, not a mutable document shared directly with the editor. Owner drafts stay separate from public publications. Autosave, publishing, history retention, and backups serve different purposes.

The data model allows multiple islands per owner, although a one-island beta quota is recommended. Slot density, claim occupancy, and public-content density are distinct. A region is a player-facing address/neighborhood, not necessarily a streaming chunk.

Free procedural slots do not require infinite database rows. A claim is a unique server-validated record. Browsers never authorize their own ownership, content visibility, quotas, or coordinates.

## Pending product/operational inputs

Beta size/admission, monthly budget, and guest-first identity were asked asynchronously. Proposed small-beta defaults appear in the main plan and are not yet user answers. Ocean controls/travel durations, regional scale/arrivals, final content budgets, and the exact privacy/multi-island launch scope need their own milestone-level decisions.

No extra rendering framework, physics engine, custom WebSocket server, Redis, or separate microservice fleet is needed to begin this architecture.

## Validation

Retain existing data/camera/browser tests. Add deterministic geography/streaming tests, two-user permission tests, claim-race and idempotency tests, publication consistency and stale-save checks, recovery/backup restore tests, and a declared staging load test. The user handles visual review. Capacity targets and phone performance require measurement and are not guaranteed by the selected libraries.