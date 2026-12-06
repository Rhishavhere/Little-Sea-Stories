import test from 'node:test';
import assert from 'node:assert/strict';
import { chartOverview,clampChart,chartToWorld,worldToChart,panChart,zoomChart,visibleChartRegions,CHART_MIN_HALF_HEIGHT,CHART_MAX_HALF_HEIGHT } from '../src/game/regionMap.ts';
import { regionAt,regionName,WORLD_TRAVEL_LIMIT } from '../src/game/ocean.ts';

test('chart projection round-trips world positions across phone, desktop, and overview scales',()=>{
  for(const [width,height] of [[390,844],[1440,900],[2400,900]])for(const halfHeight of [900,54000]){
    const view={x:-720,z:400,halfHeight};
    for(const [x,z] of [[-720,400],[0,0],[-1500,900]]){
      const pixel=worldToChart(x,z,view,width,height),world=chartToWorld(pixel,view,width,height);
      assert.ok(Math.abs(world.x-x)<1e-7&&Math.abs(world.z-z)<1e-7);
    }
  }
});

test('chart drag changes its own camera while zoom preserves the point under the cursor',()=>{
  const view=chartOverview(45,45),boat={x:45,z:45},width=1440,height=900;
  const panned=panChart(view,100,-50,width,height);assert.equal(panned.x,-155);assert.equal(panned.z,145);assert.deepEqual(boat,{x:45,z:45});
  const anchor={x:1000,y:550},before=chartToWorld(anchor,panned,width,height),zoomed=zoomChart(panned,.5,anchor,width,height),after=chartToWorld(anchor,zoomed,width,height);
  assert.deepEqual(before,after);assert.equal(zoomed.halfHeight,view.halfHeight*.5);
});

test('chart pan bounds match geography but zoom-out stays at a local discovery scale',()=>{
  for(const [width,height] of [[390,844],[1440,900]]){
    const view=clampChart({x:1e9,z:-1e9,halfHeight:1e9});
    assert.equal(view.x,WORLD_TRAVEL_LIMIT);assert.equal(view.z,-WORLD_TRAVEL_LIMIT);assert.equal(view.halfHeight,CHART_MAX_HALF_HEIGHT);
    assert.ok(view.halfHeight<WORLD_TRAVEL_LIMIT/10&&view.halfHeight*width/height<WORLD_TRAVEL_LIMIT/10,'even maximum zoom-out cannot expose the whole sea');
    assert.equal(clampChart({x:0,z:0,halfHeight:1}).halfHeight,CHART_MIN_HALF_HEIGHT);
  }
});

test('chart labels are bounded, stable region identities rather than individual islands',()=>{
  for(const halfHeight of [900,54000,120000]){
    const {labels}=visibleChartRegions({x:0,z:0,halfHeight},1440,900);assert.ok(labels.length>0&&labels.length<200);
    for(const label of labels){assert.equal(regionAt(label.x,label.z),label.id);assert.equal(regionName(label.id),label.name);}
  }
});
