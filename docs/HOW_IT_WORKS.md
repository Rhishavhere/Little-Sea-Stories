# How Little Sea Stories works, and how to change its art

This guide describes the local browser prototype we actually have. It is not a description of an online world that has already been built.

The game now also has a local ocean and multiple saved islands. See [the local sea milestone](LOCAL_SEA_MILESTONE.md) for the chunk renderer, nearby addresses, draft/snapshot separation, routing, and migration. Custom asset/pipeline work is deferred; its sections below are future guidance.

The discovery ocean uses `src/game/OceanWorld.ts`, separate from the detailed island renderer described below. Each visible preview is a small smooth heightfield whose seeded outline combines stretching, curved lobes, and a cove. Its vertices blend sand into grass, with reusable tree geometry merged by material. The water shader evaluates the same profile around nearby islands for shallow water and foam. Warm lighting and shadow maps give the previews depth; no authored island content is loaded until a visit.

`src/game/ocean.ts` controls preview shape, scenery spacing, camera scale, address lookup, arrivals, and compass geometry. `showScenery` thins empty previews without changing permanent site IDs or hiding actual destinations. `OCEAN_HALF_HEIGHT` controls framing; `previewHeight` controls shoreline shape. Ocean water colors live in the ocean renderer's fragment shader and are separate from the editor water shader. A procedural boat follows the ocean camera target with independent bobbing.

Search resolves lightweight placed-island metadata. Compass projects the target into screen space and intersects its direction with an inset viewport rectangle; the UI pulses there while the island is offscreen. Jump uses a nearby water offset in the same region. Fresh arrivals use that same offset around a random valid placed island, while same-session returns preserve the camera. Neither search nor scenery generation changes a saved address.

Ocean navigation now uses a functional smaller boat: continuous WASD/arrows or hold-to-steer input moves its world position at a frame-independent speed. The camera follows that position. Ocean drag/pan and boat bobbing are removed; the hull only turns toward actual movement. Cached dry-terrain bounding boxes are expanded for the hull, and a local visibility graph routes the boat around their corners. Swept segment tests keep each movement step out of land. The shader draws a soft ripple/trail beneath the hull. See [Ocean tuning](OCEAN_TUNING.md) for safe spacing/speed/size settings and the distinction between scenery presentation and permanent geography. Camera pan/orbit descriptions below refer to the island view, whose controls are unchanged.

## The big picture

The island is a real 3D scene viewed through an orthographic camera. Its depth comes from geometry and lighting, even though the presentation feels like an illustrated map. Trees, houses, flags, and the ground are meshes. The buttons, forms, and note-reading panels are ordinary browser interface elements layered above the canvas.

We currently use four main tools:

| Tool | Job |
| --- | --- |
| TypeScript | Describes our data and implements game/editor behavior; types help catch mistakes during development. |
| Three.js | Gives us cameras, meshes, materials, lighting, raycasting, and a WebGL renderer. |
| React | Builds toolbars, templates, text forms, dialogs, settings, and save-status UI. |
| Vite | Serves the app during development, updates it when files change, and bundles production files. |

Three.js is the rendering foundation. Our brush rules, templates, history, and saving are code we wrote around it.

```mermaid
flowchart LR
  UI[React interface] -->|tool choices and text edits| DOC[Island document]
  INPUT[Canvas pointer input] -->|raycast and brush edits| DOC
  DOC --> WORLD[Three.js world]
  WORLD --> GPU[WebGL canvas]
  DOC --> SAVE[Browser local storage or JSON backup]
  SAVE -->|load and validate| DOC
```

## Starting and developing the app

Run `npm install` once to install the pinned libraries. Then run `npm run dev` and open the localhost URL it prints.

`index.html` loads `src/main.tsx`, which mounts the React `App`. The app tries to read a saved island from browser storage. If there is no save, it prepares an underwater canvas and shows the name/template chooser. Selecting a template builds the starting island document.

`App` is now the routing/storage shell. It mounts either the ocean or the extracted `IslandEditor`. Inside a React effect, `IslandEditor` creates a `World` instance in its canvas container. `World` creates the Three.js renderer, scene, camera, terrain, water, decorations, story markers, lighting, and event listeners. It starts a `requestAnimationFrame` loop to draw the scene. The ocean uses its own `OceanWorld` while active; the previous scene is disposed when switching.

Vite's development server uses hot updates, so editing source normally updates the browser without manually building the app. It may reload or recreate parts of the scene. Export an island backup before experimenting, especially when changing templates or saved-data formats.

`npm run build` checks TypeScript and produces a deployable `dist/` folder. A production host can serve that folder; it does not need the Vite development process. Shared online islands will additionally need backend services we have not implemented yet.

