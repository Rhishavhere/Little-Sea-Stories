import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { siteAt, isReservedScenerySite, HOME } from '../src/game/ocean.ts';

test('SQL beta catalogue preserves actual world coordinates and never allocates reserved scenery', () => {
  const sql = readFileSync(new URL('../supabase/migrations/202612060002_beta_sites.sql', import.meta.url), 'utf8');
  const rows = [...sql.matchAll(/\('(v1:-?\d+:-?\d+)',(-?\d+),(-?\d+),([\d.e+-]+),([\d.e+-]+),'(r-?\d+_-?\d+)'\)/g)];
  assert.equal(rows.length, 524);
  const seen = new Set();
  for (const [,id,x,z,worldX,worldZ,region] of rows) {
    const site = siteAt(Number(x), Number(z));
    assert.ok(site, `SQL site ${id} must exist in the renderer's pinned geography`);
    assert.equal(site.id, id);
    assert.equal(site.x, Number(worldX));
    assert.equal(site.z, Number(worldZ));
    assert.equal(site.regionId, region);
    assert.equal(isReservedScenerySite(site), false);
    assert.ok(!seen.has(id)); seen.add(id);
  }
  for (let z = -18; z <= 18; z++) for (let x = -18; x <= 18; x++) {
    const site = siteAt(x,z);
    if (site) assert.equal(seen.has(site.id), !isReservedScenerySite(site));
  }
  const nearby = rows.filter(([, , , ,x,z]) => Math.hypot(Number(x)-HOME.x,Number(z)-HOME.z) < 100);
  assert.ok(nearby.length >= 7, 'First beta publications can actually be near one another');
});
