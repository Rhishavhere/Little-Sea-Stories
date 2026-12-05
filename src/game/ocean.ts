export const WORLD_VERSION = 1;
export const WORLD_SEED = 0x5ea2026;
export const CELL_SIZE = 30;
export const CHUNK_CELLS = 4;
export const CHUNK_SIZE = CELL_SIZE * CHUNK_CELLS;
export const REGION_SIZE = CHUNK_SIZE * 3;
export const HOME = { x: 45, z: 45 };
export const FAR_SHORE = { x: 345, z: -75 };

export interface OceanView { x: number; z: number; zoom: number }
export interface Site { id: string; cellX: number; cellZ: number; x: number; z: number; radius: number; seed: number; regionId: string }
export interface OceanDestination { id: string; siteId: string; name: string; author: string; kind: 'local' | 'sample' }

export function randomAt(x: number, z: number, salt = 0): number {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ WORLD_SEED ^ salt;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function field(x: number, z: number, salt: number): number {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const a = fx * fx * (3 - 2 * fx), b = fz * fz * (3 - 2 * fz);
  const top = randomAt(ix, iz, salt) * (1 - a) + randomAt(ix + 1, iz, salt) * a;
  const bottom = randomAt(ix, iz + 1, salt) * (1 - a) + randomAt(ix + 1, iz + 1, salt) * a;
  return top * (1 - b) + bottom * b;
}

export function densityAt(x: number, z: number): number {
  return Math.max(0.06, Math.min(0.94, field(x / 190, z / 190, 91) * 0.8 + field(x / 70, z / 70, 211) * 0.2));
}

export function regionAt(x: number, z: number) { return `r${Math.floor(x / REGION_SIZE)}_${Math.floor(z / REGION_SIZE)}`; }
export function regionName(id: string): string {
  const match = /^r(-?\d+)_(-?\d+)$/.exec(id);
  if (!match) return 'Uncharted waters';
  const x = Number(match[1]), z = Number(match[2]);
  const first = ['Willow', 'Lantern', 'Saltwind', 'Morning', 'Wildflower', 'Silver', 'Stillwater', 'Honey'];
  const last = ['Reach', 'Sound', 'Waters', 'Shoals', 'Bay', 'Passage'];
  return `${first[Math.floor(randomAt(x, z, 701) * first.length)]} ${last[Math.floor(randomAt(x, z, 823) * last.length)]}`;
}

export function siteAt(cellX: number, cellZ: number): Site | null {
  const x = (cellX + 0.5 + (randomAt(cellX, cellZ, 17) - 0.5) * 0.4) * CELL_SIZE;
  const z = (cellZ + 0.5 + (randomAt(cellX, cellZ, 31) - 0.5) * 0.4) * CELL_SIZE;
  const density = densityAt(x, z);
  if (randomAt(cellX, cellZ, 53) > 0.12 + density * 0.78) return null;
  return { id: `v${WORLD_VERSION}:${cellX}:${cellZ}`, cellX, cellZ, x, z, radius: 3.4 + randomAt(cellX, cellZ, 107) * 2.7, seed: randomAt(cellX, cellZ, 151), regionId: regionAt(x, z) };
}

export function siteFromId(id: string): Site | null {
  const match = /^v1:(-?\d+):(-?\d+)$/.exec(id);
  if (!match) return null;
  const x = Number(match[1]), z = Number(match[2]);
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(z) || Math.abs(x) > 1000000 || Math.abs(z) > 1000000) return null;
  return siteAt(x, z);
}

export function sitesInChunk(chunkX: number, chunkZ: number): Site[] {
  const sites: Site[] = [];
  for (let z = chunkZ * CHUNK_CELLS; z < (chunkZ + 1) * CHUNK_CELLS; z++) {
    for (let x = chunkX * CHUNK_CELLS; x < (chunkX + 1) * CHUNK_CELLS; x++) {
      const site = siteAt(x, z); if (site) sites.push(site);
    }
  }
  return sites;
}

/** Local-test allocator: no player-selected claim; candidates stay near the creation origin. */
export function allocateNearby(taken: ReadonlySet<string>, localId: string, origin = HOME): Site {
  const cx = Math.floor(origin.x / CELL_SIZE), cz = Math.floor(origin.z / CELL_SIZE);
  const candidates: Site[] = [];
  for (let z = cz - 8; z <= cz + 8; z++) for (let x = cx - 8; x <= cx + 8; x++) {
    const site = siteAt(x, z);
    if (site && !taken.has(site.id)) candidates.push(site);
  }
  candidates.sort((a, b) => Math.hypot(a.x - origin.x, a.z - origin.z) - Math.hypot(b.x - origin.x, b.z - origin.z) || a.id.localeCompare(b.id));
  if (!candidates.length) throw new Error('This nearby sea is full. Explore a little farther and try again. Your island is still saved.');
  let hash = 0; for (const letter of localId) hash = Math.imul(hash, 31) + letter.charCodeAt(0) | 0;
  return candidates[(hash >>> 0) % Math.min(7, candidates.length)];
}

export function addressFor(siteId: string): string {
  const site = siteFromId(siteId);
  if (!site) return 'Not placed yet';
  return `${regionName(site.regionId)} · ${site.cellX}, ${site.cellZ}`;
}
