# Little Sea Stories

A peaceful ocean of player-created islands: little places to build, share, discover, and leave something behind.

Project status: the local ocean and island-editor loop is playable. Explore procedural neighborhoods, visit sample stories, create multiple islands, and place them at nearby automatic addresses. **Everything currently stays on this device; online publishing/accounts are not implemented yet.**

## Run locally

Requires Node.js 22.14 or newer.

```powershell
npm install
npm run dev
```

Open the local address printed by Vite (normally http://127.0.0.1:5173/). The sea is the home screen.

1. A small wooden dock and flag identify each visitable island. Hover to see its title/author; click to visit. On touch, tap the island and use its visit card. Quiet procedural shores are scenery and cannot be claimed. Only the currently searched destination gets a highlight ring.
2. Use **Create an island**, choose a name/template, and build. Drafts autosave locally; **My islands** lets you resume each one independently.
3. Use **Place in local sea** to give a creation an automatic nearby address and a visitable local snapshot. This does not publish it online or create an account.
4. Visit your island from the sea, then choose **Edit island** to return to its draft. Draft edits affect the sea copy only when you choose **Update in local sea**.
5. **Return to the sea** restores your ocean position. A fresh game entry starts near a randomly selected placed story; **Find another story** takes you near another one. Hold **WASD / arrows** or **press and hold toward a direction** to sail. The camera follows the smaller boat, which steers around island bounds. Ocean dragging/panning is removed; quick island taps and wheel/pinch zoom remain.
6. **Search islands** accepts an island ID, shared island link, or address. **Use compass** points toward it without moving you; **Jump to neighborhood** arrives in nearby waters. The target stays highlighted until cleared. Search currently covers this device's local sea only.
7. Use **Sound off** in the ocean footer to enable surf, occasional gull calls, rowing, and tap sounds; adjust the volume slider or mute again. Sound starts only after this explicit interaction. The new ocean art adds blended tropical water, reefs, fish, flying gulls, shoreline light, and a fading curved boat wake.
8. The bottom-left **Region view** map opens a pale paper-chart modal over the blurred ocean. Pan with mouse/touch, zoom with wheel/pinch, and locate your boat. The chart shows neighborhood names and density rather than individual islands. Zoom-out stays regional to preserve discovery; there is no whole-sea reveal. Fold it or press Escape to return without moving your boat.

For a phone on the same Wi-Fi, run `npm run dev:lan` and open the **Network** address Vite prints (port 5174). Keep the computer/server running. Browser-local saves are separate for each device and address; use Export/Import to move an island between them.

Use the Pan tool or Space + drag to pan; wheel/pinch to zoom. Use the Orbit tool and drag horizontally to turn the view, or right-drag while in Pan mode. Ctrl/Command Z undoes, Ctrl/Command Shift Z redoes. R rotates the next decoration. Help in the top bar lists controls.

Orbit is limited to 45° either side of the original view (90° total). Height and tilt stay fixed; it cannot orbit behind the island. “Center island” resets pan, zoom, and angle. Vertical panning is inverted from the first prototype. There is no rotation slider.

Islands are stored in IndexedDB, with a small temporary recovery journal for interrupted saves. The previous prototype's localStorage island is imported automatically without deleting the original. Use Settings → Export island for a design backup; Import replaces the current draft and can be undone. Exports preserve the design, not proof of ownership or the local sea's address catalogue.

## Checks

```powershell
npm test
npm run build
```

With the dev server running, `npm run check:browser` runs behavioral checks in installed Microsoft Edge. It takes no screenshots. The user handles visual review.

## Project memory

Start with [current context](docs/CONTEXT.md). It is the compact handoff for future sessions.

- [Vision and experience](docs/VISION_AND_EXPERIENCE.md)
- [Art direction](docs/ART_DIRECTION.md)
- [Storytelling and island identity](docs/STORYTELLING.md)
- [Discovery and coordinates](docs/DISCOVERY_AND_COORDINATES.md)
- [Technical direction and release path](docs/TECHNICAL_DIRECTION.md)
- [Decision log](docs/DECISIONS.md)
- [First prototype brief](docs/FIRST_PROTOTYPE.md)
- [Implementation status and limitations](docs/IMPLEMENTATION.md)
- [How it works and how to change the art](docs/HOW_IT_WORKS.md)
- [Main-game architecture and beta plan](docs/MAIN_GAME_PLAN.md)
- [Manual asset creation workflow](docs/ASSET_WORKFLOW.md)
- [Local sea milestone: behavior, files, and limits](docs/LOCAL_SEA_MILESTONE.md)
- [Ocean spacing, boat speed, and manual tuning](docs/OCEAN_TUNING.md)
- [Ocean art, wake, wildlife, and sound](docs/OCEAN_ATMOSPHERE.md)
- [Neighborhood grids, density math, addresses, and permanent scenery](docs/OCEAN_GEOGRAPHY.md)
- [Region View, map art, controls, and procedural naming](docs/REGION_VIEW.md)

These documents summarize a supplied ChatGPT conversation. User requirements, assistant proposals, and open questions are distinguished. Suggestions in that conversation are not automatically approved requirements.
