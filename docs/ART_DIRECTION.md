# Art direction

## Explicit reference history

The user loved Townscaper's exact style and feeling and Tiny Glade's beauty and dreamy atmosphere. Later they moved toward a simpler 2D direction and described the current target as WorldBox–Stardew Valley–A Short Hike-like graphics.

Keep the emotional qualities of the earlier references without assuming the game still needs 3D. These references do not form a finished art specification: they have different perspectives, resolutions, and asset languages.

## Current visual needs

Latest refinement: the Three.js prototype has real 3D terrain with orthographic projection. The user approved its initial appearance and requested horizontal orbit, then replaced the slider with a drag-based Orbit tool and a smaller arc. Current range is 45° either side of the original view (90° total), entirely front-facing. Elevation stays fixed, with no roll, rear orbit, or walking. Pan/zoom and object interactions remain. Terrain brushes blend/adapt to existing terrain rather than acting as rigid overlays. See `HOW_IT_WORKS.md` for an art-editing map of the source.

- Readable 2D top-down ocean at wide zoom levels.
- Procedural ocean silhouettes with appealing irregular shapes and restrained labels.
- A more detailed, painted/edited island view.
- Consistent terrain transitions between water, sand, grass, and rock.
- Decorations that feel like one world rather than unrelated packs.
- Calm ocean motion, birds, and a peaceful soundscape.
- A transition that communicates discovery of the real island, since the procedural preview may have a different shape.

## Proposed principles, pending visual tests

Soft, warm, organic, and alive without clutter. Atmosphere should come from palette, composition, animation, sound, and interaction timing together. Avoid relying on filters to make inconsistent assets look coherent.

Pixel art is a candidate, not a confirmed specification. If chosen, define a base resolution, tile size, sprite scale, palette, outline/shadow rules, and zoom/pixel-snapping behavior before producing a large asset library.

## Suggested art study

Create one small ocean composition and one detailed island using the same visual language. Compare a few treatments before committing. Include a shore, a tree, a small structure, water animation, labels, and a note interface. Judge readability on a phone as well as desktop.

The earlier 3D palette is reference material only: lagoon `#76C8D0`, deep water `#4D9FAF`, grass `#B9D7A0`, forest `#83AD75`, sand `#F0D9A7`, peach `#F3C7A8`, cream `#F1E8D2`, coral `#D99B9A`.

## Sound and motion proposals

Layer soft waves, wind, occasional birds, sparse music, and gentle interaction sounds. Offer separate music/ambience controls and require an intentional audio start. Keep transitions and ambient motion restrained; provide reduced-motion settings. Exact assets, licensing, and production tools remain undecided.