`npm run dev:lan` deliberately exposes the development server on the local network, using port 5174. The user requested that the LAN process be stopped after mobile testing. It should stay stopped unless requested again; the desktop localhost server can remain running.

## The island is a document, not a screenshot

The important source is [island.ts](../src/game/island.ts). An island document contains:

- Its schema version, name, author/signature, and creator note.
- A template identifier, plus the actual current terrain values.
- Height values and grass/sand blend values.
- Decorations with stable IDs, kinds, positions, rotations, and scales.
- Up to five story points with positions, titles, and text.

The renderer reconstructs a scene from that data. The saved document does not contain thousands of separate rendered frames or an exported 3D scene. This separation will let us store player creations online later and load their full designs only when visiting.

The current grid is **97 × 97 points** over a **36-unit square**. That is 9,409 vertices and 18,432 ground triangles, with a 0.375-unit distance between neighboring points. Coordinates X and Z run across the ground; Y is height. The ocean level is `SEA = 0.12`.

An array entry is found with `index = row * GRID + column`. `sample()` blends neighboring entries to get a height at an arbitrary X/Z position. That is how a placed tree rests on the terrain rather than floating at a fixed height.

## How terrain painting works

The initial terrain is a plane split into a grid. We rotate that plane to lie horizontally, then move its vertices upward or downward using the document's height array.

Each brush stroke visits points within the brush radius. Its influence fades toward the boundary using a smooth falloff:

```text
distance = distance_from_brush_center / brush_radius
influence = (1 - distance²)² × strength
```

Points outside the radius do not change. The result is a soft transition instead of a hard circular stamp. Long pointer movements are filled with intermediate brush samples so quick strokes do not leave disconnected dots.

| Brush | What changes |
| --- | --- |
| Grow land | Raises height values; newly raised interiors can become grassy. |
| Carve land | Lowers height values; when terrain falls below the sea, water covers it. |
| Paint grass | Increases the grass blend value. |
| Paint sand | Decreases the grass blend value. |
| Soften | Blends heights toward their neighboring values. |

After a stroke update, the renderer refreshes vertex positions, colors, and surface normals. Normals describe which direction a surface faces; updating them lets the light respond to the newly shaped slope.

Grass is currently blended vertex color, not a detailed grass texture or thousands of grass blades. Sand and grass colors interpolate across triangles, with small procedural variations and an elevation-based sandy shoreline.

There is one deliberate protection rule: carving or smoothing preserves a small patch under decorations and story points. Remove the placed item first if you want to erase its land. The outside grid boundary stays underwater.

This representation is called a **heightfield**: there is one terrain height for each X/Z location. It is suitable for gentle hills, shores, and islands. It cannot directly represent caves, overhangs, or two layers of terrain at the same horizontal location.

## How the ocean works

The water is a large flat plane with a custom shader in [World.ts](../src/game/World.ts).

A shader is code executed by the graphics processor. Ours uses world position and time to calculate water colors, moving patterns, small glints, and shoreline ripples for each visible water pixel.

We upload the terrain height array as a small data texture. The water shader samples it to estimate shallow areas and where the land meets the sea. When a brush changes the shore, the texture is updated too, so the water appearance follows the edit.

The present waves are animated shading patterns. The ocean surface itself is flat: there is no fluid simulation, physical wave displacement, or true reflected scene in this prototype. Boat bobbing is a separate animation. These choices keep the system relatively simple while providing a sense of motion.

## How clicking reaches the 3D island

A touch or mouse event gives a 2D screen position. Three.js's `Raycaster` projects a ray from that screen position through the camera into the world.

If the ray hits visible terrain, we get a 3D point for the brush or placement action. Otherwise, we intersect a mathematical plane at sea level, allowing land to be raised from water. Story markers have their own clickable meshes.

Camera gestures and editing gestures are separate. Space + drag, middle-drag, or left-drag with the Pan tool pan the view. The Orbit tool turns a horizontal drag into camera rotation; right-drag in Pan mode also orbits. Pinching zooms. When a second touch arrives, provisional single-finger painting is rolled back so a pinch does not accidentally modify terrain or create an undo step.

## How orthographic viewing and the new rotation work

Perspective cameras make distant objects look smaller. Our orthographic camera keeps their size independent of distance; this gives the island its miniature/map-like appearance. Zoom changes the width of the visible world rather than moving the camera closer.

Camera math now lives in [camera.ts](../src/game/camera.ts). The island's front is defined as **+Z**. The Orbit tool controls a horizontal orbit limited to **45° either side of the default view**, or 90° total. This narrower arc sits entirely in front of the island. The earlier 180° slider was removed at the user's request.

