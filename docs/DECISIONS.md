# Decision log

Delivery platform is confirmed: browser game. The user accepted the direct Three.js/React/TypeScript/Vite prototype and requested main-game planning. MAIN_GAME_PLAN.md selects the technical baseline; Supabase backend and Cloudflare Pages hosting are planning recommendations, with no provisioning/spending authorization. Beta size, budget, and guest-account questions are pending.

This log distinguishes user direction from unapproved proposals. It summarizes the imported conversation rather than claiming a later approval.

| Item | Status | Basis |
| --- | --- | --- |
| Build toward a complete released game | User direction | Current request |
| Maintain Markdown project memory | User direction | Current request |
| Personal islands with designs, stories/notes, and visitor replies | User direction | Latest concept description |
| Two views: procedural discovery ocean and actual authored island | User direction | Latest concept description |
| 2D top-down references: WorldBox, Stardew Valley, A Short Hike | Current user direction | Replaces earlier exploration of 3D |
| Paintable island shapes/terrain and decorations | User direction | WorldBox-style brushes |
| Noise-controlled slot density with dense neighborhoods and sparse travel regions | Latest user direction | Sparse journeys now intentional; replaces blanket avoidance of empty stretches |
| Fresh ocean appearances and randomly assigned real destinations | Superseded historical direction | Latest user specifies fixed owned/free slots and travel between localities |
| Permanent slot addresses with fixed island assignments | Current user direction | Preserves neighbors and regional exploration |
| Permanent slots with changing silhouettes | Historical alternative | Latest direction uses fixed owned/free slots; procedural silhouette refresh semantics are separate |
| Empty claimable discovery islands | Now part of the latest user proposal | User subsequently introduced unowned sites in a density-driven growing settlement |
| One anonymous island; accounts for multiple/private islands | Earlier user direction, carry forward provisionally | Not withdrawn, not revisited in latest design |
| Townscaper/Tiny Glade-inspired 3D rendering | Historical alternative | User subsequently moved to 2D |
| Standalone island story game with NPCs | Historical alternative | User returned to shared user-created islands |
| Phaser/TypeScript/Supabase stack | Assistant proposal, unselected | No implementation decision |
| Island visits camera-only; ocean boat/pan control details | Partly decided | Island walking explicitly rejected; ocean travel controls still need a focused pass |
| Fresh discovery ocean plus stable ID/link | Alternative proposal, unaccepted | Retained as an option |
| Fixed coordinates with changing spawn locations | Compatible earlier proposal; exact spawn behavior open | Latest user favors frequent spawns in dense regions |
| Stable geography, selected departure neighborhoods, assisted long-distance travel | Current recommendation, unaccepted | Addresses discovery quality, continuity, and distant friends |
| Radial settlement growth | Superseded | User replaced radial gradient with a noise field controlling slot density |
| Free slot begins on calm water, then name/template chooser before editing | Latest user direction | Replaces fully blank editor; claim precedes building, precise claim step open |
| Sparse waters contain future surprises/easter eggs | User direction for future expansion | Detailed content and launch scope remain open |
| Addresses include a region; friend visits arrive in that region, followed by local sailing | User direction | Resolves mandatory huge-distance travel while retaining neighborhood approach |
| Island visits use pan/zoom and object interactions, no walking | User direction | Object behaviors remain open |
| One main creator note and five placeable storytelling points | User proposal | Main note length and point presentation remain open |
| Sell extra storytelling points and later premium decorations | User monetization proposal | Pricing, caps, entitlements, recovery, and launch timing open |
| Template-first creation with adaptive brushes and 3D orthographic view | Implemented and accepted | Subsequent camera decisions allow limited drag orbit |
| Main note accessible from title; optional points attached to objects or standalone markers | Accepted recommendation | User accepted preceding response; exact presentation remains to test |
| Free storytelling allowance remains complete; paid extras bounded, no discovery advantage | Accepted recommendation | Exact caps and pricing remain open |
| Test limited slight-3D adaptive terrain before committing to simpler 2D | Accepted recommendation | First test covers land, grass/sand, smoothing, and a small template |
| User handles all visual review | Explicit instruction | Automated runtime/data/DOM checks only; no screenshots or agent visual assessment |
| First prototype is local-only, with browser saving and JSON backups | Implementation scope | Online world and ownership remain later milestones |
| Invert vertical camera panning; rename Carve water to Carve land | Explicit user changes after first review | Horizontal pan direction remains unchanged |
| Allow front-only 180° camera orbit around Y | Explicit user change | Supersedes no-rotation constraint; fixed elevation, no roll or rear orbit |
| Replace rotation slider with drag-based Orbit tool; right-drag in Pan mode also orbits | Latest explicit user change | Supersedes slider UI; one-finger orbit works via dedicated tool; camera tools preserve visit mode |
| Reduce orbit arc to 90° total, 45° either side of original framing | Implementation choice for requested smaller angle | Supersedes 180° range; remains entirely in front, with no pitch/roll |
| Stop mobile LAN server | Explicit user instruction, completed | Localhost development may continue; do not restart LAN exposure unless requested |
| Prototype validated; move to main-game/beta planning | Explicit user instruction | Preserve accepted look and controls; plan foundations before extending |
| Retain React/TypeScript/Vite/direct Three.js and regular CSS | Main-game planning selection | Avoid framework/styling migration; organize tokens and feature styles |
| Router, Zustand, TanStack Query, IndexedDB repository layer | Main-game planning selection, not installed | Add at relevant milestones; high-frequency render state remains outside React updates |
| Supabase backend and Cloudflare Pages static hosting | Planning recommendations | Account/provider setup, budget, and any spend remain pending |
| Blender source → GLB catalogue/preview workflow | Manual asset pipeline recommendation | Asset contract documented; importer/gallery still to implement |

Update this log when the user chooses an option; update the context and relevant design document at the same time.
