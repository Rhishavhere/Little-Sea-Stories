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