Horizontal pointer movement changes the target angle by 0.3 degrees per pixel, with the result clamped to the permitted arc. Vertical movement does not change the angle. Right-drag in Pan mode uses the same orbit behavior, and the dedicated Orbit tool supports one-finger horizontal dragging on touch screens. Space + drag still temporarily pans. Camera tools also work in visit mode without switching back to editing.

The camera's position relative to its look-at target follows:

```text
x = sin(angle) × horizontal_radius
y = fixed_height
z = cos(angle) × horizontal_radius
```

Both the radius and height remain constant. The camera looks toward the same target with world-up fixed to Y. That means its elevation angle stays fixed and there is no roll. We do not enable free pitch or roll controls. The camera's Euler representation may involve several numbers internally; the available user motion is strictly a yaw orbit.

The default framing preserves the original `(23, 31, 34)` offset, approximately a 34° horizontal angle. The allowed absolute world angles are therefore approximately −11° through +79°, centered on that default. Reset restores that view. Moving the camera does not rotate saved island objects or change their X/Z coordinates. Decorations keep their own independent placement rotation.

Vertical panning is inverted from the original prototype. Pan movement is calculated in the current camera's horizontal basis, so its direction remains consistent as the viewing angle changes. The orbit is eased unless reduced motion is enabled. View settings currently reset on reload; they are not part of the authored island document.

## Where the houses and trees come from

All current decorations are procedural code in [models.ts](../src/game/models.ts), not downloaded assets or AI-generated pictures.

A tree combines a cylindrical trunk with several round canopy meshes. A cottage uses boxes, an extruded triangular roof, and small window/door meshes. The lighthouse uses tapered cylinders and a roof. A group keeps each object's parts together so its position, scale, and rotation can be changed as one decoration.

`MeshStandardMaterial` gives those pieces color and a response to light. Materials are cached by color. The current objects are prototypes; their geometry and construction can be redesigned without changing the core painting system.

## Why lighting changes the whole appearance

The scene uses a hemisphere light to provide ambient sky/ground illumination and a warm directional light as the sun. The sun casts shadow maps. Terrain and model normals determine how their surfaces face that light.

The renderer also uses tone mapping and exposure to fit the rendered light into screen colors. Therefore, a material's hexadecimal color will not necessarily look exactly like the same color in a CSS box. Lighting, exposure, surface orientation, and shadows affect it.

The water uses a custom shader, so changes to standard-material lighting do not automatically affect it in the same way. Its palette may need separate adjustment. Distance fog is configured in the scene, but the custom water shader currently does not include Three.js fog calculations. Do not expect a fog change alone to recolor the entire ocean.

## How React and the frame loop share work

React handles decisions and interface changes; it does not rerender every blade of scenery on every animation frame. `World` runs the high-frequency scene updates directly.

`App` keeps a reference to the current document so canvas callbacks can edit its current terrain arrays. Completed actions notify the UI and saving system. Text/object changes update React state and tell the world to refresh. This is an intentionally small prototype architecture, not a requirement that all future systems share mutable state.

Animations use elapsed time: canopy sway, boat bobbing, water patterns, and birds. Zoom/orbit use time-based easing toward their target values. Reduced motion stops the ambient movement and removes the camera easing.

Scene cleanup removes listeners and releases geometries, textures, materials, shadow resources, and the renderer. GPU resources need explicit disposal; removing a mesh from a scene is not by itself enough to release its graphics memory.

## Undo, saving, and recovery

At the start of a stroke we take a document snapshot. At the end it becomes one undo checkpoint, regardless of how many points were edited. Canceling a provisional touch stroke does not commit that checkpoint. History holds up to 35 previous snapshots; editing after an undo clears the old redo branch.

Each creation is saved to IndexedDB after about 650 milliseconds without another completed edit. A temporary synchronous localStorage journal covers unacknowledged changes during interruption; the original prototype's storage key is retained only for migration. Saving the last pending action is also attempted when the page is hidden or left. Export downloads the authored document as JSON. Import checks schema version, dimensions, finite values, counts, text limits, and placements before replacing the current draft. It does not change the snapshot placed in the local sea until Update in local sea.

There is no server database yet. Browser storage belongs to a particular origin and browser. `localhost:5173`, a LAN IP on port 5174, and your phone are separate places for saves. Export/Import moves a creation between them. Neither a local object ID nor local storage proves online ownership.

## How to change the art

Most appearance changes do not require changing brush logic. Start with the smallest relevant part and compare the result yourself.

