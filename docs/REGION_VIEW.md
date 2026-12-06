# Three views and the regional chart

## Accepted direction

The user defined three views:

| View | Experience |
| --- | --- |
| Region View | A pale, paper-framed regional map modal over the blurred ocean. Density washes, contours, region names/IDs, and the player's position; no individual islands. |
| Ocean View | The 3D discovery sea, boat navigation, procedural island previews, docks/flags, and destination search. |
| Island View | The actual authored island, creator note/story points, and the owner's local editor. |

The user explicitly rejected revealing the whole sea: it would weaken discovery. An initial whole-sea button was removed before handoff. The pale chart palette and border/frame are explicitly to be retained.

Frame clarification: the opened map has a visibly thicker pale paper frame, 14 px on desktop and 10 px on phones, with a fine inner ink rule. This applies to the modal itself, rather than only the small ocean map button.

Latest frame direction supersedes the straight rim: user supplied `inspos/map.jpg` and requested only its cut-paper border style, including both inner and outer cuts. The modal now uses independent stable irregular contours for its outer clip and inner frame opening, a pale paper SVG rim with sparse fibers, and a shadow that follows the cut silhouette. Frame geometry adapts to desktop/phone dimensions (roughly 20 px / 14 px inset before edge variation). The chart artwork, geography, and controls are unchanged. `ChartPaperFrame.tsx` and `paperCutGeometry.ts` own this decoration; the reference image is not embedded or distributed.

## Interaction and boundaries

The small map at Ocean View's bottom left opens Region View. It appears as a framed paper map with the existing ocean visible through a blurred backdrop. Drag with mouse or one finger to pan; wheel/pinch or +/- controls zoom. Arrow keys pan while the chart canvas has focus. Locate my boat recenters the chart. Fold map, Escape, or tapping the backdrop closes it. Keyboard focus stays within the modal.

The chart uses its own camera. Panning/zooming the map never moves the boat, changes the searched destination, or allocates an island. Closing restores the same ocean and camera, rather than creating a new arrival. The chart view persists while that Ocean component remains mounted; it is not saved into island data or IndexedDB. Leaving for an authored island and remounting Ocean may reset chart framing.

Zoom is deliberately local: half-height ranges from `REGION_SIZE × .65` to `REGION_SIZE × 3` (234–1,080 world units). It opens at half-height 900. Thus the widest normal chart shows several neighborhoods, not a global reveal. Pan centers share the prototype's ±50,000-unit travel bound. There is no whole-sea control or fit-world API. Navigation is independent of the boat, and this is not a fast-travel menu.

The modal has the native hash route `#/regions`, alongside `#/ocean` and `#/island/<id>`. Browser Back closes it naturally. A direct chart link or reload initializes the normal local world, then opens the chart. It does not create a second Three.js scene. While the chart is open, ocean inputs and 3D rendering pause; the last ocean frame remains behind the blur and enabled surf ambience continues. Returning resumes the existing renderer.

## Map art and data

`src/features/region/paintChart.ts` samples the same `densityAt` field used by ocean geography. A small offscreen canvas is enlarged with image smoothing for muted density washes; interpolated contours, faint region lines, pale paper grain, a compass ornament, and serif names give it a cartographic appearance. The legend describes quiet versus island-rich water, not ownership or online player counts.

Region labels correspond to the existing square address regions. The dense shapes are organic noise areas, not newly defined named clusters. Region IDs are shown below names because labels can repeat. Label sampling stays bounded at wide scales. The chart loads no authored terrain, individual island markers, notes, or additional server data.

## How names are generated today

`regionName(id)` in `src/game/ocean.ts` chooses from eight first words and six endings, using two seeded hashes of the region's X/Z coordinates. Every valid region ID can generate a name on demand; there is no finite stored list of region records.

The vocabulary is hardcoded; the assignment is procedural and deterministic. There are currently only 48 possible text combinations, so different region IDs may share a display name. The `rX_Z` identifier remains unique and stable. Do not describe these as infinitely unique names. A larger or versioned naming vocabulary is future work; changing existing labels also affects human-readable address strings, so handle that deliberately before release.

## Files and checks

Latest user-requested exception to the geography-only chart: the signed-in player's own published islands appear as small paper-colored flags at their real chart coordinates. Other users' individual islands, local drafts, and unpublished/hidden account islands are not added. Flags appear only inside the current chart viewport; there is no fit-all/whole-sea view. Hover/focus reveals the name, and clicking centers the chart on that island without changing zoom or boat position. Markers track pan/zoom/resize and account/publication changes. The paper frame and regional zoom cap remain unchanged.

My islands now offers Compass and Jump to neighborhood alongside Visit for published account islands. These resolve through the same public server search as normal discovery, including islands outside loaded neighborhoods. Compass does not move the boat; Jump arrives in nearby water and highlights the destination. The library closes after choosing navigation, and private/unpublished copies have no public navigation actions.

- `src/game/regionMap.ts`: independent chart projection, pan, anchored zoom, local zoom limits, and bounded label selection.
- `src/features/region/RegionChart.ts`: event-driven 2D canvas and pointer/pinch/wheel/keyboard controls; no perpetual animation loop.
- `src/features/region/RegionView.tsx`: modal, controls, focus handling, and bottom-left preview button.
- `src/features/region/region.css`: pale chart art, frame, blurred backdrop, and responsive sizing.
- `src/features/ocean/Ocean.tsx` / `src/App.tsx`: three-view routing and boat-preserving handoff.
- `tests/regionMap.test.mjs`: projection round-trips, independent pan, zoom anchoring, discovery zoom cap, bounds, and stable labels.
- `scripts/check-online-discovery.mjs`: verifies My islands compass/jump, owner-only published chart flags, chart-only centering, phone resize, boat preservation, and removal after unpublishing, using mocked Supabase. These checks, all 40 Node tests and the production build passed for this change.
- `scripts/check-local-game.mjs`: actual chart open/drag/zoom, modal/backdrop presence, absent whole-sea action, boat preservation, browser Back, phone pan/pinch, and direct chart routes, alongside existing game-loop checks.

The user owns visual review. Automated checks read runtime/DOM behavior without screenshots; they do not establish that the illustrated map meets the user's artistic expectations.
