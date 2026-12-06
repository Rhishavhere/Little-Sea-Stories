# How the ocean's neighborhoods are calculated

This describes the implemented local game, not the future backend. The code lives in `src/game/ocean.ts`.

## Three nested grids

| Layer | Dimensions | Purpose |
| --- | --- | --- |
| Candidate cell | 30 × 30 world units | A stable possible island site. Some cells contain no island. |
| Rendering chunk | 4 × 4 cells = 120 × 120 units | Load, merge, and unload nearby scene geometry. Invisible to players. |
| Address region | 3 × 3 chunks = 360 × 360 units | A stable address neighborhood, displayed with a seeded region name. |

A region covers 12 × 12 candidate cells, not 144 guaranteed islands. Chunks are rendering boundaries; regions are address boundaries. Neither is an ownership record or a pre-created database row.

## Continuous noise controls density

The density field combines two smoothly interpolated, seeded value-noise layers:

```text
density(x,z) = clamp(
  0.8 × broadNoise(x / 190, z / 190)
  + 0.2 × detailNoise(x / 70, z / 70),
  0.06, 0.94
)
```

The broad layer creates larger dense/sparse areas; the smaller layer breaks up their edges. Neighboring noise lattice values are blended with smoothstep. Both layers are sampled in global world coordinates, so the field continues across chunk and region boundaries.

Each candidate cell gets a deterministic, slightly jittered position:

```text
worldX = (cellX + 0.5 + (randomX - 0.5) × 0.4) × 30
worldZ = (cellZ + 0.5 + (randomZ - 0.5) × 0.4) × 30
```

This offsets the cell center by up to six units on each axis. Another seeded sample decides whether the site exists:

```text
site probability = 0.12 + 0.78 × density(worldX, worldZ)
```

For density .2, the probability is 27.6%; at .8 it is 74.4%. These are probabilities across many cells, not exact quotas per chunk. Island shape, radius, and dressing use separate seeded values. There is also a presentation-only spacing filter for empty scenery; tuning that filter never moves a published site.

## Addresses and what “neighborhood” means today

An island site ID is `v1:cellX:cellZ`. Its coordinates and seed are reconstructed deterministically. The region ID is:

```text
r floor(worldX / 360) _ floor(worldZ / 360)
```

For example, world position (420, -50) is in `r1_-1`. Region names are seeded display labels; the underlying region ID and site coordinates provide identity.

The visible dense clusters feel like organic neighborhoods, but the named address regions currently remain square grid regions. A dense cluster can cross a region boundary, and a region can contain several clusters plus sparse water. We are not currently tracing neighborhood borders around noise islands or identifying connected high-density components. If that becomes desirable, it can be a separate naming/discovery layer while chunks remain square for streaming and existing addresses stay stable.

## Placement and arrival

For this local-testing milestone, new creations receive a nearby automatic address:

1. Look through a 17 × 17 candidate-cell window around the creation origin.
2. Reject nonexistent sites, occupied sites, and permanent scenery sites.
3. Sort the remaining sites by distance to the origin.
4. Use a stable hash of the local island ID to choose among the closest seven.
5. Keep that address for subsequent updates.

This is a nearby local allocator, not the final server-side density-weighted placement policy. Fresh entry chooses an actual placed island, then puts the boat in nearby water. Search jumps use the target's same region and a nearby approach point. Neither needs to load the entire region or ocean.

## Permanent scenery

A separate deterministic hash reserves approximately 25% of generated sites as nature-only scenery. `RESERVED_SCENERY_FRACTION` and the hash salt are pinned allocation policy in `ocean.ts`, separate from art settings. The choice does not change each session or depend on whether nearby sites have owners.

New allocation never uses these sites, including when other nearby sites are full. They retain ordinary scenery appearance and boat collision, with no owner, dock, flag, highlight, claim prompt, or visit interaction. This is a permanent reserve, not a private island waiting for a password. Existing placed islands are grandfathered: their saved bindings remain valid even if the new reserve predicate would otherwise classify that site as scenery. Nothing is deleted or relocated.

The fraction is statistical, not an exact one-in-four quota in every screen or region. Normal unoccupied assignable sites also remain scenery until assigned. The future online allocator must enforce the same reserved-site policy on the server; local code is not a substitute for backend ownership enforcement.
