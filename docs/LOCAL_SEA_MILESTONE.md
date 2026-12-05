# Little Sea Stories: local ocean milestone

## User direction

The user named the game **Little Sea Stories** and authorized implementation of the local game loop. For this test build, newly completed islands must receive nearby automatic slots so creation and exploration can be tested together. Location claiming remains removed. The user also authorized branches, commits, and pushes in the connected GitHub repository.

The feature branch is `feature/local-ocean-loop`. The host sandbox cannot write Git metadata; the user created the branch after an attempted `git switch` failed. Any commit/push limitations must be reported rather than claiming an operation succeeded.

## Playable loop

The app opens on the ocean. It contains deterministic procedural silhouettes, two sample neighborhoods, three explicitly labeled sample stories, and any islands this browser has placed. Scenery is not clickable. Real sample/local destinations have a small flag/ring, show identity on desktop hover, and open the actual island on click. Touch uses a tap information card and Visit action. A nearby-stories list provides a keyboard-accessible alternative.

Create Island is independent of the scenery. It creates a local draft and opens the name/template/editor. Multiple drafts are stored separately and can be resumed in My islands. No signup, anonymous backend account, site selection, or network upload is involved.

**Place in local sea** snapshots a completed draft, automatically picks a nearby unassigned procedural site, and returns to the ocean. The search is centered on where the player started creating. This is a local test placement, not public publishing. Repeating placement updates the same address. New draft edits do not affect the placed snapshot until **Update in local sea**.

Visits are read-only, including keyboard shortcuts and import/template controls. Local owners can explicitly switch to editing; sample islands cannot be edited. Each active view owns one renderer that is disposed before the next scene is created. Returning restores the ocean camera and zoom.

## World generation

- Pinned world seed and generation version in `src/game/ocean.ts`.
- Smooth seeded value-noise density creates organic dense/sparse areas.
- Sites use jittered 30-unit candidate cells; some candidates are omitted according to density. Jitter and bounded silhouettes provide separation without dependence on neighboring chunk load order.
- Four-by-four cell streaming chunks cover 120 world units. Only chunks needed for the camera plus padding are loaded; distant chunk geometry is disposed.
- Sand, grass, and tiny tree geometry are merged by material within each chunk to reduce draw calls. Full authored terrain is not rendered in the ocean.
- Region IDs are stable integer-grid addresses over 360-unit regions; display names are seeded labels. Regions and chunks are separate concepts.
- Local IDs/slot bindings are persisted. The local allocator chooses among nearby available candidates and never relocates an already placed island.

Initial/home arrival is intentionally fixed for repeatable local testing; the second neighborhood has a travel button. Random dense/sparse arrival policies and wider production allocation remain future work. Navigable coordinates are bounded to ±50,000 for numeric and testing safety; the interface streams continuously within that range and does not load a giant world upfront.

## Storage

`src/services/localRepository.ts` provides the local repository using native IndexedDB, without adding dependencies:

| Store | Contents |
| --- | --- |
| `entries` | Lightweight draft/publication metadata, origin, assigned site, dates, sample/local kind. |
| `drafts` | Each local editor document. |
| `publications` | Each placed local snapshot, also used for sample visits. This is an internal name, not online publication. |
| `settings` | Initialization marker and ocean camera. |

The ocean loads metadata instead of full terrain documents. Opening an island fetches the appropriate draft or snapshot. Placement reads allocated sites and writes metadata/document/snapshot in one read-write transaction. Concurrent placements cannot choose the same site within the local database.

The editor stages a synchronous temporary recovery journal in localStorage at completed edit boundaries, then debounces the IndexedDB save. Successful saves clear a matching journal without removing newer pending edits. Startup restores remaining valid journals only to existing local drafts; it does not overwrite placed snapshots. Browser storage can still be cleared externally, so design export remains useful.

The original `ocenia.island.v1` storage key is kept for compatibility. First initialization imports a valid legacy island as `legacy-prototype`, creates a nearby local sea copy, and leaves the old key untouched. Initialization and migration are idempotent. Corrupt legacy/recovery content is not deleted automatically.

## Code map

- `src/App.tsx`: local routing/application shell, repository boot, draft creation, placement, and view handoff.
- `src/features/island/IslandEditor.tsx`: extracted accepted editor, with injected saving/placement callbacks and explicit read-only visits.
- `src/features/ocean/Ocean.tsx`: sea UI, library, hover/tap cards, navigation controls.
- `src/features/ocean/ocean.css`: ocean styling and small editor-shell adaptations.
- `src/game/OceanWorld.ts`: Three.js ocean rendering, chunk lifecycle, procedural markers, input/picking, and camera.
- `src/game/ocean.ts`: pure seeded geography, region/address functions, and nearby local allocation.
- `src/services/localRepository.ts`: IndexedDB persistence and recovery/migration.
- `tests/ocean.test.mjs`: deterministic geography, spacing, density variation, and allocation tests.
- `scripts/check-local-game.mjs`: browser game-loop tests; `check-browser.mjs` remains the suite entry point.

The local milestone uses native hash routes (`#/ocean`, `#/island/<id>`, `#/island/<id>/edit`) and repository callbacks; no new framework packages were needed. Router/Zustand/remote-query integration remains part of the later online architecture, not an excuse to rewrite the accepted renderer.

## Verification

`npm test` passes 15 domain/camera/geography tests. TypeScript and the Vite production build pass. Headless Edge checks cover actual ocean hover/click, noninteractive scenery, resumable drafts, terrain tools/history/pinch, story points, nearby placement, fixed update addresses, draft/snapshot separation, multiple drafts, JSON backups, recovery journals, restored ocean camera, concurrent allocation, sample edit protection, touch visits, and legacy migration. No screenshots or agent visual review are performed.

No real-device frame-rate or production-load claim is made. The existing Three.js bundle-size advisory remains. The desktop-only dev server is available at `http://127.0.0.1:5173/`; LAN stays stopped unless the user asks to restart it.

## Still not built

Supabase accounts/storage, account-at-publish handoff, globally visible islands, public guestbooks, moderation services, production regional links, online counts, payments, manually controlled sailing, production random spawn selection, and custom asset tooling. Existing procedural models remain. Local draft/site limits are testing behavior, not paid entitlements or server authorization.

The next review belongs to the user: sea scale, densities, marker readability, travel feel, transition pacing, and whether the create/return/visit loop feels coherent. Then connect the online repository while preserving the local-first guarantees.
