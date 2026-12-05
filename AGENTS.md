# Working on this game

Read `docs/CONTEXT.md` first, then the relevant design document. Keep documentation current as meaningful decisions are made or implementation changes the plan.

The game is named Little Sea Stories. The user authorized implementation of the local ocean/game loop after accepting the Three.js editor. See `docs/LOCAL_SEA_MILESTONE.md`, `docs/MAIN_GAME_PLAN.md`, and `docs/IMPLEMENTATION.md`. Planning selections do not mean cloud services have been provisioned or spending authorized. Custom asset work remains deferred.

Preserve the distinction between explicit user direction, assistant recommendations, and unresolved questions. Do not silently turn a recommendation into a decision. If a decision is superseded, update its status and retain enough history to explain the change.

Maintain `docs/CONTEXT.md` as a short, current handoff, not an ever-growing transcript. Put detailed reasoning in the relevant design document. Record major accepted decisions in `docs/DECISIONS.md`.

Current decisions: browser delivery; Three.js for the initial prototype; permanent owned/free ocean slots; noise-driven neighborhoods; regional addresses; camera-only island visits; template-first creation and storytelling points. Accounts, multiplayer, and online world services are not part of the local prototype. Consult current documents rather than treating superseded proposals as requirements.

Latest main-game constraints: very small invited beta; free Vercel and Supabase tiers, no paid upgrades. Explore/build/resume without an account; authored content stays local until Done/Publish and account-based handoff. Players cannot choose/claim a site: server-randomly assigned permanent addresses replace the provisional local-claim flow. Empty procedural islands are noninteractive scenery; only eligible real published islands expose hover/tap identity and visits. New spawns can be dense or sparse. Preserve local copies through failed signup/upload until server acknowledgement. Do not introduce anonymous Supabase identities or site reservations merely to edit. Custom assets/GLB/catalogue/preview pipeline are deferred; keep current models.

Current testing exception: local creations receive nearby automatic addresses via Place in local sea, so exploration can be tested before backend accounts/publication exist. Clearly identify this as browser-local placement, not public publishing. Three sample stories are explicitly labeled. Preserve local draft/publication separation and the old prototype save during migration. The user authorized Git branches/commits/pushes; current feature branch is feature/local-ocean-loop. Do not pretend sandbox-blocked Git operations succeeded.
