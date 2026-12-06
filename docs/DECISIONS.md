# Decision log

Official game name: **Little Sea Stories**, explicitly supplied by the user when authorizing the local ocean implementation.

Delivery platform is confirmed: browser game. The user accepted the direct Three.js/React/TypeScript/Vite prototype. MAIN_GAME_PLAN.md contains the main-game baseline. User selected free Vercel/Supabase, very basic invited testing, local-only pre-account building, and account-based server transfer at Done/Publish. No paid spending or cloud deployment is authorized merely by those choices.

This log distinguishes user direction from unapproved proposals. It summarizes the imported conversation rather than claiming a later approval.

| Item | Status | Basis |
| --- | --- | --- |
| Build toward a complete released game | User direction | Current request |
| Maintain Markdown project memory | User direction | Current request |
| Personal islands with designs, stories/notes, and visitor replies | User direction | Latest concept description |
| Two views: procedural discovery ocean and actual authored island | User direction | Latest concept description |
| 2D top-down references: WorldBox, Stardew Valley, A Short Hike | Current user direction | Replaces earlier exploration of 3D |
| Paintable island shapes/terrain and decorations | User direction | WorldBox-style brushes |
| Noise-controlled slot density with dense neighborhoods and sparse travel regions | Latest user direction | Sparse journeys now intentional; replaces blanket avoidance of empty stretches |
| Fresh ocean appearances and randomly assigned real destinations | Superseded historical direction | Latest user specifies fixed owned/free slots and travel between localities |
| Permanent slot addresses with fixed island assignments | Current user direction | Preserves neighbors and regional exploration |
| Permanent slots with changing silhouettes | Historical alternative | Latest direction uses fixed owned/free slots; procedural silhouette refresh semantics are separate |
| Empty claimable discovery islands | Now part of the latest user proposal | User subsequently introduced unowned sites in a density-driven growing settlement |
| One anonymous island; accounts for multiple/private islands | Earlier user direction, carry forward provisionally | Not withdrawn, not revisited in latest design |
| Townscaper/Tiny Glade-inspired 3D rendering | Historical alternative | User subsequently moved to 2D |
| Standalone island story game with NPCs | Historical alternative | User returned to shared user-created islands |
| Phaser/TypeScript/Supabase stack | Assistant proposal, unselected | No implementation decision |
| Island visits camera-only; ocean boat/pan control details | Partly decided | Island walking explicitly rejected; ocean travel controls still need a focused pass |
| Fresh discovery ocean plus stable ID/link | Alternative proposal, unaccepted | Retained as an option |
| Fixed coordinates with changing spawn locations | Compatible earlier proposal; exact spawn behavior open | Latest user favors frequent spawns in dense regions |
| Stable geography, selected departure neighborhoods, assisted long-distance travel | Current recommendation, unaccepted | Addresses discovery quality, continuity, and distant friends |
| Radial settlement growth | Superseded | User replaced radial gradient with a noise field controlling slot density |
| Free slot begins on calm water, then name/template chooser before editing | Latest user direction | Replaces fully blank editor; claim precedes building, precise claim step open |
| Sparse waters contain future surprises/easter eggs | User direction for future expansion | Detailed content and launch scope remain open |
| Addresses include a region; friend visits arrive in that region, followed by local sailing | User direction | Resolves mandatory huge-distance travel while retaining neighborhood approach |
| Island visits use pan/zoom and object interactions, no walking | User direction | Object behaviors remain open |
| One main creator note and five placeable storytelling points | User proposal | Main note length and point presentation remain open |
| Sell extra storytelling points and later premium decorations | User monetization proposal | Pricing, caps, entitlements, recovery, and launch timing open |
| Template-first creation with adaptive brushes and 3D orthographic view | Implemented and accepted | Subsequent camera decisions allow limited drag orbit |
| Main note accessible from title; optional points attached to objects or standalone markers | Accepted recommendation | User accepted preceding response; exact presentation remains to test |
| Free storytelling allowance remains complete; paid extras bounded, no discovery advantage | Accepted recommendation | Exact caps and pricing remain open |
| Test limited slight-3D adaptive terrain before committing to simpler 2D | Accepted recommendation | First test covers land, grass/sand, smoothing, and a small template |
| User handles all visual review | Explicit instruction | Automated runtime/data/DOM checks only; no screenshots or agent visual assessment |
| First prototype is local-only, with browser saving and JSON backups | Implementation scope | Online world and ownership remain later milestones |
| Invert vertical camera panning; rename Carve water to Carve land | Explicit user changes after first review | Horizontal pan direction remains unchanged |
| Allow front-only 180° camera orbit around Y | Explicit user change | Supersedes no-rotation constraint; fixed elevation, no roll or rear orbit |
| Replace rotation slider with drag-based Orbit tool; right-drag in Pan mode also orbits | Latest explicit user change | Supersedes slider UI; one-finger orbit works via dedicated tool; camera tools preserve visit mode |
| Reduce orbit arc to 90° total, 45° either side of original framing | Implementation choice for requested smaller angle | Supersedes 180° range; remains entirely in front, with no pitch/roll |
| Stop mobile LAN server | Explicit user instruction, completed | Localhost development may continue; do not restart LAN exposure unless requested |
| Prototype validated; move to main-game/beta planning | Explicit user instruction | Preserve accepted look and controls; plan foundations before extending |
| Retain React/TypeScript/Vite/direct Three.js and regular CSS | Main-game planning selection | Avoid framework/styling migration; organize tokens and feature styles |
| Router, Zustand, TanStack Query, IndexedDB repository layer | Main-game planning selection, not installed | Add at relevant milestones; high-frequency render state remains outside React updates |
| Free Supabase backend and free Vercel hosting | Explicit user selection | Replaces Cloudflare recommendation; no paid upgrades authorized |
| Blender source → GLB catalogue/preview workflow | Explicitly deferred by user | Keep current models; guide remains future reference, not a prerequisite |
| Very basic invited beta | Explicit user selection | Start small; exact count not fixed, earlier numerical targets remain planning scenarios |
| Explore, select/claim locally, build, and resume without an account | Explicit user direction | All authored data stays local until Done/Publish/account handoff |
| Account creation/sign-in at Done/Publish, then server data transfer | Explicit user direction | Preserve local copy until acknowledged; auth completion alone is not save success |
| Pre-account slot choice provisional; transactional global claim at upload | Superseded | User removed player site selection; no nearby-conflict dialog needed |
| Players cannot choose or claim geographic locations | Latest explicit user direction | Create separately; backend assigns addresses randomly under geography rules |
| Empty ocean islands are procedural, noninteractive scenery | Latest explicit user direction | No blank editor, claim prompt, or fake identity when clicked |
| Real visitable islands expose title/author on hover and enter actual saved view | Latest explicit user direction | Touch equivalent and subtle discovery cue still to design; access rules remain enforced |
| Random arrival may be in dense or sparse regions | Superseded by latest user direction | Fresh entries now arrive near an actual placed/published island to ensure immediate content |
| Assign permanent address at first publication | Implementation recommendation | Allocation collisions retry atomically; exact Done/Publish distinction still open |
| Nearby automatic addresses for created islands during local testing | Explicit user direction, implemented | Place in local sea snapshots a draft locally; no accounts or public upload, stable site on later updates |
| Local ocean, read-only visits, multiple resumable drafts | Authorized implementation milestone, completed | Existing models retained; three sample stories labeled; old save migrated without deleting it |
| Use Git branches, commits, and pushes as required | Explicit user authorization | Feature branch feature/local-ocean-loop created by user because sandbox cannot write Git metadata |

