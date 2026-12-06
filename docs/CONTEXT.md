# Little Sea Stories: current context

## Collaboration and constraints

Latest Git preference: user handles commits and pushes manually. Announce tested checkpoints and suggest a commit message; stop retrying Git writes or asking for broader permissions. The pale regional-chart modal is ready for visual review and a Git checkpoint (34 tests, production build, and expanded browser behavior checks passed).

The user named the game Little Sea Stories and authorized building the local ocean loop after accepting the Three.js editor prototype. They own visual review: no agent-generated screenshots or independent visual assessment. Inspect supplied screenshots when explicitly requested; the current ocean screenshot was read on that basis. Functional/build/DOM checks are fine. They authorized Git branches, commits, and pushes; the current branch is feature/local-ocean-loop, created by the user after sandbox Git writes failed.

Use free Vercel/Supabase for the eventual very small invited beta. No paid upgrades or cloud provisioning/deployment is authorized merely by that choice. Assets and all custom GLB/catalogue/preview pipeline work are explicitly deferred; the current procedural models are approved.

## Product decisions

- Three views: Region View (regional chart modal), Ocean View (sailing/discovery), Island View (authored island/editor). Region View must retain a pale paper frame with the ocean blurred visibly behind. No whole-sea reveal; zoom-out is capped to local neighborhoods to preserve discovery. Mouse/touch pan and wheel/pinch zoom on the chart are independent of the boat; no ocean drag navigation is reintroduced.
- Frame clarification: user means a slightly thicker pale paper frame on the opened Region View modal. Implemented as 14 px desktop / 10 px phone, with a fine inner ink border.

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

Ocean UI has no story-list sidebar. Scenery thinning does not move existing addresses or hide actual placed islands. Search by address/ID/link offers compass guidance or neighborhood travel with persistent target highlight. Fresh ocean entries start near a random placed island, avoiding the previous arrival when possible; direct island/editor links and same-session camera return are preserved. Search/arrival use local metadata until the server catalogue exists.

Latest identity change: visitable sample/placed islands use a small front-shore wooden dock and flag, with no default highlight ring. Only a search-selected compass/jump destination gets the ring; clearing the target removes it. Fresh arrivals, shuffle voyages, and local placement no longer auto-select/highlight their destination. Dock surfaces are also clickable. Empty scenery has neither dock/flag nor interactions.

Latest world policy: approximately 25% of generated sites are permanently reserved as scenery via a pinned deterministic hash (isReservedScenerySite / RESERVED_SCENERY_FRACTION in ocean.ts). New local allocation skips them, even on exhaustion. Existing placed bindings remain valid, with no relocation/removal. Reserved scenery is noninteractive, not a password-locked/private island. Future server allocation must enforce the same policy. OCEAN_GEOGRAPHY.md explains current cell/chunk/region/noise calculations: 30-unit cells, 120-unit rendering chunks, 360-unit address regions. Named regions are fixed squares, not extracted density-cluster borders.

Ocean view persistence flushes exact coordinates on steering/key release and pointer cancellation, in addition to throttled movement updates, so sub-threshold final motion does not leave a stale camera save before a visit/return.

Explicit local-testing exception requested by user: Place in local sea automatically assigns a nearby unoccupied procedural site, centered near the creation origin. It saves a local snapshot and returns near that island. Update in local sea keeps that address and updates the snapshot. This is not online publication or an account substitute. Backend allocation and server-side arrival selection remain planned.

Accepted editor remains: 97 x 97 heightfield, animated shader water, soft lighting, existing procedural decorations, main note/five story flags, undo/redo, import/export. Pan Y is inverted. Carve land retains internal water tool ID. Orbit uses horizontal drag or right-drag in Pan mode, limited to 45 degrees either side of original view, fixed elevation/no roll/rear view. No rotation slider.

Ocean navigation uses continuous WASD/arrows or directional holds on desktop/phone, with a follow camera and no panning. Quick taps still visit; pinch/wheel zoom remains. Hull yaw eases smoothly without bob/roll/paddling. Dry-terrain bounding boxes with hull clearance and local visibility-graph detours prevent land crossings, with swept collision checks. Search/library pause controls; release/blur/hidden tabs cancel input. Permanent sites remain unchanged. Pure navigation is in oceanNavigation.ts; safe manual settings are in oceanSettings.ts and OCEAN_TUNING.md.

## Code and checks

