# Working on this game

Read `docs/CONTEXT.md` first, then the relevant design document. Keep documentation current as meaningful decisions are made or implementation changes the plan.

Three views now exist. Region View opens from the bottom-left map as a pale framed paper-map modal over visibly blurred Ocean View. Preserve the frame/palette. User explicitly rejected any whole-sea reveal: chart zoom-out stays regional, and its independent mouse/touch pan must not move the boat. Keep the same ocean renderer mounted/paused behind it. See docs/REGION_VIEW.md; #/regions is the modal route. Names remain seeded from 48 vocabulary combinations, with stable unique region IDs.

Latest Git preference: the user will commit and push manually. Tell them when a tested checkpoint is ready and suggest a commit message. Do not retry Git writes or request permission changes; this supersedes earlier authorization to perform commits/pushes directly.

The game is named Little Sea Stories. The user authorized implementation of the local ocean/game loop after accepting the Three.js editor. See `docs/LOCAL_SEA_MILESTONE.md`, `docs/MAIN_GAME_PLAN.md`, and `docs/IMPLEMENTATION.md`. Planning selections do not mean cloud services have been provisioned or spending authorized. Custom asset work remains deferred.

Preserve the distinction between explicit user direction, assistant recommendations, and unresolved questions. Do not silently turn a recommendation into a decision. If a decision is superseded, update its status and retain enough history to explain the change.

Maintain `docs/CONTEXT.md` as a short, current handoff, not an ever-growing transcript. Put detailed reasoning in the relevant design document. Record major accepted decisions in `docs/DECISIONS.md`.

Current decisions: browser delivery; direct Three.js; permanent automatically assigned addresses; noise-driven neighborhoods; camera-only island visits; template-first creation and storytelling points. Accounts, multiplayer, and online world services are not part of the local prototype. Consult current documents rather than treating superseded proposals as requirements.

Latest main-game constraints: very small invited beta; free Vercel and Supabase tiers, no paid upgrades. Explore/build/resume without an account; authored content stays local until Done/Publish and account-based handoff. Players cannot choose/claim a site: server-randomly assigned permanent addresses replace the provisional local-claim flow. Empty procedural islands are noninteractive scenery; only eligible real published islands expose hover/tap identity and visits. Fresh ocean entries now arrive near a randomly selected placed island, replacing arbitrary dense/sparse spawns. Preserve local copies through failed signup/upload until server acknowledgement. Do not introduce anonymous Supabase identities or site reservations merely to edit. Custom assets/GLB/catalogue/preview pipeline are deferred; keep current models.

Ocean polish: close framing, sparsely rendered scenery, organic miniature terrain and central decorative boat; no persistent story-list sidebar. Search by address/ID offers compass guidance or a jump into the target neighborhood, with a persistent highlight. Existing addresses must not move when rendering density changes. Returning from an island restores the camera; direct island/editor links remain direct.

Latest mechanic supersedes the decorative boat and drag navigation: hold WASD/arrows or hold a screen direction to sail (desktop and touch). Camera follows; no ocean panning. Smaller boat turns directly without bob/roll/paddling; soft water ripple/trail underneath. Rendered island bounds obstruct travel with local automatic detours. Quick taps still visit, pinch still zooms. Safe tuning constants live in src/game/oceanSettings.ts; see docs/OCEAN_TUNING.md. User reports pushing the previous changes (6ba3452 ocean view).

The user handles visual review. Do not generate screenshots or independently judge rendered results. Inspect user-supplied screenshots when explicitly requested (as in the current ocean-polish request); functional, DOM, storage, and build checks remain allowed.

Current art pass uses the explicitly requested reference inspos/ocean1.jpg. See docs/OCEAN_ATMOSPHERE.md: modular oceanWater.ts shader, OceanWake.ts foam history, OceanLife.ts birds/fish, and OceanAudio.ts original synthesis with explicit enable/mute/volume and context cleanup. Island previews have richer foliage/flowers/shore rocks; smooth boat yaw and manual tuning stay intact. User reviews look and sound. No external image/audio assets or new dependencies were added.

Latest tuning/fixes: oceanSettings.ts includes wildlife toggles/timing, water saturation/palette, wave/effect math, foam controls, and common preview relief. gullFlight.ts projects starts beyond the screen at bird altitude and preserves fixed world-space trajectories through zoom/resize. Default two gulls, 24–42 second spawn gaps. All previews use the same camera; remove extra elliptical flattening and keep their relief proportional to radius. Do not reintroduce camera-dependent flight speeds or backdated births.

Latest island identity: a little front-shore dock and flag distinguish real visitable islands. No default ownership highlight rings. Only the current search-selected target gets a ring; initial arrivals, shuffle voyages, and local placements must not auto-highlight. Clearing search removes the ring, while docks/flags remain.

Permanent scenery: approximately 25% of generated sites are reserved by a pinned hash in ocean.ts; new local/server allocation must skip them, even when other sites fill up. Existing saved bindings stay valid. They remain noninteractive scenery, not private/password-locked islands. See docs/OCEAN_GEOGRAPHY.md for the actual nested grids, density math, reserve, placement, and arrival rules.

Current testing exception: local creations receive nearby automatic addresses via Place in local sea, so exploration can be tested before backend accounts/publication exist. Clearly identify this as browser-local placement, not public publishing. Three sample stories are explicitly labeled. Preserve local draft/publication separation and the old prototype save during migration. The user authorized Git branches/commits/pushes; current feature branch is feature/local-ocean-loop. Do not pretend sandbox-blocked Git operations succeeded.
