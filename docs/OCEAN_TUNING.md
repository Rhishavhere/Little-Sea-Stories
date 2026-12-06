# Ocean spacing and boat controls

## Tune the feel manually

Edit `src/game/oceanSettings.ts` while `npm run dev` is running. Vite reloads the game after saving. Reloading starts a new random arrival, so use Search to jump back to the same island when comparing settings.

| Setting | Current value | What to change |
| --- | --- | --- |
| `SCENERY_SPACING` | `15` | User-tuned minimum scenery-center separation. Lower reveals more candidate islands; higher leaves more water. Below existing candidate spacing, all eligible scenery is shown. Previous builds used 55 and 38. |
| `BOAT_SPEED` | `10` | User-tuned world units per second. Lower slows travel. Does not change with zoom; diagonals are normalized. |
| `BOAT_TURN_RESPONSE` | `8` | Heading easing response. Lower gives slower, softer turns; higher makes them quicker. Turns take the shortest arc, including across the angle wraparound. |
| `BOAT_SCALE` | `0.7` | User-tuned boat model size. Lower makes it smaller. |
| `BOAT_CLEARANCE` | `1.3` | Hull clearance beyond island bounds. Increase if you enlarge the boat; decrease slightly for closer passes. |
| `STEER_LOOKAHEAD` | `12` | User-tuned distance ahead used by obstacle steering. Larger anticipates islands earlier. |
| `HOLD_TO_SAIL_MS` | `240` | Delay before a pointer hold begins sailing. A quicker tap still visits an island. |
| `STEER_DEAD_ZONE` | `18` | Pixels around screen center where a hold does not move the boat. |

`SCENERY_SPACING` chooses which empty candidate sites are shown; it does not physically move any saved island. Real placed islands are always shown, so a populated neighborhood can have closer neighbors than this setting. It also cannot manufacture real player stories: until online publishing exists, only samples and locally placed creations contain visitable content.

## Art, wildlife, and wave settings

All these controls now live in the same `src/game/oceanSettings.ts`. Edit the existing exports and save; no shader edits are needed for ordinary tuning.

| Setting | Default | Effect |
| --- | --- | --- |
| `FISH_ENABLED`, `FISH_OPACITY` | `true`, `.23` | Show/hide fish and adjust their underwater silhouette opacity. |
| `SEAGULLS_ENABLED` | `true` | Show/hide gull flights; off also prevents their flight-triggered calls. |
| `SEAGULL_MAX_ACTIVE` | `2` | Maximum simultaneous birds; supported pool limit is eight. |
| `SEAGULL_INITIAL_DELAY` | `6` | Seconds before the first bird spawns beyond the screen. |
| `SEAGULL_INTERVAL_MIN`, `SEAGULL_INTERVAL_MAX` | `24`, `42` | Seconds between new flights. Higher values make birds rarer. |
| `SEAGULL_SPEED`, `SEAGULL_SPAWN_MARGIN` | `3.2`, `4` | Fixed flight speed and offscreen margin in world units. Active flights keep their speed/path when zooming. |
| `WATER_SATURATION` | `1` | Water only: 0 is grayscale, 1 original, 1.2 richer, .8 softer. Island colors stay independent. |
| `WATER_*_COLOR` | Four hex colors | Deep, blue, lagoon, and shallow palette colors. |
| `WATER_ANIMATION_SPEED` | `1` | Overall water shading speed; 0 freezes it without stopping the boat, wildlife, or foam history. |
| `WAVE_SPATIAL_SCALE`, `WAVE_SPEED` | `1`, `1` | Surface glint spacing and motion; higher scale creates smaller ripples. |
| `WAVE_DISTORTION`, `WAVE_GLINT_STRENGTH` | `.65`, `1` | Wave bending and sparkle strength; 0 strength hides glints. |
| `SHORE_WAVE_AMPLITUDE`, `SHORE_WAVE_SPEED` | `.055`, `.7` | Shoreline band's sweep distance and speed. |
| `CAUSTICS_STRENGTH`, `GLAZE_STRENGTH`, `REEF_STRENGTH` | `1`, `.11`, `1` | Refraction patterns, broad sun glaze, and seabed shading. Set a strength to 0 to hide that effect. |
| `BOAT_RIPPLE_STRENGTH`, `BOAT_RIPPLE_FREQUENCY`, `BOAT_RIPPLE_SPEED` | `.16`, `10`, `1.6` | The small circular shading waves below the boat. |
| `BOAT_WAKE_ENABLED`, `BOAT_WAKE_OPACITY` | `true`, `.5` | Enable the world-space foam trail and adjust opacity. |
| `BOAT_WAKE_LIFETIME`, `BOAT_WAKE_SPREAD` | `4.5`, `.34` | Foam fade duration and sideways expansion rate. History remains bounded to 64 points. |
| `PREVIEW_HEIGHT_RATIO` | `.3` | Common preview height/radius ratio; affects every discovery island equally. |

