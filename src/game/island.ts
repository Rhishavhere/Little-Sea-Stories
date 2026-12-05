export const GRID = 97;
export const SIZE = 36;
export const SEA = 0.12;
export const STORAGE_KEY = 'ocenia.island.v1';
export const MAX_OBJECTS = 180;
export const MAX_POINTS = 5;
export type Template = 'haven' | 'crescent' | 'wildflower';
export type Brush = 'land' | 'water' | 'grass' | 'sand' | 'smooth';
export type ObjectKind = 'tree' | 'pine' | 'flowers' | 'rock' | 'cottage' | 'bench' | 'lighthouse' | 'dock';
export type Tool = Brush | ObjectKind | 'hand' | 'orbit' | 'point' | 'erase';
export interface Decoration { id: string; kind: ObjectKind; x: number; z: number; rotation: number; scale: number }
export interface StoryPoint { id: string; x: number; z: number; title: string; text: string }
export interface Island {
  version: 1;
  name: string;
  author: string;
  note: string;
  template: Template;
  heights: number[];
  grass: number[];
  objects: Decoration[];
  points: StoryPoint[];
}
export const BRUSHES: Brush[] = ['land', 'water', 'grass', 'sand', 'smooth'];
export const OBJECTS: ObjectKind[] = ['tree', 'pine', 'flowers', 'rock', 'cottage', 'bench', 'lighthouse', 'dock'];
export const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
export const clone = (island: Island): Island => structuredClone(island);
// getRandomValues also works on plain-HTTP LAN origins, unlike randomUUID.
// These are local document IDs, not authentication or ownership credentials.
export const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');

export function noise(x: number, z: number) {
  return Math.sin(x * 0.61 + Math.sin(z * 0.43) * 1.8) * 0.5 + Math.sin(z * 0.87 - x * 0.29) * 0.3 + Math.cos(z * 1.4 + x * 0.8) * 0.2;
}

export function sample(values: number[], x: number, z: number): number {
  const gx = clamp((x / SIZE + 0.5) * (GRID - 1), 0, GRID - 1);
  const gz = clamp((z / SIZE + 0.5) * (GRID - 1), 0, GRID - 1);
  const x0 = Math.floor(gx), z0 = Math.floor(gz);
  const x1 = Math.min(x0 + 1, GRID - 1), z1 = Math.min(z0 + 1, GRID - 1);
  const a = gx - x0, b = gz - z0;
  return (values[z0 * GRID + x0] * (1 - a) + values[z0 * GRID + x1] * a) * (1 - b)
    + (values[z1 * GRID + x0] * (1 - a) + values[z1 * GRID + x1] * a) * b;
}

export function createIsland(template: Template = 'haven', name = 'Somewhere quiet'): Island {
  const heights: number[] = [], grass: number[] = [];
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const x = (i / (GRID - 1) - 0.5) * SIZE;
      const z = (j / (GRID - 1) - 0.5) * SIZE;
      let distance = Math.hypot(x / 10.2, z / 8.1);
      distance += noise(x * 0.55, z * 0.55) * 0.09;
      if (template === 'crescent') {
        distance = Math.max(distance, 1.73 - Math.hypot((x - 7.4) / 6.2, (z - 0.8) / 6.5));
      }
      if (template === 'wildflower') {
        distance = Math.hypot(x / 11.4, z / 6.3) + noise(x * 0.6, z * 0.7) * 0.13;
      }
      const h = clamp((1.12 - distance) * 2.5, -0.85, 1.65) + noise(x * 0.4, z * 0.4) * 0.08;
      heights.push(h);
      grass.push(clamp((h - 0.28) * 3));
    }
  }
  const island: Island = {
    version: 1, name, author: 'a quiet traveler', template, heights, grass,
    note: 'A little place to pause.\n\nI made this island for slow afternoons, for the sound of water, and for anyone who needs a moment to breathe.\n\nYou are welcome here.',
    objects: [], points: [],
  };
  const add = (kind: ObjectKind, x: number, z: number, scale = 1, rotation = 0) => {
    if (sample(heights, x, z) > SEA + 0.2) island.objects.push({ id: uid(), kind, x, z, scale, rotation });
  };
  add('cottage', -1.7, -0.9, 1.1, 0.12);
  add('lighthouse', -6.2, -1.8, 0.8);
  add('bench', 1.3, 2.6, 0.85, -0.3);
  add('dock', 1.6, 5.8, 0.9);
  const placements: [number, number][] = [[-5,-4],[-2.5,-5.2],[0.1,-5.7],[3,-4.8],[5.4,-3.2],[6.5,0],[-7,1],[-5.8,3.2],[-3.8,4.6],[5,3.1],[3.2,-2.9],[-4.4,-2.5]];
  placements.forEach(([x,z], i) => add(i % 4 === 0 ? 'pine' : 'tree', x, z, 0.7 + (i % 3) * 0.12, i * 1.7));
  [[-7.4,-2.8],[7,1.5],[-4,5.4],[4.8,-4.3],[-6.7,3.7]].forEach(([x,z],i) => add('rock',x,z,0.6 + i*0.05,i));
  [[-2.8,2.8],[0.7,-3],[4.1,1.4],[-4.2,0.7],[2.3,4]].forEach(([x,z],i) => add('flowers',x,z,1,i));
  return island;
}

