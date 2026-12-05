# Manually creating Ocenia's assets

Status: future reference only. The user explicitly deferred custom assets, GLB loading/catalogue, and preview-pipeline work. Current procedural models are approved for continued main-game development; this workflow is not a prerequisite.

## The pipeline

Use **Blender for editable 3D source**, export **GLB** files for the game, and register them in an asset catalogue. Our approved camera can orbit, so visible objects should have real volume rather than rely on one flat picture. Existing code-made objects remain fallbacks while custom models are added.

Blender is an authoring environment; Three.js is the runtime renderer. The game does not execute the entire Blender scene. Its lighting, custom shaders, simulations, and node graphs do not automatically become working game features.

The GLB loader/catalogue is a planned foundation milestone, not already implemented. Three.js provides [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html) for importing the glTF format. We will build a small preview scene using the game's actual camera/light settings so the user can judge each asset before it enters the catalogue.

## Start with a small family

Make one leafy tree, one rock, one bench, one cottage, and one story marker. Establish their scale, colors, edges, and material response together. One excellent tree used with restrained variation is more valuable initially than twenty incompatible asset packs.

For the first beta, aim for a curated set of roughly 15–25 useful object kinds/variants, then adjust to actual authoring capacity. This is a scope recommendation, not a content promise. Terrain and water remain procedural; you do not need to model every island or every wave in Blender.

## Asset contract

These are proposed project conventions to establish before production exports:

| Property | Convention |
| --- | --- |
| Scale | 1 Blender unit exports as 1 game world unit. Existing island canvas is 36 units wide. |
| Ground origin | Root origin at the bottom-center contact point; ground is height zero. |
| Up/front | Blender uses Z-up; exported glTF uses Y-up. Model a recognizably front-facing asset toward Blender −Y and verify that its exported front faces game +Z. |
| Transforms | Apply object rotation/scale after final orientation; root export scale should be 1. Preserve the chosen base origin. |
| Materials | Simple named palette materials; normally metallic 0, high roughness. Begin with 1–3 material slots per asset. |
| Geometry | Intentional rounded silhouettes and clean shading; small bevels where they improve readable shape. Avoid invisible internal geometry. |
| Export | Selected asset collection/objects as a single GLB; omit authoring cameras, test lights, and reference objects. |
| Animation | Separate moving parts with stable names; export only intentional clips. Start with static assets. |
| Identity | Stable catalogue ID, independent of display name or versioned file URL. |

Blender's origin/axis setup is easy to misunderstand. The first export should include a clear asymmetric feature, such as a cottage door or bench back, so we can verify orientation instead of guessing. Save the resulting starter `.blend` file as the reference for later assets.

Useful scale references from the prototype: cottage footprint about 2 × 1.65 units, a leafy tree about 3 units tall, and a bench about 1.25 units wide. These are visual references, not an imposed realistic meter scale. Test in the actual scene before producing dozens of models.

## Your first tree, step by step

1. Start with a clean Blender scene. Add a cylinder for the trunk; use a small number of sides and give it a slight taper.
2. Add a few low-detail rounded canopy shapes. Overlap them to create one deliberate silhouette, with a little asymmetry. Avoid making every ball equally sized and evenly spaced.
3. Give the trunk one warm wood material and the canopy a small family of muted green materials. Use a simple Principled BSDF setup with high roughness and no metal response.
4. Choose smooth shading deliberately. Check that shadows and normals do not turn the canopy into an accidental faceted crystal or a shapeless blob. Add only as much geometry as the game-scale silhouette needs.
5. Put the trunk base on the ground plane. Set the root origin at that contact point. Name the root and canopy parts clearly, for example `tree_round_root` and `canopy`.
6. Apply rotation and scale, check size against the reference cottage/bench, and save the editable `.blend` file.
7. Export only the asset as `.glb`. Ensure the final evaluated mesh/modifiers are exported. Geometry Nodes instances, if used, need an evaluated export result the loader can understand; do not assume the live node system runs in the browser.
8. Load it in the planned game asset-preview scene. You inspect the shape from the allowed camera arc, its size, colors, ground contact, and shadows. We check file size, geometry/material counts, loader errors, and memory behavior.
9. Iterate in Blender and re-export. Keep the source and export together in version history.

