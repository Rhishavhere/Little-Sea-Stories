import { PREVIEW_HEIGHT_RATIO, SCENERY_SPACING } from './oceanSettings.ts';

export const WORLD_VERSION = 1;
export const WORLD_SEED = 0x5ea2026;
// Allocation policy, pinned independently of visual density. Existing bindings stay valid.
export const RESERVED_SCENERY_FRACTION = 0.25;
export const CELL_SIZE = 30;
export const CHUNK_CELLS = 4;
export const CHUNK_SIZE = CELL_SIZE * CHUNK_CELLS;
export const REGION_SIZE = CHUNK_SIZE * 3;
export const HOME = { x: 45, z: 45 };
export const FAR_SHORE = { x: 345, z: -75 };
export const OCEAN_HALF_HEIGHT = 19;
export const OCEAN_MIN_ZOOM = 1;
export const OCEAN_MAX_ZOOM = 2.6;
export const WORLD_TRAVEL_LIMIT = 50000;

export interface OceanView { x: number; z: number; zoom: number }
export interface Site { id: string; cellX: number; cellZ: number; x: number; z: number; radius: number; seed: number; regionId: string }
export interface OceanDestination { id: string; siteId: string; name: string; author: string; kind: 'local' | 'sample' | 'online' }
export interface SeaGuide { x: number; y: number; angle: number; onScreen: boolean; distance: number }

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

/** Permanent nature islands: still generated/rendered, excluded from all new placements. */
export function isReservedScenerySite(site: Site): boolean {
  return randomAt(site.cellX,site.cellZ,2707)<RESERVED_SCENERY_FRACTION;
}

/** Local-test allocator: no player-selected claim; candidates stay near the creation origin. */
export function allocateNearby(taken: ReadonlySet<string>, localId: string, origin = HOME): Site {
  const cx = Math.floor(origin.x / CELL_SIZE), cz = Math.floor(origin.z / CELL_SIZE);
  const candidates: Site[] = [];
  for (let z = cz - 8; z <= cz + 8; z++) for (let x = cx - 8; x <= cx + 8; x++) {
    const site = siteAt(x, z);
    if (site && !isReservedScenerySite(site) && !taken.has(site.id)) candidates.push(site);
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

/** Thin only unowned scenery, not the permanent site catalogue or existing addresses. */
export function showScenery(site: Site): boolean {
  const priority=randomAt(site.cellX,site.cellZ,1301);
  const range=Math.ceil((SCENERY_SPACING+CELL_SIZE*.4)/CELL_SIZE);
  for(let dz=-range;dz<=range;dz++)for(let dx=-range;dx<=range;dx++){
    if(dx===0&&dz===0)continue;
    const neighbor=siteAt(site.cellX+dx,site.cellZ+dz);
    if(!neighbor||Math.hypot(neighbor.x-site.x,neighbor.z-site.z)>SCENERY_SPACING)continue;
    const other=randomAt(neighbor.cellX,neighbor.cellZ,1301);
    if(other<priority||(other===priority&&neighbor.id<site.id))return false;
  }
  return true;
}

/** Smooth, asymmetric coves and headlands; kept shared by preview terrain and water shading. */
export function previewHeight(site: Site, x: number, z: number): number {
  const rotation=site.seed*Math.PI*2,cos=Math.cos(rotation),sin=Math.sin(rotation);
  const dx=x-site.x,dz=z-site.z;
  // Coastline variation rotates, but never a pre-flattened ellipse: the shared camera
  // supplies all foreshortening, keeping the apparent inclination consistent.
  const px=dx*cos+dz*sin,pz=-dx*sin+dz*cos;
  const angle=Math.atan2(pz,px),distance=Math.hypot(px,pz)/site.radius;
  const notch=Math.exp(-Math.pow(Math.atan2(Math.sin(angle-site.seed*5),Math.cos(angle-site.seed*5)),2)*5);
  const coast=1+.13*Math.sin(angle*3+site.seed*15)+.07*Math.sin(angle*5-site.seed*11)-.22*notch;
  const heightScale=site.radius*PREVIEW_HEIGHT_RATIO/1.4;
  return Math.max(-.5,Math.min(1.4*heightScale,(coast-distance)*3.4*heightScale))+.035*Math.sin(px*.8+site.seed*9)*Math.sin(pz*.7)*heightScale;
}

export function neighborhoodArrival(site: Site): OceanView {
  const minX=Math.floor(site.x/REGION_SIZE)*REGION_SIZE,minZ=Math.floor(site.z/REGION_SIZE)*REGION_SIZE;
  const offset=site.radius+8;
  const z=site.z+offset<minZ+REGION_SIZE-3?site.z+offset:site.z-offset;
  return {x:Math.max(minX+3,Math.min(minX+REGION_SIZE-3,site.x+(site.seed-.5)*3)),z:Math.max(minZ+3,Math.min(minZ+REGION_SIZE-3,z)),zoom:1};
}

export function chooseArrival(destinations: readonly OceanDestination[], previousId: string | null, random: number): OceanDestination | null {
  const available=destinations.filter(destination=>siteFromId(destination.siteId));
  const different=available.filter(destination=>destination.id!==previousId);
  const pool=different.length?different:available;
  return pool.length?pool[Math.min(pool.length-1,Math.max(0,Math.floor(random*pool.length)))]:null;
}

const normalizeAddress=(value: string)=>value.normalize('NFKD').toLowerCase().replace(/[^a-z0-9-]/g,'');
export function findDestination(destinations: readonly OceanDestination[], query: string): OceanDestination | null {
  const trimmed=query.trim();if(!trimmed)return null;
  const link=/[\/#]island\/([a-z0-9-]+)/i.exec(trimmed);
  const lookup=(link?.[1]??trimmed).toLowerCase();
  return destinations.find(destination=>{
    if(destination.id.toLowerCase()===lookup||destination.siteId.toLowerCase()===lookup)return true;
    const site=siteFromId(destination.siteId);if(!site)return false;
    const coordinates=/(-?\d+)\s*,\s*(-?\d+)\s*\)?$/.exec(trimmed);
    if(!coordinates||Number(coordinates[1])!==site.cellX||Number(coordinates[2])!==site.cellZ)return false;
    const prefix=normalizeAddress(trimmed.slice(0,coordinates.index));
    return !prefix||prefix===normalizeAddress(regionName(site.regionId))||prefix===normalizeAddress(site.regionId);
  })??null;
}

export function guideAt(screenX: number,screenY: number,width: number,height: number,distance: number): SeaGuide {
  const dx=screenX-width/2,dy=screenY-height/2;
  const inside=screenX>=28&&screenX<=width-28&&screenY>=100&&screenY<=height-90;
  const horizontal=(width/2-28)/Math.max(Math.abs(dx),.001);
  const vertical=(dy<0?height/2-100:height/2-90)/Math.max(Math.abs(dy),.001);
  const scale=Math.max(0,Math.min(horizontal,vertical,1));
  return {x:width/2+dx*scale,y:height/2+dy*scale,angle:Math.atan2(dy,dx)*180/Math.PI+90,onScreen:inside,distance};
}