| Desired change | Where to begin |
| --- | --- |
| Sand and grass colors | `World.ts` → `updateTerrain()`; look for the sand/grass colors. |
| Ocean palette, glints, foam, ripple speed | `World.ts` → water fragment shader. |
| Sun position, warmth, intensity, shadows | `World.ts` → scene setup in the constructor. |
| Overall brightness and tone response | `World.ts` → tone mapping and exposure. |
| Camera height, default angle, allowed arc | `camera.ts`; maintain the front-only constraint unless intentionally redesigning it. |
| Tree shape, roof design, flowers, lighthouse | `models.ts` → `makeDecoration()`. |
| Flag appearance and label | `models.ts` → `makeStoryMarker()`. |
| Template shape and starting layout | `island.ts` → `createIsland()`. |
| Brush behavior and strength | `island.ts` → `applyBrush()`; `World.ts` controls input sampling. |
| Brush names, tool categories, forms, interface copy | `features/island/IslandEditor.tsx`. |
| UI palette, type, spacing, panels, responsive layout | `styles.css`. |
| Story-point count and text limits | `island.ts` constants/validation and `IslandEditor.tsx` form limits. |

### Example: make the trees softer and warmer

In `models.ts`, find the `kind === 'tree'` branch. The canopy colors currently begin with:

```ts
const colors = ['#71975d', '#88a969', '#a2b77b'];
```

Try replacing them with a warmer/simpler family, then adjust canopy sphere sizes or positions. Color changes affect mood; silhouette changes affect the object's identity. Look at the result under the actual game lighting before changing the whole asset library.

### Example: change the coastline character

In `createIsland()`, the template computes a distance field and adds procedural variation. Its contour becomes the island shape. Increasing the variation can make the coast more irregular; changing the X/Z divisors stretches it. Changing the height conversion changes how steeply land rises from the water.

These changes affect newly generated templates. Existing saves already contain their edited height arrays, so they do not automatically adopt the new shape. Renderer palette/model changes, in contrast, can change how existing saved creations look without changing their authored data.

Do not casually change `GRID`, `SIZE`, coordinate conventions, or array ordering: they define the meaning of saved terrain. Such changes need a versioned migration or an explicit new-format workflow, not silent rejection or deletion of old creations.

### Example: add a new decoration

Adding a complete new placeable kind crosses several files:

1. Add its stable kind identifier to the type and `OBJECTS` list in `island.ts`.
2. Add the geometry/material construction in `makeDecoration()`.
3. Add a catalogue button in `features/island/IslandEditor.tsx`.
4. Decide its placement footprint and whether anchor protection needs a larger patch.
5. If it should appear in templates, add starting placements in `createIsland()`.
6. Check save/import validation, placement, undo, and restored rendering.

Keep identifiers stable after release. Renaming an object's displayed label is different from changing the saved kind used to reconstruct it.

### Moving toward custom art assets

We can replace a procedural decoration with a custom model later. A likely pipeline is Blender → GLB → Three.js `GLTFLoader`. This loader pipeline is not implemented yet. Define common scale, ground origin, front direction, material palette, and geometry budgets before importing a collection of assets. Reuse loaded geometry/materials rather than downloading and duplicating the same model for every tree.

Painterly textures, custom vegetation, stylized shading, or different water treatment are all possible extensions. The visual direction should be chosen through references and your review rather than by adding effects indiscriminately.

## How to direct design changes without needing to code everything

Describe the desired feeling and the observable change. For example:

> Keep the current controls and saved terrain. Make this a warmer coastal village: cream houses, muted terracotta roofs, rounded olive trees, and slightly less cyan water. Change the palette and one tree/cottage first so I can review them before we update every object.

For a new mechanic, describe a concrete visit:

> Clicking this mailbox should open the island guestbook. Visitors can read messages; writing is separate. The owner can close the guestbook. For now, prototype it locally rather than implying it is already public.

Choose one representative scene and compare changes there. Export a backup, change one related group of variables, inspect desktop and phone, and keep or revise the result. We can then record accepted changes in the art and decision notes.

## Current limits and next engineering work

The repeated objects are not yet instanced, and terrain refresh currently updates the entire small grid during strokes. Shadow rendering is relatively expensive. Real-device profiling should guide optimization; passing headless behavior tests does not establish a mobile frame-rate target.

A deterministic local ocean, regional scenery, automatic nearby test addresses, and island discovery now exist. Shared online storage, accounts, secure server ownership, access permissions, guestbooks, and payments remain future work. They should connect to the island document model without making terrain editing depend on a network connection for every brush sample.

## Checks to use while developing

```powershell
npm test
npm run build
```

With the desktop dev server running:

```powershell
npm run check:browser
```

These validate data behavior, camera constraints, TypeScript, production bundling, and browser interactions. Browser checks do not take screenshots. Art quality and visual review remain with you.
