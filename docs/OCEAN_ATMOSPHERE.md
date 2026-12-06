# Ocean art and sound pass

## Reference and direction

The user requested a more vibrant, satisfying discovery ocean and explicitly asked for inspection of the inspiration folder. The reference is `inspos/ocean1.jpg`: broad blue/teal/green water blends, translucent-looking reef shelves, small fish silhouettes, broken sunlight glints, and a white boat wake. It guides the mood and layering; the game does not embed or redistribute that image as an asset.

Implemented with existing Three.js and original procedural geometry/shaders/audio. No new packages, asset pipeline, external recordings, or cloud services were introduced. The user reviews the result visually and by listening; automated checks do not take screenshots or establish artistic quality.

## Water and living detail

- `src/game/oceanWater.ts` holds the water shader. Palette uniforms `uDeep`, `uBlue`, `uLagoon`, and `uShallow` use Three.js colors so the final sRGB conversion stays consistent. Large world-space noise fields blend depth colors; smaller fields add variation.
- Soft reef shelves, recessed edges, scattered seabed marks, and grass silhouettes are shaded into the surface. Warped moving caustics, broken small glints, and a broad translucent-looking sunlight glaze add layers of light. This is a stylized depth illusion, not a transparent physical ocean or actual reflected scene.
- The shared preview height profile still drives shallow-water color and two soft advancing shoreline bands. Far-off island profiles are skipped in the fragment loop to limit cost.
- `src/game/OceanLife.ts` now manages a configurable pool of at most two gulls by default, with 24–42 seconds between new flights. Every flight begins outside the viewport at the bird's actual altitude; fixed world-space velocity prevents zoom/resize from repositioning or accelerating active birds. `gullFlight.ts` contains this projection/trajectory logic. Birds retire offscreen. Fish schools use one instanced mesh, stable world cells, slow swimming, and subdued transparent silhouettes above the water surface. They are hidden where the visible island terrain would cover them. Fish and gull visibility are configurable independently.
- `src/game/OceanWake.ts` draws two translucent foam ribbons using up to 64 recent positions. They follow the actual curved route, widen, and fade for 4.5 seconds after sailing stops. Jumping resets the history, preventing a wake across teleport distances. Reduced-motion mode disables animated wake history and freezes environmental animation; sailing still works.

## Island previews

`src/game/OceanWorld.ts` keeps the existing seeded shapes, site coordinates, and collision bounds. The art pass changes the dressing: richer grass blends, creamy beaches, multi-lobed leafy trees, some layered conifers, small flower patches, and shore rocks. Geometry remains merged by material within streamed chunks. Foliage has a small shader wind offset; warm directional lighting, softer ambient fill, and shadows provide depth.

These are discovery previews, not copies of the user's actual island design. Only visiting loads the saved authored island. Noise/site allocation, manual spacing/speed/scale/lookahead settings, boat controls, and saved documents remain unchanged.

Visitable islands are identified by a small wooden dock and flag at the front beach. They have no default ownership ring. Only an explicit search target (compass or neighborhood jump) is highlighted, and clearing the target removes the ring. Fresh arrivals, shuffle travel, and local placements do not auto-highlight. The dock itself is clickable; scenery gets no identity marker.

Preview inclination is now consistent: the old rotated elliptical flattening is removed, and a shared height/radius ratio controls relief. All previews already share one orthographic camera; shape anisotropy and varying relief had made some look as if they used another camera angle. Coastline noise still varies outlines, and water/collision calculations use the same updated profile.

## Sound

Use **Sound off** in the ocean footer to enable audio. The volume slider appears when enabled, and its level is remembered on this browser. Sound does not autoplay when entering or re-entering the ocean.

`src/game/OceanAudio.ts` uses Web Audio to synthesize:

- Layered filtered surf noise with slow, unequal swells.
- Occasional stereo gull-like calls, triggered by nearby rendered flights.
- Gentle rowing splashes and low wooden creaks while moving.
- Short soft tap tones, with a slightly fuller note for island interaction.

These are original synthesized approximations, not field recordings. Master gain controls every layer. Muting suspends the context; re-enabling reuses it. Hidden tabs suspend playback, and scene cleanup fades the ocean then closes its context after a short docking-click tail. Audio failure leaves sailing available and shows a small status message. The separate island editor's existing optional audio remains independent.

## Checks and tuning

`npm test` includes wake history, fade, jump-reset, and reduced-motion checks alongside existing navigation/storage tests. `npm run check:browser` checks no autoplay, explicit enable, mute/resume without duplicate engines, remembered volume, sound cleanup on visits, wake emission, and the full keyboard/touch create-and-visit loop. Phone taps use physical event timestamps so a rendering delay does not lengthen a quick tap into a hold. Visual and audio assessment remains with the user; real-device frame rate has not been measured.

Tune navigation and art in `oceanSettings.ts`: wildlife toggles/timing, water colors/saturation, wave speed/scale/distortion, shore waves, caustics/glaze/reef strength, boat ripples, foam lifetime/spread/opacity, and preview relief. OCEAN_TUNING.md lists the controls. More involved shader changes remain in `oceanWater.ts`, island dressing in `OceanWorld.ts`, and audio gains/envelopes in `OceanAudio.ts`. Keep naturalistic sound replacement or a broader art asset pipeline as a separate future task.
