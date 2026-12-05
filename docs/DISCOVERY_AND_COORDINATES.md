# Discovery and coordinates

## Current authoritative update: automatic addresses, scenery-only empty islands

The latest user change supersedes all player-selected/claimable-location rules below. Earlier sections are retained as design history, not current requirements.

- Players cannot choose, claim, or reserve a geographic location.
- The ocean contains simple procedurally generated island representations distributed by the noise density map. Dense and sparse regions remain meaningful geography.
- Real player islands receive an automatically/randomly assigned permanent address. Recommended assignment timing is the first successful publication, after account creation and validated upload; a local draft does not need a world address.
- The assignment is made once and persisted. Random allocation is not per-session reassignment; permanent neighbors and regional friend addresses remain intact.
- Only real, published islands that the visitor is allowed to access are interactive. Desktop hover shows island title and author; clicking enters the actual saved authored island.
- Procedural islands without actual player content are noninteractive scenery: no claim prompt, no empty editor, no fake owner/title. Owner drafts and restricted content do not become publicly clickable merely because an owner exists.
- Players may begin in either dense or sparse regions at random. A new-island action is separate from selecting ocean scenery and opens the existing local template/editor flow.
- Local-first building and account-at-Done/Publish remain unchanged. No pre-account slot claim, anonymous reservation, or selected-address conflict UX is needed.

### Implementation consequences and recommendations

The backend allocator randomly chooses an eligible unassigned procedural site, validates world/version/region and quotas, then commits the binding under a unique constraint. Concurrent allocation collisions retry internally; a local draft ID makes publication idempotent. The creator never loses their design because an allocator candidate was taken. Address allocation still requires concurrency handling even though user-selected conflicts disappear.

For a tiny beta, choose random spawn and allocation candidates within a bounded active world footprint that includes both dense and sparse regions. Do not sample uniformly from an unbounded coordinate plane; otherwise a handful of published islands could be impossibly far apart. The exact active bounds/expansion policy remains to choose. The world may appear endless and generate scenery beyond this footprint without scattering the initial community everywhere.

Recommended discoverability: distinguish actual visitable markers subtly from scenery so users do not have to hover every rock to discover which ones work. The user has specified hover labels; the visual cue is a recommendation to review. On touch devices, provide an equivalent tap information card/visit action instead of requiring hover. Return visits and browser back should preserve the original ocean position.

Recommended Done/Publish distinction remains: Done saves an authenticated private draft; Publish assigns the address if needed and makes a validated revision discoverable. Exact wording/timing is still to finalize; do not repeatedly reallocate a published island after edits.

## Design history (superseded where incompatible)

Creation-flow update: the user subsequently replaced fully blank editing with calm water followed by a name/template chooser, then terrain editing. See `VISION_AND_EXPERIENCE.md`. References to a blank canvas below describe the earlier proposal.

## Earlier model — player-claimable slots

This was the previous slot-claim model. The automatic-address update above now takes precedence.

- The apparently endless ocean contains fixed procedurally generated island **slots**. Slots are owned or free. Keep stable addresses/positions; do not randomly reassign real islands on each visit.
- An owned slot opens its real saved island view, including its creator-authored shape, terrain, decorations, and content. Its ocean silhouette is a representation, not the real terrain.
- A free slot opens a blank building space. Claiming establishes ownership before editing begins. Do not prefill the editor with the slot's procedural silhouette unless the user later chooses that feature.
- A noise field controls **slot density**, not a radial settlement boundary: high values give more island sites; low values give fewer.
- Dense regions support neighbors and familiar localities. The user intends more frequent arrival spawns and increasing occupation there over time.
- Sparse regions form travel between dense regions, with longer discovery intervals. Future bespoke surprises, easter eggs, and special encounters can make these waters meaningful.
- The exploration fantasy is to leave one's neighborhood, cross quieter waters, and discover another neighborhood. Low-density travel is intentional, not a defect to eliminate with a uniform coverage rule.

### Consequences and implementation considerations

Use a persistent world seed and generation version for site geography. Generate/load chunks lazily. Site identity and spacing must remain consistent across chunk borders. Separate appearance seeds from geography and claims; whether ocean silhouettes ever change is undecided.

Track three different quantities: generated slots per area, proportion claimed, and public published destinations per area. More slots do not by themselves fill faster: with the same number of new owners, a larger capacity fills more slowly proportionally. Spawn/claim recommendations can encourage settlement in selected dense regions, but this is a policy to design rather than an automatic effect of noise.

Start with a manageable set of dense regions for release recommendations instead of scattering scarce players over the entire generated world. The rest of the geography can remain navigable and claimable subject to the final policy. Do not invent owners to simulate population.

Ensure dense regions remain reachable through sparse waters; choose noise scale and travel speed together. Consider gentle navigational hints and occasional authored encounters, but these are recommendations, not confirmed features. Do not scatter so many distractions through sparse waters that the contrast disappears.

