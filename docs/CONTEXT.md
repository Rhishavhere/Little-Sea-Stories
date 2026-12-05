# Current context

## Project and collaboration

The user is building a complete browser game and wants durable Markdown project memory. They authorized and accepted the prototype and now request planning the main game, prerequisites, multiple islands/storage, beta capacity/counts, and manual asset creation. Current implemented stack: TypeScript, React, direct Three.js 0.180, Vite. Main-game baseline is documented in MAIN_GAME_PLAN.md: retain rendering/frontend and ordinary CSS (CSS Modules/tokens as organized), plan Router/Zustand/TanStack Query/IndexedDB, and recommend Supabase backend with Cloudflare Pages hosting. These services are not provisioned; no spending or publication is authorized.

The user owns all visual checks. Use build, data, runtime, and DOM checks without screenshots or agent visual judgments. They have returned from AFK and described the first prototype as beautiful and working.

## Current product direction

- A peaceful ocean of personal player-created islands, carrying designs, notes, stories, and visitor replies.
- Two views: lightweight procedural ocean markers and a detailed authored island view. The marker silhouette need not match the actual island.
- Permanent owned/free island slots and stable addresses. Noise controls slot density: dense neighborhoods connected by sparse waters, with future surprises/easter eggs along journeys. Random per-session reassignment and radial settlement growth are superseded.
- Regional addresses take visitors to a friend's neighborhood, followed by a local voyage to the island. Long inter-region sailing remains an exploration option.
- Distinguish slot density, claim occupancy, and public published-content density. Arrival/claim recommendations should help a small initial population settle rather than scatter across an enormous world.
- Creation starts on calm water with a name/template chooser, then responsive terrain painting and curated decorations. The ocean marker does not dictate the authored terrain.
- Island visits use camera pan/zoom and clickable objects, no walking.
- One main creator note and five optional spatial story points. Points may eventually attach to objects or use standalone markers. Paid extras should be bounded, with no discovery advantage; premium decorations are planned. Pricing and final text limits remain open.
- Earlier ownership intention remains: one island without registration; accounts for multiple/private islands. Recovery, access permissions, and purchase entitlements need deliberate design. Do not promise literal eternal storage.

## Implemented prototype

One local editable island with three starting templates; bounded 97 x 97 heightfield, real 3D depth, blended grass/sand, animated shader water, soft lighting, procedural decorations, story flags, creator note, visit mode, undo/redo, browser saving, and validated JSON backup export/import. Optional ocean audio starts off. See IMPLEMENTATION.md for details and limits.

The user requested and received these changes after their first review:

1. Inverted vertical panning; horizontal direction unchanged, with camera-relative mapping throughout orbit.
2. Renamed Carve water to Carve land; its internal saved/tool identifier remains water for compatibility.
3. Drag-based Orbit tool, plus right-drag orbit in Pan mode. The user rejected the initial slider and requested a smaller arc. Current limit is 45 degrees either side of the original view (90 total), entirely front-facing. No slider remains. Camera radius and elevation stay fixed; no roll or rear orbit. Default framing is preserved, and Center island resets pan/zoom/angle. Camera tool selection preserves visit mode.

Camera math is isolated in src/game/camera.ts. The user asked to learn the technical and art workflow: docs/HOW_IT_WORKS.md explains actual code, shaders, data, saving, and where to change appearance, assets, templates, and mechanics.

## Running and verification

Desktop dev server: http://127.0.0.1:5173/; restart with npm run dev if needed. The user asked for LAN mobile access, then explicitly asked to stop it. The LAN server on port 5174 has been stopped. Do not restart it unless requested. npm run dev:lan remains available for future use.

Eleven domain/camera tests cover the current editor and drag-orbit math. Browser checks exercise actual horizontal drags, orbit bounds/reset, right-drag in Pan mode, vertical-drag isolation, visit/mobile camera tools, and ensuring view changes do not edit the island, alongside terrain undo/redo, pinch isolation, notes, stories, and backup recovery. No visual review performed by the agent. Vite emits a size advisory for the Three.js bundle, not a build failure. Target-device performance is not yet validated.

## Next work

The user considers the prototype check complete. Main-game planning is the current phase. MAIN_GAME_PLAN.md contains architecture, data/permission boundaries, beta scope recommendations, counts, measured data-size estimates, and release gates. ASSET_WORKFLOW.md explains manual Blender/GLB authoring and the planned asset catalogue/preview pipeline.

Async questions are pending: 100–300 invited testers versus larger/public beta; free versus paid monthly budget; guest-first identity with email linking versus requiring email before claim. Do not invent answers. A small invited beta is the working recommendation. Distinguish concurrency/load-test targets, creator identity counts, public-island counts, and approximate online sessions; none is a guaranteed human count or provider capacity promise.

Next implementation sequence proposed: preserve/refactor the accepted prototype and add asset manifest/GLB preview loading; build two local ocean neighborhoods with stable slots/regions/transitions; then the online claim/save/publish/visit loop; recovery/guestbooks/moderation/metrics; release hardening and staged invites. Shared ocean geography, online services, and payments are not implemented yet. No application behavior was changed during this planning turn.

Use README.md as the document index; docs/DECISIONS.md and the topic documents retain design history and open choices. Historical 2D story-game, unrestricted 3D, and randomly assigned discovery-marker suggestions must not silently replace current decisions.
