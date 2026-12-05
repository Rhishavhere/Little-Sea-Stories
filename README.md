# Codename Ocenia

A peaceful ocean of player-created islands: little places to build, share, discover, and leave something behind.

Project status: local island-editor prototype accepted by the user; planning the shared main game and beta. The repository name is a working codename, not an approved release title.

## Run locally

Requires Node.js 22.14 or newer.

```powershell
npm install
npm run dev
```

Open the local address printed by Vite (normally http://127.0.0.1:5173/). Choose a name and starting shore, then shape terrain, add decorations, and place stories. “Visit your island” switches to reading mode.

For a phone on the same Wi-Fi, run `npm run dev:lan` and open the **Network** address Vite prints (port 5174). Keep the computer/server running. Browser-local saves are separate for each device and address; use Export/Import to move an island between them.

Use the Pan tool or Space + drag to pan; wheel/pinch to zoom. Use the Orbit tool and drag horizontally to turn the view, or right-drag while in Pan mode. Ctrl/Command Z undoes, Ctrl/Command Shift Z redoes. R rotates the next decoration. Help in the top bar lists controls.

Orbit is limited to 45° either side of the original view (90° total). Height and tilt stay fixed; it cannot orbit behind the island. “Center island” resets pan, zoom, and angle. Vertical panning is inverted from the first prototype. There is no rotation slider.

This prototype saves only in the current browser. Use Settings → Export island to keep a backup. Importing a backup or choosing a new template replaces the canvas and can be undone. There is no online publishing or account recovery yet.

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

These documents summarize a supplied ChatGPT conversation. User requirements, assistant proposals, and open questions are distinguished. Suggestions in that conversation are not automatically approved requirements.