The same process works for a cottage: simple body, readable roof, door/windows, modest bevels, and carefully chosen proportions. Tiny details invisible at normal zoom cost time and rendering resources without adding much value.

## Materials and texture painting

For our current miniature appearance, start with flat palette materials and real lighting. Do not begin by making large realistic texture sets.

If an object needs hand-painted details, UV unwrap it and paint a texture in Blender's Texture Paint workspace or a painting tool you already use. Reimport that image into the material and export it with the model. A 256–512 pixel texture can be a useful first test for a small prop; reserve larger images for an actual visible need. These are starting budgets to test, not universal quality rules.

Do not assume a complex Blender material exports intact. Export-friendly material channels and image textures are safer; procedural patterns can be baked into images, or recreated deliberately in a Three.js shader. The game's renderer determines the final result. A beautiful Blender screenshot is a reference, not proof that the asset will look identical in the game.

For foliage, test simple solid forms first. Layered transparent leaf cards can introduce overdraw, sorting, and shadow issues, particularly on phones. They can be added later if the desired art requires them.

## Initial resource budgets

Use these as review starting points, not inflexible restrictions:

- Small repeated prop/tree: roughly 300–1,500 triangles.
- Cottage or landmark: roughly 1,500–5,000 triangles where its silhouette justifies them.
- Most small assets: comfortably below a few hundred KB per GLB, preferably less without textures.
- Prefer shared materials/textures and small material counts. Each additional material/mesh can increase draw calls; triangle count alone is not a performance budget.
- Plan to instance repeated static geometry and remove distant small details. A small asset repeated 200 times must be judged as a group.

Profile the combined island on an actual target phone. A slightly larger single landmark may be cheaper than hundreds of transparent flowers. High-resolution shadows and water/effects consume part of the same frame budget.

## Files and catalogue entries

Proposed layout:

```text
art/
  source/
    trees/tree-round.blend
    buildings/cottage.blend
  references/
  exports/README.md
public/assets/models/
  tree-round.v1.glb
  cottage.v1.glb
src/assets/
  catalog.ts
```

This layout is planned, not created yet. Large binary sources may later use Git LFS or a separate backed-up art repository. Runtime exports should be versioned/cacheable; do not overwrite a published URL with a different file and expect every browser to refresh it immediately.

An asset manifest entry should include stable kind/ID, file URL, display name, category, default scale, footprint, placement rules, shadow behavior, version, and optional animation names. Decoration saves store the stable ID and placement, not a copy of the GLB per island. Changing an export URL is then a catalogue update rather than a rewrite of every player's save.

On loading, keep shared source geometry/materials in an asset manager and clone or instance appropriately. The prototype's current cleanup disposes model geometry when rebuilding a scene; that must be adapted before models share resources, or one island could dispose geometry still used elsewhere. Asset loading and lifecycle tests are part of the first foundation milestone.

## What you can design manually besides models

| Content | How to author it |
| --- | --- |
| Island starting templates | Paint in our editor and later save a curated template document; template-library export is planned. Avoid hand-editing thousands of heights. |
| Trees, buildings, boats, markers, props | Blender → GLB pipeline. |
| Icons and interface layouts | Vector/design tool if desired, then SVG/CSS/React implementation. |
| Palette and mood | Reference board, color swatches, one representative in-game scene. |
| Special exploration encounters | Design the story/location first, then combine authored assets and game behavior. |
| Music and ambience | Original or properly licensed audio exports, with source/license records. |

Gameplay behavior stays in the game code. Modeling a mailbox does not automatically create a working guestbook; the catalogue needs its interaction type and the feature needs UI/data/access rules. Likewise, painting an island template does not create a new geographical slot unless the world system assigns it one.

## Our collaboration loop

You choose references, model/design assets, and judge the visuals. I maintain the integration, terrain/placement rules, catalogue, data compatibility, and functional checks. Bring the `.glb` and preferably its `.blend` source into the repo's agreed art folder; we test one representative asset before multiplying the work.

The most useful first manual asset is **one tree or one cottage**, followed by a shared reference scene. We can continue building geography and persistence while that small art family develops.