Claim requests need atomic server-side uniqueness. Distinguish temporary reservations, owned unpublished drafts, and published islands internally even if the initial ocean UI emphasizes owned/free. How drafts and restricted islands appear to other visitors is still open; ownership does not imply permission to visit.

The editor needs an empty-state explanation that the ocean shape marked an address and the creator can now make the actual island. The visual transition and optional starting templates can be explored later; templates are not part of the confirmed blank-canvas flow.

### Next unresolved design questions

Travel controls and useful crossing durations; scale of neighborhoods; repeated spawn versus home/resume behavior; which dense regions receive release traffic; owner visibility and publishing state; private island markers; claim limits and unused draft policy; optional navigational help; scope of sparse-region encounters.

## Regional addresses and visits — user direction

An island address includes its region. Opening a friend's address places the visitor in that region's neighborhood, from which they voyage to the specific island. This avoids mandatory long-distance travel while retaining a local approach, nearby discoveries, and the island's permanent location. Crossing sparse waters between regions remains an exploration option.

Conceptual address: `Region / Island`, backed by a stable island ID. Names are display labels; renaming a region/island must not break existing links. Region IDs and membership should not be recomputed from current occupancy or a newly tuned noise threshold. Exact region boundaries, generation/assignment, and address syntax remain open; regions need not equal technical streaming chunks.

Recommended arrival design, not yet chosen: a regional arrival location with a navigational cue toward the requested island. Size regions and choose arrivals so the local approach is pleasant rather than another excessive journey. Define an arrival fallback if the usual entry area changes. Preserve the selected island as the destination when entering the region.

Restricted destinations still require permission checks. Regional travel does not grant access to private content; visibility of private coordinates and markers remains undecided.

## Requirements in tension

The user wants a freshly generated-looking ocean whose visible islands are randomly assigned real player spaces. They also previously wanted permanent coordinates so a creation can be shared and explored toward.

Three independent properties matter:

1. **Identity:** the saved island, owner, design, and notes.
2. **Location:** where that island can be found in a map.
3. **Presentation:** the procedural silhouette shown in the ocean.

Changing presentation is compatible with permanent geography. Randomly changing the island assigned to a geographic point is incompatible with that same point being its permanent address in one map. A stable ID solves identity, but does not itself preserve a sailing route or geographic neighbors.

## What the last assistant missed

Its permanent-slot proposal fixes island-to-slot assignment and changes appearance. That offers fresh silhouettes, but the same location still leads to the same creation. It also introduced empty claimable islands, contrary to the latest request that every visible island represent a real player space. This remains an unapproved alternative.

## Candidate designs

| Model | Fresh destinations | Permanent geographic route | Cost to the experience |
| --- | --- | --- | --- |
| Fixed world, changing silhouettes | Only by traveling elsewhere | Yes | Revisiting an area reveals the same creators |
| Fresh discovery ocean, stable island IDs | Yes, subject to available content | No; coordinates belong to a session/chart | Coordinates cannot be universal island addresses |
| Fresh discovery ocean plus permanent home chart | Yes in discovery mode | Yes in the home chart | Two maps/concepts to explain and maintain |

**Working recommendation to discuss:** Use a fresh discovery ocean and permanent island IDs/links first. Add a permanent geographic layer only if navigating to coordinates is essential to the user. Do not implement either model until discussed.

A nautical address such as a region/code can be a stable lookup key without being a literal discovery-map position, but the interface must communicate that distinction honestly. Entering that code can take the visitor directly to the island.

## Discovery assignment proposal

- Generate attractive procedural positions and silhouettes for the current discovery chart.
- Fetch eligible real public islands from a discovery service and bind them to visible markers.
- Keep each binding stable throughout the active chart; panning away and back should not silently change the destination.
- Show the actual bound island's name and owner before selection. Load full terrain/content only on entry.
- On a new chart/session, use new assignments and appearance seeds. Define session duration and restoration behavior explicitly.
- Deduplicate within a chart where possible; use recent-visit history to reduce repetition. Exhausting unseen content must allow repeats or another honest fallback.
- New creations need not claim a discovery coordinate; publishing makes them eligible for assignment.

Random assignment should happen before labels are displayed, not after a person clicks a named island.

## Density and generation

The user suggested noise to keep placement organic and avoid two or three empty chunks. Noise alone does not guarantee coverage or minimum spacing.

A candidate implementation combines noise-modulated density, minimum separation, and a regional coverage constraint. Check spacing across chunk borders using neighboring candidates or another deterministic boundary rule. Bound silhouette size so generated shapes do not overlap despite valid center spacing.

Separate layout, presentation, and content-assignment seeds. Generation order should not change a chart when chunks are revisited. Pin generation versions where maps must remain reproducible.

“Endless” is a perceptual goal, not a requirement for infinite content or unbounded numeric coordinates. Bounded active chunks and local rendering coordinates can support long travel without rendering the whole world.

## Content limits and privacy

Freshness is limited by how many public islands exist. At launch, label sample/demo islands clearly; do not invent real owners or imply unused scenery contains player creations. With very few creations, repeated destinations may be unavoidable.

