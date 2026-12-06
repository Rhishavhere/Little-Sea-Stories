# Little Sea Stories: local ocean milestone

## User direction

The user named the game **Little Sea Stories** and authorized implementation of the local game loop. For this test build, newly completed islands must receive nearby automatic slots so creation and exploration can be tested together. Location claiming remains removed. The user also authorized branches, commits, and pushes in the connected GitHub repository.

The feature branch is `feature/local-ocean-loop`. The host sandbox cannot write Git metadata; the user created the branch after an attempted `git switch` failed. Any commit/push limitations must be reported rather than claiming an operation succeeded.

## Playable loop

The app opens on the ocean near a randomly chosen placed island, avoiding the previous arrival when multiple destinations exist. It contains deterministic procedural previews, two sample neighborhoods, three explicitly labeled sample stories, and any islands this browser has placed. Scenery is not clickable. Real sample/local destinations have a little front-shore dock and flag, show identity on desktop hover, and open the actual island on click. Only a search-selected destination has a highlight ring. Fresh arrivals, shuffle travel, and local placements do not auto-highlight; clearing the target removes its ring. Touch uses a tap information card and Visit action. The persistent story-list sidebar has been removed. Search provides named, keyboard-accessible destination actions.

The closer orthographic framing keeps the view local. Deterministic minimum-spacing thinning applies only to empty scenery: it does not delete addressable sites or hide placed islands. Actual content is never concealed to enforce a strict screen count. Spacing was reduced from 55 to 38 after user feedback that discoveries felt too far apart. See OCEAN_TUNING.md for manual controls.

The smaller boat is now functional. Hold WASD/arrows or press and hold a screen direction to sail; the camera follows, replacing ocean drag/pan. Quick clicks/taps still visit islands; pinch/wheel zoom remains. The static hull turns toward actual movement without bobbing, rolling, or paddling, over a calm shader ripple/trail. Cached island dry-land bounding boxes with hull clearance prevent crossing terrain. A local visibility graph routes around their corners, and swept segment checks prevent tunneling. Search/library pause controls, and input clears on release, cancellation, blur, or hidden tabs. The island editor's pan/orbit controls are unchanged.

Search accepts island IDs, site IDs, shared island links, and region addresses. Only placed local/sample metadata is searchable. Use compass selects a target without moving the camera and shows a slowly pulsing edge direction indicator while it is offscreen. Jump to neighborhood places the boat in nearby water in that region; it does not open the island automatically. A warm ring highlights the target, which persists across visits until cleared. Find another story chooses another placed destination. Normal reloads randomize arrival; direct island/editor links are honored, and returning from a visit restores the same-session ocean camera.

Create Island is independent of the scenery. It creates a local draft and opens the name/template/editor. Multiple drafts are stored separately and can be resumed in My islands. No signup, anonymous backend account, site selection, or network upload is involved.

**Place in local sea** snapshots a completed draft, automatically picks a nearby unassigned procedural site, and returns to the ocean. The search is centered on where the player started creating. This is a local test placement, not public publishing. Repeating placement updates the same address. New draft edits do not affect the placed snapshot until **Update in local sea**.

Visits are read-only, including keyboard shortcuts and import/template controls. Local owners can explicitly switch to editing; sample islands cannot be edited. Each active view owns one renderer that is disposed before the next scene is created. Returning restores the ocean camera and zoom.

## World generation

The latest ocean art/audio layer is documented in OCEAN_ATMOSPHERE.md: modular tropical water shader, reef/seabed illusions, gulls/fish, curved foam history, richer island dressing, and opt-in synthesized surf/gull/rowing/tap sounds. These systems preserve the geography and local persistence below. Manual spacing is currently 15, boat speed 10, scale .7, and lookahead 12, as tuned by the user.

- Pinned world seed and generation version in `src/game/ocean.ts`.
- Smooth seeded value-noise density creates organic dense/sparse areas.
- Sites use jittered 30-unit candidate cells; some candidates are omitted according to density. Jitter and bounded silhouettes provide separation without dependence on neighboring chunk load order.
- Four-by-four cell streaming chunks cover 120 world units. Only chunks needed for the camera plus padding are loaded; distant chunk geometry is disposed.
- Smooth asymmetric heightfields create coves, sandy slopes, and raised grassy cores; seeded trees give the previews volume. Terrain and tree geometry are merged by material within each chunk. Warm directional lighting and shadow maps ground the previews. Full authored terrain is not rendered in the ocean.
- The water shader shares the preview coastline profile for shallow-water tint and gentle shoreline foam around nearby sites. This is an artistic surface treatment, not physical water simulation or reflections.
- Region IDs are stable integer-grid addresses over 360-unit regions; display names are seeded labels. Regions and chunks are separate concepts.
- Local IDs/slot bindings are persisted. The local allocator chooses among nearby available candidates and never relocates an already placed island.

Fresh ocean entries select a valid placed story, with a water offset that keeps it nearby and the boat off land. Local placement similarly returns near the just-placed island. Wider production allocation remains future work. Navigable coordinates are bounded to ±50,000 for numeric and testing safety; the interface streams continuously within that range and does not load a giant world upfront.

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
- `src/game/oceanSettings.ts`: safe scenery spacing, boat speed/size, and hold sensitivity settings.
- `src/game/oceanNavigation.ts`: pure bounding-box construction, local routing, and swept collision checks.
- `src/services/localRepository.ts`: IndexedDB persistence and recovery/migration.
- `tests/ocean.test.mjs`: deterministic geography, spacing, density variation, and allocation tests.
- `scripts/check-local-game.mjs`: browser game-loop tests; `check-browser.mjs` remains the suite entry point.

The local milestone uses native hash routes (`#/ocean`, `#/island/<id>`, `#/island/<id>/edit`) and repository callbacks; no new framework packages were needed. Router/Zustand/remote-query integration remains part of the later online architecture, not an excuse to rewrite the accepted renderer.

## Verification

`npm test` covers domain/camera/geography behavior plus scenery thinning, preview profiles, valid arrivals, address resolution, and compass positioning. Headless Edge checks cover random arrivals, compass/jump behavior, actual ocean hover/click, noninteractive scenery, resumable drafts, terrain tools/history/pinch, story points, nearby placement, fixed update addresses, draft/snapshot separation, multiple drafts, JSON backups, recovery journals, restored ocean camera, concurrent allocation, sample edit protection, touch visits, and legacy migration. Automated checks take no screenshots; the user's supplied ocean screenshot was inspected at their explicit request.

No real-device frame-rate or production-load claim is made. The existing Three.js bundle-size advisory remains. The desktop-only dev server is available at `http://127.0.0.1:5173/`; LAN stays stopped unless the user asks to restart it.

## Still not built

Supabase accounts/storage, account-at-publish handoff, globally visible islands, public guestbooks, moderation services, globally resolved regional links, online counts, payments, server-side arrival selection, and custom asset tooling. Existing procedural models remain. Local draft/site limits are testing behavior, not paid entitlements or server authorization.

The next review belongs to the user: sea scale, densities, marker readability, travel feel, transition pacing, and whether the create/return/visit loop feels coherent. Then connect the online repository while preserving the local-first guarantees.