All discovery previews use the same orthographic camera. Coastline noise may vary the outline, but the old randomly rotated elliptical flattening is removed and island relief scales consistently with radius, so previews do not imply different camera inclinations. New gulls are projected from outside the current viewport onto their own flight-height plane. Once spawned, their position/speed are world-space values and no longer depend on camera zoom or aspect ratio. They also retire offscreen instead of disappearing when a timer expires.

For framing, `OCEAN_HALF_HEIGHT` near the top of `src/game/ocean.ts` is currently `19`. Higher shows a wider area and more islands; lower brings the camera closer. Wheel/pinch still zooms within the allowed range.

Avoid changing `CELL_SIZE`, `WORLD_SEED`, `WORLD_VERSION`, or the formulas in `siteAt` to tune presentation. Those define permanent geographic positions and address eligibility, so changing them needs an explicit world migration. `SCENERY_SPACING`, speed, and framing are safe ways to tune this build without relocating placed islands.

## How sailing works

- Hold WASD or the arrow keys to sail continuously. W/up moves toward the top of the screen. Release stops immediately. The camera follows the boat, keeping it centered.
- On desktop or phone, press and hold on the sea in the desired direction. Move the held pointer to change course. Release stops. This is directional steering, not click-to-travel autopilot; there is no drag/pan navigation.
- Quick clicks/taps still select real islands. Holding over an island steers instead of entering it on release. Two-finger pinch zooms without steering; lift and press again to resume sailing.
- The smaller boat smoothly eases its heading toward its movement direction for keyboard steering, pointer steering, and obstacle detours. Collision-safe movement remains controlled by routing, so heading easing cannot curve the hull into land. There is no bobbing, rolling, rowing, or acceleration animation. Its water shader adds a soft ripple and faint moving trail. Reduced-motion preference freezes ambient ripples and snaps heading, without disabling controls.
- The steering cursor is a translucent white filled circle with a boat icon. Desktop uses a native SVG cursor; touch shows the same indicator at the held finger position after the hold threshold. Release, pinch, cancellation, or blur clears the touch indicator. Quick island hover still uses the normal pointer to signal visiting.
- Search and My islands pause movement; typing cannot sail. Lost focus, hidden tabs, pointer cancellation, and key releases clear steering.

Each streamed island has a dry-terrain axis-aligned bounding box expanded for the hull. A short visibility-graph route chooses a path around its corners instead of letting the boat pass through land. Swept segment checks prevent crossing the box during a long frame. These are deliberately conservative rectangular bounds, not detailed shoreline physics. Only rendered islands obstruct the boat; invisible candidate sites do not.

Navigation math is in `src/game/oceanNavigation.ts`; input, boat heading, camera following, and wave uniforms are in `src/game/OceanWorld.ts`. Domain and browser checks cover steering, stops, collision avoidance, touch input, and the existing editor/discovery loop. Visual feel is reviewed by the user.

The newer art/sound pass separates water shading into `oceanWater.ts`, route-following foam into `OceanWake.ts`, gulls/fish into `OceanLife.ts`, and synthesized sounds into `OceanAudio.ts`. See OCEAN_ATMOSPHERE.md for palette, wake, and audio tuning. It preserves your navigation settings and all permanent addresses.
