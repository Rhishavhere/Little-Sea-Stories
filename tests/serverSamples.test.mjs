import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseIsland} from '../src/game/island.ts';

test('server seed contains three valid bounded story documents and no account credentials',()=>{
  const sql=readFileSync(new URL('../supabase/migrations/202612060004_server_samples.sql',import.meta.url),'utf8');
  const rows=[...sql.matchAll(/\('([a-f0-9-]+)'::uuid,'(sample-[a-z]+)',\$story\$([\s\S]*?)\$story\$::jsonb,(-?\d+),(-?\d+)\)/g)];
  assert.equal(rows.length,3);assert.equal(new Set(rows.map(r=>r[1])).size,3);
  for(const [,,localId,raw] of rows){const doc=parseIsland(raw);assert.equal(doc.points.length,1);assert.ok(doc.objects.length>0);assert.ok(doc.note.trim());assert.match(localId,/^sample-/);}
  assert.doesNotMatch(sql,/insert into auth\.users|sb_secret_|service_role/i);
});
