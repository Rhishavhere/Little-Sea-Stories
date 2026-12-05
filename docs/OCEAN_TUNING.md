# Ocean spacing and boat controls

## Tune the feel manually

Edit `src/game/oceanSettings.ts` while `npm run dev` is running. Vite reloads the game after saving. Reloading starts a new random arrival, so use Search to jump back to the same island when comparing settings.

| Setting | Current value | What to change |
| --- | --- | --- |
| `SCENERY_SPACING` | `38` | Minimum distance between visible empty scenery centers. Lower reveals more nearby islands; higher creates longer stretches of water. Try 30, 34, 38, or 44. Previous build used 55. |
| `BOAT_SPEED` | `7.5` | World units per second. Try 6 for slower travel or 9 for quicker discoveries. Does not change with zoom; diagonals are normalized. |
| `BOAT_SCALE` | `0.62` | Boat model size. Lower makes it smaller. |
| `BOAT_CLEARANCE` | `1.3` | Hull clearance beyond island bounds. Increase if you enlarge the boat; decrease slightly for closer passes. |
| `STEER_LOOKAHEAD` | `22` | Distance ahead used by obstacle steering. Larger anticipates islands earlier. |
| `HOLD_TO_SAIL_MS` | `240` | Delay before a pointer hold begins sailing. A quicker tap still visits an island. |
| `STEER_DEAD_ZONE` | `18` | Pixels around screen center where a hold does not move the boat. |

`SCENERY_SPACING` chooses which empty candidate sites are shown; it does not physically move any saved island. Real placed islands are always shown, so a populated neighborhood can have closer neighbors than this setting. It also cannot manufacture real player stories: until online publishing exists, only samples and locally placed creations contain visitable content.

For framing, `OCEAN_HALF_HEIGHT` near the top of `src/game/ocean.ts` is currently `19`. Higher shows a wider area and more islands; lower brings the camera closer. Wheel/pinch still zooms within the allowed range.

Avoid changing `CELL_SIZE`, `WORLD_SEED`, `WORLD_VERSION`, or the formulas in `siteAt` to tune presentation. Those define permanent geographic positions and address eligibility, so changing them needs an explicit world migration. `SCENERY_SPACING`, speed, and framing are safe ways to tune this build without relocating placed islands.

## How sailing works

- Hold WASD or the arrow keys to sail continuously. W/up moves toward the top of the screen. Release stops immediately. The camera follows the boat, keeping it centered.
- On desktop or phone, press and hold on the sea in the desired direction. Move the held pointer to change course. Release stops. This is directional steering, not click-to-travel autopilot; there is no drag/pan navigation.
- Quick clicks/taps still select real islands. Holding over an island steers instead of entering it on release. Two-finger pinch zooms without steering; lift and press again to resume sailing.
- The smaller boat turns directly toward its actual movement direction. There is no bobbing, rolling, rowing, or acceleration animation. Its water shader adds a soft ripple and faint moving trail. Reduced-motion preference freezes ambient ripple animation but does not disable controls.
- Search and My islands pause movement; typing cannot sail. Lost focus, hidden tabs, pointer cancellation, and key releases clear steering.

Each streamed island has a dry-terrain axis-aligned bounding box expanded for the hull. A short visibility-graph route chooses a path around its corners instead of letting the boat pass through land. Swept segment checks prevent crossing the box during a long frame. These are deliberately conservative rectangular bounds, not detailed shoreline physics. Only rendered islands obstruct the boat; invisible candidate sites do not.

Navigation math is in `src/game/oceanNavigation.ts`; input, boat heading, camera following, and wave uniforms are in `src/game/OceanWorld.ts`. Domain and browser checks cover steering, stops, collision avoidance, touch input, and the existing editor/discovery loop. Visual feel is reviewed by the user.