## Ocean polish after screenshot review

- User requested calmer, closer framing with roughly two or three islands on screen at maximum scenery density, more organic shapes, and no left story list. Implemented with sparse scenery rendering, heightfield previews, shadows, and shoreline shading; permanent slot IDs and real placements remain intact. Actual content is not hidden to enforce a strict count.
- A simple decorative rowboat at screen center represents the player. No manually controlled sailing was added.
- Search by island address or ID offers Use compass and Jump to neighborhood. Compass leaves the camera in place and shows a gentle edge pulse toward an offscreen target; jumping arrives near the highlighted island, which must still be selected to enter. Local milestone also accepts site IDs and shared island links.
- Every normal fresh entry starts near a randomly selected placed island, avoiding the previous one if possible. Returning from visits restores the camera; direct island/editor routes are honored. Until the backend exists, candidates are explicitly labeled samples and locally placed snapshots.
- The user explicitly requested inspecting their screenshot folder for this change. This permits reading that supplied image, without changing their ownership of visual review or authorizing agent-generated screenshots.

## Functional ocean boat

- User explicitly replaced ocean drag/pan navigation with continuous WASD/arrow sailing and press-and-hold directional steering on both desktop and phone. Camera follows the boat; island-view camera controls remain unchanged.
- Smaller hull turns directly toward actual movement. No boat bobbing, rolling, or paddling animation; a calm shader ripple/trail provides the water effect.
- Island bounding boxes prevent passage through land; a local route steers around them. This is assisted obstacle avoidance, not full shoreline physics or long-distance autopilot.
- Quick taps/clicks still visit actual islands; holds steer. Wheel/pinch zoom and compass/neighborhood search remain.
- User found the last scenery spacing too large and requested manual tuning instructions. Safe constants now live in src/game/oceanSettings.ts; initial spacing reduced from 55 to 38 without altering permanent sites. See OCEAN_TUNING.md.
- User reports pushing the previous work; inspected repository head is 6ba3452 ocean view.

