# Implementation status

## Current milestone update: Little Sea Stories local sea

The user named the game Little Sea Stories and authorized the next local game loop. It is now implemented: streamed procedural ocean, three labeled sample stories, hover/click and touch visits, read-only island views, multiple resumable IndexedDB drafts, nearby automatic local placement, stable update addresses, and return-to-sea camera restoration. See `LOCAL_SEA_MILESTONE.md` for current behavior, files, test evidence, and limitations. The older prototype details below remain useful for terrain/rendering history; its claims that no ocean/multi-draft layer exists are superseded.

Ocean polish includes closer framing, organic heightfield previews, shoreline shading, address/ID search with compass or neighborhood jump, and random fresh arrivals near placed stories. The left story list is removed. The latest functional boat replaces drag/pan with WASD/arrows and directional pointer holds, uses a smaller static hull and calm ripple/trail, and routes around island bounding boxes. Scenery spacing is now 38 instead of 55; safe settings are documented in OCEAN_TUNING.md. Existing addresses and same-session return positions are preserved.

The latest art/sound pass follows inspos/ocean1.jpg: richer tropical water, reef/seabed illusions, caustics/glints/glaze, fish schools, gull flights, curved fading foam history, and more varied island preview dressing. Original synthesized surf, gull, rowing, and tap sounds are opt-in, with mute/volume and scene cleanup. See OCEAN_ATMOSPHERE.md for modules and tuning. Manual navigation tuning remains preserved; heading easing supersedes immediate yaw.

Latest controls/fixes: oceanSettings.ts now contains wildlife toggles, water saturation/palette, wave/effect math, and foam settings. Gull flights start offscreen at their true height, have fixed world-space speeds/paths through zoom/resize, occur less often, and retire offscreen. Preview geometry removes extra elliptical flattening and uses a consistent height/radius ratio under the shared camera. Water and collision profiles match; permanent addresses and saved island documents are unchanged.

Approximately 25% of procedural sites are now permanently reserved for scenery by a deterministic allocation policy. New placements skip these sites even on neighborhood exhaustion; existing bindings remain valid. See OCEAN_GEOGRAPHY.md for the reserve and exact cell/chunk/region/density math.

Region View is now a pale framed chart modal above the visibly blurred ocean, opened from the bottom-left map preview. Its independent mouse/touch pan, anchored zoom, labels/density art, boat location, and #/regions route preserve the ocean renderer and player position. Per user direction, there is no whole-sea reveal; zoom-out is capped to regional scale. See REGION_VIEW.md.

Current checks pass: 34 domain/camera/geography/navigation/atmosphere/chart tests, TypeScript/production build, and the expanded headless Edge game-loop suite including regional modal/blur, discovery zoom cap, map pan/pinch, boat preservation, browser history/direct routes, audio, sailing, visits, drafts/recovery, editor controls, allocation, and migration. Visual/listening review remains with the user. No accounts, cloud services, public publishing, or custom asset pipeline have been added. Local Place in sea is an explicit testing flow, not online publication.

## Current milestone

First local island-editor prototype. The user explicitly authorized implementation, confirmed browser delivery, and reserved all visual review for themselves. Automated checks may inspect runtime errors, DOM behavior, and saved data; do not take screenshots or assess visual quality on their behalf.

## Stack

React 18, TypeScript, Vite 6, and direct Three.js 0.180. React handles interface and forms; the imperative `World` renderer owns the scene and pointer gestures. No React Three Fiber or additional game engine is needed for this prototype.

Versions are pinned in `package.json` and the lockfile. The current host initially blocked package downloads; the user ran `npm install` from their normal terminal. No external textures, model downloads, font requests, or generated bitmap assets are required by the application.

## Implemented

- Calm-water entry with island naming and three starting templates.
- Orthographic camera, pan with inverted vertical input, zoom, center/reset; no walking. The Orbit tool supports horizontal drag with a 90° total Y-axis arc centered on the original view, fixed elevation and no roll. Right-drag in Pan mode also orbits; the old slider is removed.
- Bounded 97 × 97 heightfield over a 36-unit square; real terrain geometry, vertex-color terrain blending, and custom animated water/shore shader.
- Grow land / Carve land, grass/sand painting, smoothing, variable brush radius, stroke interpolation.
- Trees, pines, flowers, rocks, cottage, bench, lighthouse, dock/boat. Rotate the next placement; erase decorations or story points.
- Small procedural ambient bird/tree/boat animations; optional synthesized ocean sound, off by default. Reduced-motion control.
- Main creator note, name/signature editing, up to five placeable text story flags, and reading-only visit mode.
- Whole-stroke undo/redo, including object/story/template/import changes. History capped at 35 snapshots.
- Debounced browser-local saving, save status/error reporting, versioned JSON export/import, and defensive file validation.
- Responsive UI, dialog focus management, labeled controls, keyboard shortcuts, and touch gesture handling.