Only eligible public content should populate discovery. Unlisted/private/invitation-only islands must follow their actual permission model. A visitor's access must be checked when content is loaded, including when a previously public island changes visibility.

## Questions for the next discussion

- Is sharing a stable destination enough, or must two people follow the same geographic route to it?
- Must neighboring islands remain neighbors?
- What counts as a fresh entry: reload, a new visit, or an explicit new voyage?
- How should repetition work once a visitor has seen the available public islands?

## Follow-up: stable world, selected voyage origins

The user is unsure which model to choose and raised a new alternative: preserve real island coordinates but start visitors in a different location each time. Their central concern is avoiding an opening surrounded by bland, empty, or uninteresting creations. They also value sailing to friends without reducing visits to direct island-page loads.

**Revised recommendation, not yet accepted:** Keep public island positions stable. Make a new voyage begin in a deliberately selected area of that world. Offer an explicit choice to resume the previous voyage or return home; avoid forcibly relocating someone who expects continuity. Previous randomized-marker recommendations remain alternatives, not the preferred proposal.

Separate three systems:

- Geography determines permanent positions and neighbors.
- Departure selection chooses an arrival point near an eligible, varied set of real islands, with attention to recent visit history.
- Travel connects distant regions through harbors/ferries or another clear world interaction, followed by a short local sail to the destination. Do not change coordinate distance secretly or imply every friend is reachable in a short continuous sail.

Choose candidate departure areas using spatially indexed island summaries. Evaluate neighborhoods, not just one featured island. Cache usable departure areas and refresh when publishing, access, or moderation changes. At low population, keep allocations in a compact expanding archipelago so discovery origins have enough actual creations nearby. Shape can be varied without scattering coordinates uniformly across an enormous empty range.

Define “empty” carefully: a tiny island with one meaningful note may be complete. An unpublished draft should not appear as a public destination. A deliberately sparse published island remains valid. Signals such as named content, creator choice to publish, available text, terrain/object variation, and recent visitor exposure can support departure selection, but cannot guarantee subjective interest or safety. Automated checks do not replace moderation.

Balance established, new/unvisited, and unusual/minimal creations across departure recommendations; do not require popularity, decoration density, or engagement counts to earn visibility. Provide a voluntary next-voyage action as a fallback. Do not rearrange local destinations during exploration, and do not fabricate active users or content when supply is low.

Friend links should open a navigational invitation, such as an approach view near a public island's harbor, with an option to travel there from the current chart. A short arrival sail can preserve place and anticipation. It is still travel assisted by the game, not discovery of an unknown friend. Private invitations must reveal only authorized content; whether private islands have public map markers remains unresolved.

Still open: whether public coordinates are a core product requirement, exact travel metaphor, opening/resume defaults, neighborhood eligibility criteria, acceptable repetition, and how much travel time feels pleasurable. These require experience testing, not just an algorithm.

## Latest proposal: settlement growth and a claiming frontier

The user now proposes a permanent ocean with occupied and unowned procedural island sites. This explicitly revises the earlier requirement that every visible island contain a real player creation. Creating, owning, finding a free island, and “take me to a new island” refer to the same acquisition flow, not separate modes.

Their model: start with a small populated center; occupation decreases outward along a radial gradient from 1 to 0, with scattered free sites inside the settlement. Exploration starts in populated areas. A request to create takes the player toward a less populated area with available sites. As claims accumulate, the settled area expands like a city.

Assessment: a promising way to combine permanent geography, discoverable neighborhoods, and exploration/creation destinations. Still a proposal, not an implementation commitment.

Recommended distinction:

- Procedural site geography is fixed and generated lazily; occupation is actual persisted ownership/publication state.
- Desired settlement density is an allocation preference, not a probability that silently fabricates occupied islands.
- Local claim density helps select available creation sites, while public published-content density helps select exploration origins. These are not interchangeable: private islands, drafts, and abandoned blank claims do not provide public discoveries.
- Use a soft outward growth preference plus organic noise, minimum spacing, and interior vacancies; avoid a rigid filled disk or forcing every new creator into an isolated outer ring.
- Recommend small frontier pockets near existing public creations, and offer a few destination choices. Keep interior infill possible; retain some deliberate open water/unclaimed sites.
- Grow based on actual available capacity and occupancy, not elapsed time or each reload. Never relocate existing claims as the growth model changes.
- Claim a site transactionally with a uniqueness constraint. If preview reservations exist, expire reservations rather than reclaiming published islands merely due to inactivity.
- A later policy for unused claims must distinguish temporary reservations, unpublished drafts, and published minimal creations. Do not equate low decoration count or owner absence with abandonment.

Still unresolved: whether every free site can be claimed or only suggested sites; release thresholds for expanding the frontier; the balance of interior vacancies and edge growth; how private claims affect settlement allocation; whether the center has social status; and handling finite useful public content at launch. A soft allocation system is preferable to solving all of these with a single radial formula.