## Steering feel refinement

- User requested a calm translucent white filled circular cursor with a boat icon. Implemented as a native SVG cursor on desktop, with the same indicator during touch holds.
- User requested smooth heading changes for WASD/arrows and island detours, superseding instant yaw. Shortest-arc exponential easing is frame-rate independent; BOAT_TURN_RESPONSE controls its softness. Safe routing remains unchanged and reduced-motion preference keeps instant yaw.
- Preserve the user's manually tuned settings: scenery spacing 15, boat speed 10, scale .7, and steering lookahead 12. Git commits/pushes remain manual per their latest preference.

## Vibrant ocean art and sound

- User explicitly requested following the inspiration folder. Inspected inspos/ocean1.jpg for tropical color blends, underwater detail, glazes, glints, and the trailing boat wake. Reference is not used as a distributed asset.
- Implemented layered procedural water, reef/seabed illusions, fish schools, visible gull flights, route-following foam, and richer preview vegetation/shore rocks. Preserve all permanent addresses, actual island documents, and the user's manual navigation tuning.
- User requested surf, flying gulls, rowing, and click/island sounds. Implemented original Web Audio synthesis with explicit enable, mute, and volume. These are synthesized approximations; natural field recordings remain a future option, not an asset dependency.
- Keep no bobbing/paddling hull animation, smooth yaw, and keyboard/hold controls. Reduced-motion mode suppresses animated wake/environment detail. User owns visual and listening review; no generated screenshots.

## Ocean controls and consistent previews

- User requested fish/seagull on/off, saturation, and wave-math controls in oceanSettings.ts. These now cover wildlife, water palette/saturation, shading waves, shoreline movement, caustics/glaze/reefs, boat ripples, and foam history.
- User requested gulls always start offscreen, appear less often, and remain stable when zooming. Flights now project a start beyond the viewport at bird altitude, cache a world-space trajectory/speed, use a two-bird limit and 24–42 second spawn gaps, and retire offscreen. Zoom/resize never recomputes active flight positions. Neighborhood jumps reset flights.
- User observed inconsistent preview camera angles. All previews already shared one camera; the art had added random elliptical flattening and inconsistent relative relief. Removed that extra flattening and introduced one shared height/radius ratio, retaining organic coastlines. Water shading/collision use the updated shape; addresses and authored island designs remain unchanged.

## Dock and flag island identity

- User replaced default owned-island highlights with a little dock and flag. Every real visitable sample/local island receives a small front-shore dock and flag; empty scenery receives neither.
- Highlight rings are reserved for the current search-selected destination. Fresh arrivals, shuffle travel, and local placement no longer create automatic highlights. Compass/jump search and clearing the target retain their expected behavior. Clicking the dock also selects its island.

## Permanent nature islands