/** Mutates one document; one entire pointer stroke should have one history snapshot. */
export function applyBrush(island: Island, tool: Brush, x: number, z: number, radius: number, amount: number): void {
  const original = tool === 'smooth' ? island.heights.slice() : island.heights;
  const strength = clamp(amount, 0, 0.45);
  for (let j = 1; j < GRID - 1; j++) {
    const pz = (j / (GRID - 1) - 0.5) * SIZE;
    if (Math.abs(pz - z) > radius) continue;
    for (let i = 1; i < GRID - 1; i++) {
      const px = (i / (GRID - 1) - 0.5) * SIZE;
      const distance = Math.hypot(px - x, pz - z) / radius;
      if (distance >= 1) continue;
      const f = (1 - distance * distance) ** 2 * strength;
      const index = j * GRID + i;
      if (tool === 'land') {
        island.heights[index] = clamp(island.heights[index] + f * 2, -0.9, 2.4);
        if (island.heights[index] > 0.55) island.grass[index] = Math.max(island.grass[index], clamp((island.heights[index] - 0.55) * 2));
      } else if (tool === 'water') island.heights[index] = clamp(island.heights[index] - f * 2, -0.9, 2.4);
      else if (tool === 'grass') island.grass[index] = clamp(island.grass[index] + f * 2);
      else if (tool === 'sand') island.grass[index] = clamp(island.grass[index] - f * 2);
      else {
        const mean = (original[index] + original[index-1] + original[index+1] + original[index-GRID] + original[index+GRID]) / 5;
        island.heights[index] += (mean - island.heights[index]) * f * 3;
      }
    }
  }
}

/** Keep placed objects and notes: a water stroke cannot submerge their small supporting patch. */
export function protectAnchors(island: Island): void {
  for (const anchor of [...island.objects, ...island.points]) {
    const radius = 'kind' in anchor && ['cottage', 'lighthouse'].includes(anchor.kind) ? 1.2 : 0.65;
    for (let j = Math.max(1, Math.floor(((anchor.z - radius) / SIZE + 0.5) * (GRID-1))); j < GRID-1; j++) {
      const z = (j / (GRID-1)-0.5)*SIZE;
      if (z > anchor.z + radius) break;
      for (let i = Math.max(1, Math.floor(((anchor.x - radius) / SIZE + 0.5) * (GRID-1))); i < GRID-1; i++) {
        const x = (i / (GRID-1)-0.5)*SIZE;
        if (x > anchor.x + radius) break;
        if (Math.hypot(x-anchor.x,z-anchor.z) < radius) island.heights[j*GRID+i] = Math.max(island.heights[j*GRID+i], SEA + 0.3);
      }
    }
  }
}

export function parseIsland(raw: string): Island {
  const v: unknown = JSON.parse(raw);
  const obj = v as Island;
  const finite = (n: unknown, min: number, max: number) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
  const str = (s: unknown, max: number) => typeof s === 'string' && s.length <= max;
  if (!obj || obj.version !== 1 || !str(obj.name, 60) || !str(obj.author, 50) || !str(obj.note, 12000)
    || !['haven', 'crescent', 'wildflower'].includes(obj.template)
    || !Array.isArray(obj.heights) || obj.heights.length !== GRID*GRID || !obj.heights.every(n => finite(n,-1,3))
    || !Array.isArray(obj.grass) || obj.grass.length !== GRID*GRID || !obj.grass.every(n => finite(n,0,1))
    || !Array.isArray(obj.objects) || obj.objects.length > MAX_OBJECTS
    || !Array.isArray(obj.points) || obj.points.length > MAX_POINTS) throw new Error('This file is not a supported Little Sea Stories island.');
  const ids = new Set<string>();
  for (const a of [...obj.objects, ...obj.points]) {
    if (!a || !str(a.id,100) || ids.has(a.id) || !finite(a.x,-SIZE/2+0.5,SIZE/2-0.5) || !finite(a.z,-SIZE/2+0.5,SIZE/2-0.5)) throw new Error('Invalid island placement.');
    ids.add(a.id);
    if ('kind' in a) {
      if (!OBJECTS.includes(a.kind) || !finite(a.rotation,-100,100) || !finite(a.scale,0.2,3)) throw new Error('Invalid decoration.');
    } else if (!str(a.title,80) || !str(a.text,2400)) throw new Error('Invalid story point.');
  }
  return obj;
}

export class History {
  private past: Island[] = [];
  private future: Island[] = [];
  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
  checkpoint(island: Island) {
    this.past.push(clone(island));
    if (this.past.length > 35) this.past.shift();
    this.future = [];
  }
  undo(current: Island): Island | null {
    const previous = this.past.pop();
    if (!previous) return null;
    this.future.push(clone(current));
    return previous;
  }
  redo(current: Island): Island | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push(clone(current));
    return next;
  }
}
