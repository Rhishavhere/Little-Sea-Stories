# First prototype: shaping a personal island

## Purpose

Test whether a small, fixed-camera island can look inviting and feel pleasant to edit. This is a local experience prototype, not the online world or a release candidate. The user has explicitly authorized implementation and confirmed browser delivery. The first implementation uses direct Three.js, React, TypeScript, and Vite; see `IMPLEMENTATION.md`. All visual review belongs to the user.

## Scene

One bounded island template surrounded by calm animated water, viewed with an orthographic camera. Pan and zoom, no walking. Following user review, the Orbit tool allows horizontal rotation within 45° either side of the default view (90° total). Elevation/tilt stay fixed with no roll or rear orbit. Right-drag in Pan mode also orbits. Slight 3D terrain depth, soft lighting, and a coherent restrained palette. Art is provisional; a large asset library is unnecessary.

## Interaction scope

- Add and remove land with a soft-edged brush.
- Paint grass and sand with adaptive transitions.
- Smooth terrain/edges.
- Place a small selection of simple decorations, including a tree.
- Undo/redo edits, including an entire brush stroke as one action.
- Separate camera gestures from painting so navigating cannot accidentally alter the island.
- Preview a creator note and up to five storytelling points; verify that reading and editing are distinct interactions.
- Save/reload a versioned local snapshot so authored content survives a reload on the same browser. This is not ownership recovery or online persistence.

Implement terrain interaction first; storytelling and local persistence follow once brush behavior is credible. Keep tasks small and independently reviewable.

## Questions this must answer

1. Do edits blend with existing terrain instead of looking like pasted shapes?
2. Does the coast stay attractive after adding and removing land?
3. Are camera and brush controls comfortable and unambiguous?
4. What happens to decorations/points when their supporting land is removed? Pick and communicate an explicit rule before implementing deletion.
5. Does the scene retain its appeal after ordinary, imperfect player edits?
6. Can the actual target devices render and edit it responsively?

## Explicitly outside this test

Accounts, payment processing, regional geography, noise-driven slot placement, boats and long-distance travel, public discovery, online guestbooks, multiplayer, elaborate buildings, cliffs/overhangs, weather, and a large decoration catalogue.

These features remain part of wider planning where applicable; they are unnecessary to answer the terrain feasibility question.

## Before implementation

Delivery is confirmed as browser-based. The initial implementation uses direct Three.js with React UI. Island scale and camera framing remain provisional prototype parameters.

## Review and exit

Run build, behavior, editing/undo/local round-trip checks. The user explicitly owns visual inspection and feel/art feedback; do not take screenshots or substitute an automated visual judgment. Target-device performance testing remains necessary. The terrain approach becomes a foundation only after review; use a simpler 2D approach if the test demonstrates a material advantage. No fixed delivery deadline or performance result is promised.