- User requested some islands always remain free/locked scenery rather than every site eventually having an owner. Implemented a pinned deterministic reserve of approximately 25% of generated sites; new placement never assigns those sites, even as an overflow fallback.
- Reserved islands remain ordinary noninteractive scenery with no dock/flag or ownership UI. They are not private/password-locked player islands. Existing placed bindings are grandfathered and never removed or relocated.
- User asked how neighborhoods are calculated. OCEAN_GEOGRAPHY.md documents the implemented nested grids and continuous noise field, distinguishing square address regions from organic-looking density clusters. Backend allocation remains future work and must enforce the same reserve.

## Region View and discovery

- User established three views: Region View, Ocean View, and Island View. A small bottom-left map opens an independently pannable cartographic density/name view, excluding individual island details.
- User clarified Region View must be a smaller modal with the ocean visibly blurred behind, retaining the pale paper-map border/frame. Implemented with the same mounted ocean and a separate 2D chart camera.
- User explicitly rejected the initial whole-sea implementation choice because it weakens discovery. Removed that action and capped zoom-out to a multi-neighborhood scale. Free chart panning remains within the existing prototype travel bound; it does not sail or teleport the player.
- Region names remain seeded combinations from the current 8 × 6 hardcoded vocabulary, reconstructed on demand. Display names can repeat; IDs are unique. No renaming is authorized by the question about naming.

## Organic paper-cut frame

- User supplied inspos/map.jpg and requested only its frame/edge style. Both the outer paper silhouette and inner map opening now have independent stable irregular cuts, a pale paper rim, sparse fiber marks, and a silhouette-following shadow.
- Preserve map artwork, regional discovery limits, and controls. Frame contours adapt to viewport size, without per-frame random movement. User owns visual review; automated verification checks resize/clipping and input without screenshots.

## Browser-managed Supabase setup

- User chose to continue without the desktop app/MCP: prepare repository SQL files and apply them through Supabase SQL Editor. They authorized preparing the first database work while away; no remote connection or applied migration is implied.
- First schema preserves the editor's versioned document format, local-before-account editing, explicit publishing, permanent automatic addresses, and server-side invited-beta admission. Prepared code is documented in ONLINE_DATABASE.md.
- Implementation defaults for the small beta: one configurable cloud island per approved account, a bounded generated site pool near the existing home area, random allocation among seven nearest free eligible sites. These support the requested nearby tests; they are not final global allocation/paywall decisions.

## Shared online game and server sample stories

- User reported the original online-island SQL smoke tests passed. They then requested the existing game be prepared for online play and sample islands moved to Supabase instead of browser/code-generated runtime content.
- Implemented official Supabase SDK integration, email/password signup/sign-in at Publish, account library/resume, explicit snapshot publishing, shared summaries/search/random arrival, direct public visits, unpublishing, and public story counts. No walking/rendering/art direction changes.
- Browser sample creation and production local-placement buttons are removed. Old drafts, snapshots and legacy saves remain preserved; never advise clearing storage as migration. Local building/autosave stays open without an account. Account creation alone never uploads authored data.
- Prepared migrations 003/004: sample marker, server-selected arrivals, and three actual server sample snapshots. Samples are administrator-seeded ownerless sample rows, not fake Auth users or tester-owned creations. Normal island rows still require a real account owner; client direct writes stay denied. New migrations require manual SQL Editor application.
- No actual service signup/publication, SMTP changes, paid resources or deployment have been performed by the agent. SQL/real account/device checks remain separate from mocked browser verification. See ONLINE_PLAYTEST.md for the runbook and release boundaries.

## Personal island navigation and chart flags

- User requested Compass/Jump to neighborhood in My islands in addition to direct visits, and showing their published islands on the regional map.
- Published account entries now offer both navigation options using server public discovery. Compass leaves the boat in place; Jump arrives in nearby water and highlights the target. Private/unpublished copies remain excluded from these public actions.
- The chart now shows the signed-in player's own published-island flags at real visible chart positions. This is an explicit exception to its previous geography-only content, not permission to show every user's individual island or reveal the whole sea. Click centers the chart only; the boat and regional zoom limits stay intact. Names appear on hover/focus; unpublished/hidden/local drafts do not get personal flags.

Update this log when the user chooses an option; update the context and relevant design document at the same time.
