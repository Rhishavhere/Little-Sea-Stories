# Little Sea Stories: current context

## Collaboration and constraints

Latest Git preference: user handles commits and pushes manually. Announce tested checkpoints and suggest a commit message; stop retrying Git writes or asking for broader permissions. The cursor/smooth-turning refinement is ready to commit (24 tests, production build, and expanded browser behavior checks passed).

The user named the game Little Sea Stories and authorized building the local ocean loop after accepting the Three.js editor prototype. They own visual review: no agent-generated screenshots or independent visual assessment. Inspect supplied screenshots when explicitly requested; the current ocean screenshot was read on that basis. Functional/build/DOM checks are fine. They authorized Git branches, commits, and pushes; the current branch is feature/local-ocean-loop, created by the user after sandbox Git writes failed.

Use free Vercel/Supabase for the eventual very small invited beta. No paid upgrades or cloud provisioning/deployment is authorized merely by that choice. Assets and all custom GLB/catalogue/preview pipeline work are explicitly deferred; the current procedural models are approved.

## Product decisions

- Browser game, TypeScript/React/Vite/direct Three.js; regular CSS. No walking.
- Noise-driven dense neighborhoods and sparse travel waters, fixed procedural geography and stable region/site IDs.
- All ocean silhouettes are procedural. Only actual visitable creations show identity on hover and open an authored island; scenery has no claim/build interaction. Touch has an equivalent visit card.
- Players cannot choose or claim locations. Production addresses are to be assigned automatically by the backend, then permanent. Regional friend links will arrive in that neighborhood for a local voyage.
- Separate Create Island flow: name/template, terrain brushes, curated objects, main creator note and five optional spatial story points.
- No account to explore/build/resume. Pre-account authored data stays local. At Done/Publish, account creation/sign-in and acknowledged server transfer are planned. Keep local data through failed signup/upload. No anonymous backend auth merely to start editing.
- Paid extras later must not buy discovery advantages. Privacy, recovery, moderation, guestbooks, and quotas need backend enforcement. These online systems are not implemented.

## Implemented local milestone

See LOCAL_SEA_MILESTONE.md. The home screen is now a streamed procedural ocean, with three clearly labeled sample islands in two neighborhoods. Hover/click or touch-card visits open the actual saved island read-only. Return restores ocean position/zoom. Scenery cannot open the editor. Create is a separate action.

Multiple drafts persist in IndexedDB, behind LocalIslandRepository. The old ocenia.island.v1 save is migrated without deleting it. A synchronous temporary recovery journal protects pending edits before asynchronous storage acknowledgement. My islands resumes drafts separately. Each draft and placed visit snapshot are separate; draft autosaves never update the placed island silently.

Latest ocean polish: no story-list sidebar, closer framing targeting roughly two or three islands in dense scenery, deterministic scenery thinning without moving existing addresses, smooth asymmetric terrain previews, warm shadows, shoreline water shading, and a decorative center boat. Actual placed islands are never hidden to enforce a count. Search by address/ID/link offers compass guidance without movement or a jump into nearby waters, with persistent target highlight. Fresh ocean entries start near a random placed island, avoiding the previous arrival when possible; direct island/editor links and same-session camera return are preserved. This supersedes fixed test starts and arbitrary dense/sparse entries. Search/arrival use local metadata until the server catalogue exists.

Explicit local-testing exception requested by user: Place in local sea automatically assigns a nearby unoccupied procedural site, centered near the creation origin. It saves a local snapshot and returns near that island. Update in local sea keeps that address and updates the snapshot. This is not online publication or an account substitute. Backend allocation and server-side arrival selection remain planned.

Accepted editor remains: 97 x 97 heightfield, animated shader water, soft lighting, existing procedural decorations, main note/five story flags, undo/redo, import/export. Pan Y is inverted. Carve land retains internal water tool ID. Orbit uses horizontal drag or right-drag in Pan mode, limited to 45 degrees either side of original view, fixed elevation/no roll/rear view. No rotation slider.

Latest ocean mechanic supersedes decorative boat/drag navigation: continuous WASD/arrows or press-and-hold directional steering on desktop and phone. Ocean camera follows the boat; no ocean panning. Quick taps still visit; pinch/wheel zoom remains. Smaller static hull turns directly toward movement, without bobbing/rolling/paddling, over soft shader ripples/trail. Cached dry-terrain bounding boxes with hull clearance block passage; local visibility-graph detours route around corners, with swept collision checks. Search/library pause controls, releases/blur/hidden tabs cancel input. Scenery spacing reduced from 55 to 38; safe settings in src/game/oceanSettings.ts and manual guide docs/OCEAN_TUNING.md. Permanent sites remain unchanged. Pure navigation is in src/game/oceanNavigation.ts.

## Code and checks

Latest refinement: translucent white circular boat cursor for desktop steering and the held touch position. Heading now eases on the shortest arc for keyboard/pointer movement and collision detours; tune BOAT_TURN_RESPONSE (8). Positional movement and collision routing remain unchanged; no bob/roll/paddling. User's manual tuning is preserved: scenery spacing 15, speed 10, scale .7, lookahead 12. The configurable scenery test allows all candidates to remain visible when spacing is below their separation.

src/App.tsx is the routing/repository shell. src/features/island/IslandEditor.tsx contains the extracted editor with injected save/place callbacks. src/features/ocean/Ocean.tsx and ocean.css contain sea UI. src/game/OceanWorld.ts streams merged procedural chunk geometry. src/game/ocean.ts holds deterministic geography/addresses/allocation. src/services/localRepository.ts handles IndexedDB, migration, and recovery.

Native hash routes support reload/back navigation for this local milestone. No new packages were needed; planned Router/Zustand/TanStack Query are not installed yet. Online repositories remain future work, not an excuse for a renderer rewrite.

24 domain/camera/geography/navigation tests pass, including normalized sailing, shortest-arc frame-independent heading easing, and collision detours. TypeScript/production build and the expanded Edge behavior suite pass, including keyboard and hold sailing, release/blur safety, typing isolation, actual bounds avoidance, phone hold/tap input and cursor cleanup, random arrivals, compass/jump search, real hover/click visits, noninteractive scenery, multiple drafts/reload, editor tools/history/pinch, nearby allocation, fixed update addresses, draft/snapshot separation, backups/recovery, restored camera, concurrent placements, sample edit protection, and legacy migration. No automated screenshots or real-device performance claim. Three.js chunk-size advisory remains.

Desktop server remains http://127.0.0.1:5173/. The LAN server was stopped at the user's request; do not restart it without a new request. Designs/addresses are browser-local; export/import moves designs, not global ownership or the sea catalogue.

## Next

User handles Git checkpoints manually. The user should review the circular boat cursor and smooth turning, including mobile holds and island detours. Subsequent work connects the backend/account-at-publish flow, public guestbooks/moderation/metrics, and release hardening. Keep the game name and documentation current; consult MAIN_GAME_PLAN.md and DECISIONS.md for design history.