## Explicit prototype rules

Terrain is bounded; its outermost grid edge remains underwater. Removing/smoothing terrain preserves a small support patch under decorations and story flags. Remove an object first to remove its supporting land. Objects and story points are currently placed and removed, not dragged after placement.

Main-note limit is provisionally 12,000 characters; story-point limit is 2,400 characters, with five points total. These are prototype safeguards, not final product limits. Main-note length is not a promised 1,500-word limit. Premium content/payments are not implemented.

Flags are the first standalone story-point presentation. Attaching a point directly to another object remains future work. The sample text, decorations, and templates are editable local starting content; they do not imply real online owners.

## Files

- `src/game/island.ts`: document schema, templates, sampling, brushes, anchor protection, history, validation.
- `src/game/World.ts`: scene, water shader, terrain updates, camera, pointer/touch gestures, lifecycle cleanup.
- `src/game/camera.ts`: front-only orbit bounds, fixed-elevation camera positioning, and inverted vertical pan math.
- `src/game/models.ts`: procedural prototype decorations and markers.
- `src/App.tsx`: editor UI, templates, notes, dialogs, autosave, import/export, optional audio.
- `src/styles.css`: responsive interface styling.
- `tests/island.test.mjs`: domain/data tests using Node's test runner.
- `scripts/check-browser.mjs`: headless behavioral/runtime checks; no screenshots or visual review.

## Validation and review

Completed for the initial implementation:

- `npm test`: 11 domain/camera tests passed, including drag-orbit bounds, fixed radius/elevation, and pan direction throughout the arc.
- `npm run build`: TypeScript and production bundle passed. Vite reports a chunk-size advisory for the Three.js vendor bundle (about 519 kB minified / 132 kB gzip); this is not a failed build.
- `npm run check:browser`: passed in headless Edge, including renderer startup without console/shader errors, onboarding, note save/reload, reading mode, terrain stroke undo/redo, touch-pinch isolation, story placement/reading, full document export, invalid-import preservation, valid import/undo, mobile DOM overflow, and settings.
- Current browser camera checks exercise drag-orbit limits/reset, vertical-drag isolation, right-drag orbit in Pan mode, availability in visit/mobile layouts, and ensuring angle changes do not change the island document.
- `npm ls --depth=0`: installed dependencies match the declared versions.

No screenshots, visual assessment, or real-device performance claims. The dev server was left running at `http://127.0.0.1:5173/` for the user's review; run `npm run dev` again if that process has ended.

LAN access requested by the user: `npm run dev:lan` binds to all interfaces on port 5174. Current Wi-Fi URL: `http://192.168.1.110:5174/` (may change with DHCP). Local document IDs use `crypto.getRandomValues`, which also works on a plain-HTTP LAN origin. Saves remain isolated by browser and origin.

The user subsequently requested the LAN server be stopped; that process has been stopped. Leave it stopped unless requested again. The desktop server on port 5173 remains available. The user described the first prototype as beautiful and working; they own further visual review.

Technical/art walkthrough: `HOW_IT_WORKS.md` explains the actual rendering, editor data, shaders, camera, saving, and source locations for art/design changes.

See README for commands. Build and tests must be run after changes that affect their results. Runtime checks use installed Microsoft Edge with software WebGL where available. Such checks validate functionality, not target-device performance or art quality.

The user owns the next visual review: island proportions, water/shore appearance, brush feel, camera framing, UI obstruction, and overall mood. Review feedback should guide the next iteration before adding the shared world.

## Not implemented yet

Endless ocean view, fixed procedural slots/noise-driven region distribution, boats as controlled travel, regional addresses, online publishing, ownership/accounts/recovery, privacy enforcement, public guestbooks, payments, moderation services, or shared-world persistence.

Rendering is a feasibility implementation: repeated decorations are not yet instanced, geometry/colors update across the small grid during strokes, and shadows are relatively expensive. No mobile performance target has been validated. Optimize from measurements after the art/interaction review.
