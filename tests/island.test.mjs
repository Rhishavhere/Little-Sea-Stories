import test from 'node:test';
import assert from 'node:assert/strict';
import { applyBrush, clone, createIsland, GRID, History, MAX_OBJECTS, parseIsland, protectAnchors, sample, SEA, SIZE } from '../src/game/island.ts';

test('each template round-trips as a bounded island with real dry land', () => {
  for (const template of ['haven','crescent','wildflower']) {
    const island=createIsland(template,'A real place');
    assert.equal(island.heights.length,GRID*GRID);
    assert.ok(island.heights.some(h=>h>SEA));
    assert.ok(island.heights.some(h=>h<SEA));
    assert.deepEqual(parseIsland(JSON.stringify(island)),island);
    for(const object of island.objects)assert.ok(sample(island.heights,object.x,object.z)>SEA);
  }
});

test('one stroke snapshot undoes all brush updates and supports redo', () => {
  const island=createIsland();const original=clone(island);const history=new History();
  history.checkpoint(island);
  for(let i=0;i<8;i++)applyBrush(island,'water',0,0,3,.3);
  assert.notEqual(sample(island.heights,0,0),sample(original.heights,0,0));
  const painted=clone(island);const restored=history.undo(island);
  assert.deepEqual(restored,original);assert.ok(history.canRedo);
  assert.deepEqual(history.redo(restored),painted);
});

test('a new edit after undo invalidates the redo branch', () => {
  const history=new History();const island=createIsland();history.checkpoint(island);island.name='Changed';
  const previous=history.undo(island);assert.ok(history.canRedo);history.checkpoint(previous);assert.equal(history.canRedo,false);
});

test('brushes stay bounded and leave the outside edge underwater', () => {
  const island=createIsland();
  for(const brush of ['land','water','grass','sand','smooth'])for(let i=0;i<20;i++)applyBrush(island,brush,0,0,2,.3);
  assert.ok(island.heights.every(Number.isFinite));assert.ok(island.grass.every(g=>g>=0&&g<=1));
  applyBrush(island,'land',-SIZE/2,0,3,.3);
  assert.ok(island.heights[Math.floor(GRID/2)*GRID]<SEA);
  parseIsland(JSON.stringify(island));
});

test('removing terrain preserves supporting patches beneath objects and stories', () => {
  const island=createIsland();const anchor=island.objects[0];
  for(let i=0;i<30;i++)applyBrush(island,'water',anchor.x,anchor.z,3,.4);
  protectAnchors(island);assert.ok(sample(island.heights,anchor.x,anchor.z)>SEA);
  assert.ok(island.objects.some(o=>o.id===anchor.id));
  const point={id:'story',x:2,z:1,title:'Here',text:'A memory'};island.points.push(point);
  for(let i=0;i<30;i++)applyBrush(island,'water',point.x,point.z,3,.4);
  protectAnchors(island);assert.ok(sample(island.heights,point.x,point.z)>SEA);
});

test('import rejects invalid dimensions, values, excessive objects, and malformed placements', () => {
  const invalid=[];
  let island=createIsland();island.heights.pop();invalid.push(island);
  island=createIsland();island.grass[0]=null;invalid.push(island);
  island=createIsland();island.objects[0].x=SIZE;invalid.push(island);
  island=createIsland();island.objects[0].scale=-1;invalid.push(island);
  island=createIsland();island.objects[0].kind='arbitrary-code';invalid.push(island);
  island=createIsland();island.objects.push({...island.objects[0]});invalid.push(island);
  island=createIsland();island.points=Array.from({length:6},(_,i)=>({id:`p${i}`,x:0,z:0,title:'Hi',text:''}));invalid.push(island);
  island=createIsland();island.objects=Array.from({length:MAX_OBJECTS+1},(_,i)=>({...island.objects[0],id:`o${i}`}));invalid.push(island);
  for(const value of [null,{},[],{version:99},...invalid])assert.throws(()=>parseIsland(JSON.stringify(value)));
});