New regional chart: bottom-left map button opens #/regions as a smaller pale framed modal, with blurred ocean behind, density washes/contours, region names/IDs, boat marker, pan/zoom, Locate my boat, Escape/backdrop/Fold map close, and browser Back support. The same Ocean component/renderer stays mounted; controls/rendering pause while surf ambience may continue, and boat position stays intact. Chart camera is independent and remembered while Ocean stays mounted. Half-height 234–1,080 units (initial 900) prevents a whole-world overview. Initial whole-sea action was explicitly rejected and removed. Files: game/regionMap.ts and features/region/{RegionChart.ts,RegionView.tsx,paintChart.ts,region.css}; see REGION_VIEW.md. Region names are deterministic combinations from 8 prefixes × 6 suffixes (48 text labels), so names repeat; region IDs remain unique. No naming/ownership data changed.

Latest user changes: oceanSettings.ts now exposes fish/gull visibility, gull interval/count/speed/margin, water saturation/palette, surface/shore wave math, caustics/glaze/reef/ripple strengths, and foam enable/opacity/lifetime/spread. Gull starts are projected offscreen at actual bird altitude, with no backdating; fixed world-space flights do not change with zoom/resize. Default maximum is two birds with 24–42 second gaps. Retirement is offscreen; jumps reset flights. Logic is in gullFlight.ts and OceanLife.ts. All previews share one orthographic camera; removed the extra random elliptical flattening and normalized relief with PREVIEW_HEIGHT_RATIO=.3 to address the user's inconsistent-inclination feedback. CPU terrain, water profile, and collision bounds agree. Geography and authored island documents are unchanged.

Current art/sound pass follows the explicitly requested reference inspos/ocean1.jpg (read only; not embedded). Ocean water is now in oceanWater.ts: vibrant blue/teal/green blends, reef/seabed shading, caustics, sunlight glaze/glints, shoreline bands, and bow ripples. OceanWake.ts keeps bounded world-space foam history that curves with the route, fades, and resets on jumps. OceanLife.ts adds flying/flapping gulls and instanced fish silhouettes. Ocean preview dressing now includes richer terrain palettes, leafy trees/conifers, flowers, shore rocks, and subtle foliage wind. No changes to geography or manual navigation tuning. See OCEAN_ATMOSPHERE.md.

OceanAudio.ts adds original synthesized surf, gull-like calls, rowing splashes/creaks, and tap/island sounds. Footer toggle enables audio explicitly (off on entry), reveals remembered volume, and permits mute. Context is created only on enable, reused on resume, suspended when muted/hidden, and faded/closed on scene cleanup. Authored island editor audio remains separate. Automated checks cover sound lifecycle and wake behavior; the user judges look/sound. Tap duration now uses input event timestamps rather than handler timing.

Latest refinement: translucent white circular boat cursor for desktop steering and the held touch position. Heading now eases on the shortest arc for keyboard/pointer movement and collision detours; tune BOAT_TURN_RESPONSE (8). Positional movement and collision routing remain unchanged; no bob/roll/paddling. User's manual tuning is preserved: scenery spacing 15, speed 10, scale .7, lookahead 12. The configurable scenery test allows all candidates to remain visible when spacing is below their separation.

src/App.tsx is the routing/repository shell. src/features/island/IslandEditor.tsx contains the extracted editor with injected save/place callbacks. src/features/ocean/Ocean.tsx and ocean.css contain sea UI. src/game/OceanWorld.ts streams merged procedural chunk geometry. src/game/ocean.ts holds deterministic geography/addresses/allocation. src/services/localRepository.ts handles IndexedDB, migration, and recovery.

Native hash routes support reload/back navigation for this local milestone. No new packages were needed; planned Router/Zustand/TanStack Query are not installed yet. Online repositories remain future work, not an excuse for a renderer rewrite.

34 domain/camera/geography/navigation/atmosphere/chart tests pass, including chart projection/anchored zoom, independent pan, discovery zoom cap, bounded stable labels, permanent scenery, navigation, wildlife, and wake history. TypeScript/production build and expanded Edge checks pass: chart modal dimensions/blurred visible ocean, absent whole-sea action, capped zoom, mouse/touch pan/pinch, boat preservation, browser Back/direct chart routes, plus audio, sailing, visits, drafts/snapshots/recovery, editor controls, allocation, backups, and migration. No generated screenshots or real-device performance claim. Three.js chunk-size advisory remains.

Desktop server remains http://127.0.0.1:5173/. The LAN server was stopped at the user's request; do not restart it without a new request. Designs/addresses are browser-local; export/import moves designs, not global ownership or the sea catalogue.

## Next

User handles Git checkpoints manually. The user should review the vibrant ocean, preview dressing, wildlife, wake, and synthesized sound layers; tune from that feedback. Subsequent work connects the backend/account-at-publish flow, public guestbooks/moderation/metrics, and release hardening. Keep documentation current; consult MAIN_GAME_PLAN.md and DECISIONS.md for design history.
