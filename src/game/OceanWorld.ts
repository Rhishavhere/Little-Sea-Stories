import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { OceanAudio } from './OceanAudio';
import { OceanLife } from './OceanLife';
import { OceanWake } from './OceanWake';
import { oceanWaterMaterial } from './oceanWater';
import { easeBoatHeading, islandBounds, sailStep, waterPosition, type SeaBounds } from './oceanNavigation';
import { BOAT_SCALE, BOAT_SPEED, BOAT_TURN_RESPONSE, HOLD_TO_SAIL_MS, STEER_DEAD_ZONE } from './oceanSettings';
import { CHUNK_SIZE, densityAt, guideAt, HOME, OCEAN_HALF_HEIGHT, OCEAN_MAX_ZOOM, OCEAN_MIN_ZOOM, previewHeight, randomAt, regionAt, showScenery, sitesInChunk, siteFromId, type OceanDestination, type OceanView, type SeaGuide, type Site } from './ocean';

interface HoverInfo { destination: OceanDestination; left: number; top: number; touch?: boolean }
interface Callbacks {
  hover: (info: HoverInfo | null) => void;
  visit: (id: string) => void;
  view: (view: OceanView, region: string, density: number) => void;
  ready: () => void;
  error: (message: string) => void;
  guide: (guide: SeaGuide | null) => void;
}

interface Chunk { group: THREE.Group; sites: Site[]; bounds: SeaBounds[] }
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
// Shared by the desktop cursor and the touch hold indicator; no external image asset.
const SAIL_CURSOR_SVG='<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" fill="white" fill-opacity=".48" stroke="white" stroke-opacity=".45"/><g transform="translate(7 7)" fill="none" stroke="#567b70" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path d="M11 3v11M11 3 5 12h6M14 6l4 6h-4M3 15h16l-3 4H6z"/></g></svg>';
const SAIL_CURSOR=`url("data:image/svg+xml,${encodeURIComponent(SAIL_CURSOR_SVG)}") 18 18, auto`;

export class OceanWorld {
  private host: HTMLElement;
  private callbacks: Callbacks;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-90,90,68,-68,0.1,500);
  private target = new THREE.Vector3();
  private zoom = 1;
  private desiredZoom = 1;
  private chunks = new Map<string, Chunk>();
  private markers = new THREE.Group();
  private summaries: OceanDestination[];
  private water: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private life = new OceanLife();
  private wake = new OceanWake();
  private audio: OceanAudio;
  private wind = {value:0};
  private ground = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95});
  private leaves = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95});
  private trunks = new THREE.MeshStandardMaterial({color:'#957b55',roughness:1});
  private stone = new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
  private boat = new THREE.Group();
  private desiredHeading = Math.PI;
  private holdCursor = document.createElement('div');
  private touchSteering = false;
  private boatMaterials: THREE.Material[] = [];
  private sun = new THREE.DirectionalLight('#fff0d1',3.1);
  private focusMaterial = new THREE.MeshBasicMaterial({color:'#f2d49a',transparent:true,opacity:.55,depthWrite:false});
  private selectedId: string | null = null;
  private guideKey = '';
  private flagMaterial = new THREE.MeshStandardMaterial({color:'#f1dfae',roughness:1,side:THREE.DoubleSide});
  private poleMaterial = new THREE.MeshStandardMaterial({color:'#8c8061',roughness:1});
  private dockMaterial = new THREE.MeshStandardMaterial({color:'#bc9366',roughness:1});
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private observers: ResizeObserver;
  private frame = 0;
  private disposed = false;
  private firstFrame = true;
  private time = performance.now();
  private lastTime = 0;
  private lastView = '';
  private lastChunkBounds = '';
  private pointers = new Map<number,{x:number;y:number}>();
  private gesture: 'none'|'steer'|'pinch' = 'none';
  private down = {x:0,y:0};
  private heldSince = 0;
  private keys = new Set<string>();
  private controlsEnabled = true;
  private overviewOpen=false;
  private obstacles: SeaBounds[] = [];
  private sailing = false;
  private pinchDistance = 0;
  private moved = false;
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private visibleSites: Site[] = [];
  private lastHover: string | null = null;

  constructor(host: HTMLElement, summaries: OceanDestination[], view: OceanView, callbacks: Callbacks,audio: OceanAudio) {
    this.host=host;this.callbacks=callbacks;this.summaries=summaries;this.audio=audio;
    this.target.set(view.x,0,view.z);this.zoom=this.desiredZoom=clamp(view.zoom,OCEAN_MIN_ZOOM,OCEAN_MAX_ZOOM);
    this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));this.renderer.setClearColor('#80bdbd');
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.06;
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    const canvas=this.renderer.domElement;canvas.dataset.testid='ocean-canvas';canvas.setAttribute('aria-label','Sail with WASD or arrow keys, or hold toward a direction. Scroll or pinch to zoom. Tap a story island to visit.');canvas.tabIndex=0;canvas.style.cursor=SAIL_CURSOR;host.appendChild(canvas);
    this.holdCursor.className='sea-steer-cursor';this.holdCursor.setAttribute('aria-hidden','true');this.holdCursor.innerHTML=SAIL_CURSOR_SVG;host.appendChild(this.holdCursor);
    this.scene.add(new THREE.HemisphereLight('#fff5df','#659b95',1.85));this.sun.intensity=2.7;
    this.leaves.onBeforeCompile=shader=>{shader.uniforms.uWind=this.wind;shader.vertexShader='uniform float uWind;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x += sin(uWind*.7+position.x*.9+position.z*.7)*.045*smoothstep(1.5,3.,position.y);');};
    this.sun.castShadow=true;this.sun.shadow.mapSize.set(1536,1536);this.sun.shadow.camera.left=-65;this.sun.shadow.camera.right=65;this.sun.shadow.camera.top=65;this.sun.shadow.camera.bottom=-65;this.sun.shadow.normalBias=.035;this.sun.shadow.bias=-.0001;this.sun.shadow.radius=4;
    this.scene.add(this.sun,this.sun.target);
    this.water=new THREE.Mesh(new THREE.PlaneGeometry(1800,1800),oceanWaterMaterial());
    this.water.rotation.x=-Math.PI/2;this.water.position.y=.07;this.scene.add(this.water,this.markers,this.life.group,this.wake.mesh,this.boat);
    this.makeBoat();this.observers=new ResizeObserver(this.resize);this.observers.observe(host);this.resize();this.updateCamera();this.stream();this.rebuildMarkers();
    canvas.addEventListener('pointerdown',this.onDown);canvas.addEventListener('pointermove',this.onMove);canvas.addEventListener('pointerup',this.onUp);canvas.addEventListener('pointercancel',this.onCancel);canvas.addEventListener('lostpointercapture',this.onCancel);canvas.addEventListener('pointerleave',this.onLeave);canvas.addEventListener('wheel',this.onWheel,{passive:false});canvas.addEventListener('contextmenu',this.onContext);canvas.addEventListener('webglcontextlost',this.onContextLost);canvas.addEventListener('blur',this.onBlur);window.addEventListener('keydown',this.onKey);window.addEventListener('keyup',this.onKeyUp);window.addEventListener('blur',this.onBlur);document.addEventListener('visibilitychange',this.onVisibility);
    this.frame=requestAnimationFrame(this.animate);
  }

  setDestinations(summaries: OceanDestination[]) {
    this.summaries=summaries;
    for(const chunk of this.chunks.values()){this.scene.remove(chunk.group);this.disposeGeometries(chunk.group);}this.chunks.clear();this.lastChunkBounds='';this.stream();
  }
  setDestination(id: string | null){this.selectedId=id;this.host.dataset.destinationId=id??'';this.guideKey='';this.rebuildMarkers();this.emitGuide();}
  setControlsEnabled(enabled: boolean){this.controlsEnabled=enabled;if(!enabled)this.onBlur();}
  setOverviewOpen(open:boolean){this.overviewOpen=open;if(open)this.onBlur();}
  zoomBy(amount: number){this.desiredZoom=clamp(this.desiredZoom*amount,OCEAN_MIN_ZOOM,OCEAN_MAX_ZOOM);}
  goTo(x: number,z: number){this.onBlur();this.wake.reset();this.life.reset();this.target.set(clamp(x,-50000,50000),0,clamp(z,-50000,50000));this.callbacks.hover(null);this.updateCamera();this.stream();this.ensureWater();this.updateCamera();this.emitView();}
  arrive(view: OceanView){this.desiredZoom=clamp(view.zoom,OCEAN_MIN_ZOOM,OCEAN_MAX_ZOOM);this.goTo(view.x,view.z);}
  reset(){this.desiredZoom=1;this.goTo(HOME.x,HOME.z);}
  getView(): OceanView{return {x:this.target.x,z:this.target.z,zoom:this.desiredZoom};}

  private resize=()=>{
    const width=this.host.clientWidth,height=this.host.clientHeight;if(!width||!height)return;
    const aspect=width/height,vertical=OCEAN_HALF_HEIGHT;
    this.camera.left=-vertical*aspect;this.camera.right=vertical*aspect;this.camera.top=vertical;this.camera.bottom=-vertical;this.camera.updateProjectionMatrix();this.renderer.setSize(width,height);this.lastChunkBounds='';
  };
  private updateCamera(){this.camera.position.set(this.target.x,120,this.target.z+85);this.camera.lookAt(this.target);this.camera.zoom=this.zoom;this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();this.water.position.x=this.target.x;this.water.position.z=this.target.z;this.sun.position.set(this.target.x-14,25,this.target.z+12);this.sun.target.position.copy(this.target);}
  private stream(){
    const halfX=this.camera.right/this.zoom+32,halfZ=this.camera.top/this.zoom/.816+32;
    const x0=Math.floor((this.target.x-halfX)/CHUNK_SIZE),x1=Math.floor((this.target.x+halfX)/CHUNK_SIZE),z0=Math.floor((this.target.z-halfZ)/CHUNK_SIZE),z1=Math.floor((this.target.z+halfZ)/CHUNK_SIZE);
    const bounds=`${x0}:${x1}:${z0}:${z1}`;if(bounds===this.lastChunkBounds)return;this.lastChunkBounds=bounds;
    const wanted=new Set<string>();
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
      const key=`${x}:${z}`;wanted.add(key);
      if(!this.chunks.has(key)){const occupied=new Set(this.summaries.map(destination=>destination.siteId));const sites=sitesInChunk(x,z).filter(site=>occupied.has(site.id)||showScenery(site));const group=this.createChunk(sites,x*CHUNK_SIZE,z*CHUNK_SIZE);this.chunks.set(key,{group,sites,bounds:sites.map(islandBounds)});this.scene.add(group);}
    }
    for(const [key,chunk]of this.chunks)if(!wanted.has(key)){this.scene.remove(chunk.group);this.disposeGeometries(chunk.group);this.chunks.delete(key);}
    this.visibleSites=[...this.chunks.values()].flatMap(chunk=>chunk.sites);
    this.obstacles=[...this.chunks.values()].flatMap(chunk=>chunk.bounds);
    this.host.dataset.loadedChunks=String(this.chunks.size);this.host.dataset.sceneryCount=String(this.visibleSites.length);this.rebuildMarkers();
  }
  private createChunk(sites: Site[],originX: number,originZ: number): THREE.Group{
    const group=new THREE.Group();group.position.set(originX,0,originZ);
    const terrain: THREE.BufferGeometry[]=[],trees: THREE.BufferGeometry[]=[],trunks: THREE.BufferGeometry[]=[],rocks: THREE.BufferGeometry[]=[];
    const paint=(geometry:THREE.BufferGeometry,hex:string)=>{
      const color=new THREE.Color(hex),colors=new Float32Array(geometry.getAttribute('position').count*3);
      for(let i=0;i<colors.length;i+=3)colors.set([color.r,color.g,color.b],i);
      geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));return geometry;
    };
    for(const site of sites){
      const diameter=site.radius*2.75;
      const ground=new THREE.PlaneGeometry(diameter,diameter,36,36);ground.rotateX(-Math.PI/2);
      const positions=ground.getAttribute('position') as THREE.BufferAttribute,colors=new Float32Array(positions.count*3);
      const sand=new THREE.Color('#efdbad'),green=new THREE.Color(['#8bc281','#91c792','#a0c57d'][Math.floor(site.seed*3)]),dark=new THREE.Color('#639f73'),color=new THREE.Color();
      for(let i=0;i<positions.count;i++){
        const x=positions.getX(i)+site.x,z=positions.getZ(i)+site.z,h=previewHeight(site,x,z);
        positions.setXYZ(i,x-originX,h,z-originZ);
        color.copy(green).lerp(dark,.16+.12*Math.sin(x*.8+z*.6));color.lerp(sand,1-clamp((h-.3)*2.1,0,1));
        colors.set([color.r,color.g,color.b],i*3);
      }
      ground.setAttribute('color',new THREE.BufferAttribute(colors,3));ground.computeVertexNormals();terrain.push(ground);
      const count=5+Math.floor(site.seed*5);
      for(let i=0;i<count;i++){
        const angle=i*2.4+site.seed*9,r=site.radius*.56*Math.sqrt(i/count),x=site.x+Math.cos(angle)*r,z=site.z+Math.sin(angle)*r,h=previewHeight(site,x,z);
        if(h<.5)continue;
        const size=.65+randomAt(site.cellX,site.cellZ,i+404)*.4;
        const trunk=new THREE.CylinderGeometry(.07,.12,1.3,7);trunk.translate(x-originX,h+.6,z-originZ);trunks.push(trunk);
        if(site.seed>.6&&i%3!==0){
          for(let tier=0;tier<3;tier++){
            const crown=new THREE.ConeGeometry(size*(1-tier*.22),1.3,9).toNonIndexed();crown.translate(x-originX,h+1.1+tier*.53,z-originZ);
            trees.push(paint(crown,['#538d75','#649f78','#80b087'][tier]));
          }
        }else{
          for(let lobe=0;lobe<3;lobe++){
            const crown=new THREE.IcosahedronGeometry(size*(lobe?.7:1),1);
            crown.scale(1,1.12,.9);crown.rotateY(site.seed*5+lobe);
            crown.translate(x-originX+(lobe?Math.cos(lobe*3.7)*size*.6:0),h+1.5+(lobe?lobe*.24:0),z-originZ+(lobe?Math.sin(lobe*3.7)*size*.48:0));
            trees.push(paint(crown,['#68a47a','#85b882','#a2c98d'][(i+lobe)%3]));
          }
        }
      }
      for(let i=0;i<9;i++){
        const angle=i*2.4+site.seed*21,r=site.radius*(.74+randomAt(site.cellX,site.cellZ,i+881)*.26),x=site.x+Math.cos(angle)*r,z=site.z+Math.sin(angle)*r,h=previewHeight(site,x,z);
        if(h<.03||h>1.12)continue;
        const rock=new THREE.IcosahedronGeometry(.25+randomAt(site.cellX,site.cellZ,i+919)*.3,1);rock.scale(1.25,.65,.85);rock.rotateY(angle);rock.translate(x-originX,h+.12,z-originZ);
        rocks.push(paint(rock,['#8daaa0','#b9c4ad','#789e94'][i%3]));
      }
      for(let i=0;i<16;i++){
        const angle=i*2.4+site.seed*7,r=site.radius*.79*Math.sqrt(i/16),x=site.x+Math.cos(angle)*r,z=site.z+Math.sin(angle)*r,h=previewHeight(site,x,z);
        if(h<.6)continue;
        for(let petal=0;petal<3;petal++){
          const flower=new THREE.IcosahedronGeometry(.065+(i%3)*.012,0);flower.translate(x-originX+Math.cos(petal*2.1)*.09,h+.09+petal*.015,z-originZ+Math.sin(petal*2.1)*.09);
          trees.push(paint(flower,['#f3e3a9','#e8b9a4','#c1b8d7'][i%3]));
        }
      }
    }
    for(const [geometries,material]of [[terrain,this.ground],[trees,this.leaves],[trunks,this.trunks],[rocks,this.stone]] as [THREE.BufferGeometry[],THREE.Material][]){
      if(geometries.length){const merged=mergeGeometries(geometries,false);if(merged){const mesh=new THREE.Mesh(merged,material);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);}for(const geometry of geometries)geometry.dispose();}
    }
    return group;
  }
  private rebuildMarkers(){
    this.disposeGeometries(this.markers);this.markers.clear();
    let highlights=0;
    const visible=new Set(this.visibleSites.map(site=>site.id));
    for(const destination of this.summaries){
      if(!visible.has(destination.siteId))continue;const site=siteFromId(destination.siteId);if(!site)continue;
      const group=new THREE.Group();group.position.set(site.x,0,site.z);
      // Find the front beach rather than floating a dock at a guessed island radius.
      let inner=0,outer=site.radius*1.4;
      for(let i=0;i<12;i++){const middle=(inner+outer)/2;if(previewHeight(site,site.x,site.z+middle)>.15)inner=middle;else outer=middle;}
      const dockZ=(inner+outer)/2+.65;
      group.userData.destinationId=destination.id;group.userData.dockZ=dockZ;
      for(let i=0;i<7;i++){
        const plank=new THREE.Mesh(new THREE.BoxGeometry(1.15,.1,.25),this.dockMaterial);plank.position.set(0,.35,dockZ+(i-3)*.28);plank.castShadow=true;plank.receiveShadow=true;group.add(plank);
      }
      for(const side of [-1,1])for(const end of [-1,1]){
        const post=new THREE.Mesh(new THREE.CylinderGeometry(.065,.085,.9,6),this.poleMaterial);post.position.set(side*.5,.15,dockZ+end*.73);post.castShadow=true;group.add(post);
      }
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.045,.06,1.85,6),this.poleMaterial);pole.position.set(-.65,1.24,dockZ-.4);pole.castShadow=true;
      const flag=new THREE.Mesh(new THREE.PlaneGeometry(.85,.5),this.flagMaterial);flag.position.set(-.22,1.92,dockZ-.4);
      const selected=destination.id===this.selectedId;
      group.add(pole,flag);
      if(selected){
        const ring=new THREE.Mesh(new THREE.RingGeometry(site.radius+1.3,site.radius+1.52,64),this.focusMaterial);ring.rotation.x=-Math.PI/2;ring.position.y=.11;group.add(ring);highlights++;
      }
      this.markers.add(group);
    }
    this.host.dataset.visitableCount=String(this.markers.children.length);
    this.host.dataset.ownedDockCount=String(this.markers.children.length);this.host.dataset.searchHighlightCount=String(highlights);
  }
  private hit(e: {clientX:number;clientY:number}): OceanDestination | null {
    const rect=this.renderer.domElement.getBoundingClientRect();this.pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);this.raycaster.setFromCamera(this.pointer,this.camera);
    const point=new THREE.Vector3();if(!this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),point))return null;
    for(const destination of this.summaries){
      const site=siteFromId(destination.siteId);if(!site)continue;
      if(Math.hypot(point.x-site.x,point.z-site.z)<site.radius+1.3)return destination;
      const marker=this.markers.children.find(marker=>marker.userData.destinationId===destination.id);
      if(marker&&Math.abs(point.x-site.x)<.8&&Math.abs(point.z-site.z-marker.userData.dockZ)<1.15)return destination;
    }
    return null;
  }
  private hover(e: PointerEvent){
    const destination=this.hit(e);this.renderer.domElement.style.cursor=destination?'pointer':SAIL_CURSOR;
    const key=destination?`${destination.id}:${Math.round(e.clientX/4)}:${Math.round(e.clientY/4)}`:null;
    if(key!==this.lastHover){this.lastHover=key;this.callbacks.hover(destination?{destination,left:e.clientX,top:e.clientY}:null);}
  }
  private onDown=(e: PointerEvent)=>{
    if(!this.controlsEnabled||e.button!==0)return;
    this.renderer.domElement.focus({preventScroll:true});this.renderer.domElement.setPointerCapture(e.pointerId);this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});this.callbacks.hover(null);
    this.renderer.domElement.style.cursor=SAIL_CURSOR;this.touchSteering=e.pointerType==='touch';
    if(this.pointers.size>1){this.gesture='pinch';this.pinchDistance=this.getPinch();this.moved=true;this.holdCursor.style.display='none';return;}
    this.gesture='steer';this.down={x:e.clientX,y:e.clientY};this.heldSince=e.timeStamp;this.moved=false;
  };
  private onMove=(e: PointerEvent)=>{
    if(this.pointers.has(e.pointerId))this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(this.gesture==='pinch'){const d=this.getPinch();if(this.pinchDistance>0&&d>0)this.zoomBy(d/this.pinchDistance);this.pinchDistance=d;return;}
    if(this.gesture==='steer'){
      if(Math.hypot(e.clientX-this.down.x,e.clientY-this.down.y)>7)this.moved=true;
      this.callbacks.hover(null);return;
    }
    if(e.pointerType!=='touch')this.hover(e);
  };
  private onUp=(e: PointerEvent)=>{
    const tap=this.gesture==='steer'&&!this.moved&&e.timeStamp-this.heldSince<HOLD_TO_SAIL_MS;
    this.pointers.delete(e.pointerId);this.gesture=this.pointers.size?'pinch':'none';this.holdCursor.style.display='none';this.renderer.domElement.style.cursor=SAIL_CURSOR;this.emitView(true);
    if(this.renderer.domElement.hasPointerCapture(e.pointerId))this.renderer.domElement.releasePointerCapture(e.pointerId);
    if(tap&&e.button===0){const destination=this.hit(e);this.audio.tap(!!destination);if(destination){if(e.pointerType==='touch')this.callbacks.hover({destination,left:e.clientX,top:e.clientY,touch:true});else this.callbacks.visit(destination.id);}}
  };
  private onCancel=(e: PointerEvent)=>{this.pointers.delete(e.pointerId);this.holdCursor.style.display='none';if(!this.pointers.size){this.gesture='none';this.emitView(true);}};
  private onLeave=(e: PointerEvent)=>{if(e.pointerType!=='touch'&&!this.pointers.size){this.callbacks.hover(null);this.lastHover=null;}};
  private onBlur=()=>{this.pointers.clear();this.keys.clear();this.gesture='none';this.sailing=false;this.holdCursor.style.display='none';};
  private onVisibility=()=>{if(document.hidden)this.onBlur();this.audio.visibility(document.hidden);};
  private onWheel=(e: WheelEvent)=>{e.preventDefault();this.zoomBy(Math.exp(-clamp(e.deltaY,-100,100)*.0015));this.callbacks.hover(null);};
  private onContext=(e: Event)=>e.preventDefault();
  private onContextLost=(e: Event)=>{e.preventDefault();cancelAnimationFrame(this.frame);this.callbacks.error('The sea renderer was interrupted. Your islands are saved locally; reload to continue.');};
  private onKey=(e: KeyboardEvent)=>{
    if(!this.controlsEnabled||e.ctrlKey||e.metaKey||e.altKey||(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,[contenteditable="true"]')))return;
    const key=e.key.toLowerCase();
    if(['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].includes(key)){this.keys.add(key);this.callbacks.hover(null);}
    else if(e.key==='+'||e.key==='=')this.zoomBy(1.2);
    else if(e.key==='-')this.zoomBy(1/1.2);
    else return;e.preventDefault();
  };
  private onKeyUp=(e: KeyboardEvent)=>{this.keys.delete(e.key.toLowerCase());if(!this.keys.size)this.emitView(true);};
  private ensureWater(){const point=waterPosition({x:this.target.x,z:this.target.z},this.obstacles);this.target.set(point.x,0,point.z);}
  private moveBoat(dt: number,now: number){
    this.sailing=false;if(!this.controlsEnabled)return;
    if(this.touchSteering&&this.gesture==='steer'&&now-this.heldSince>=HOLD_TO_SAIL_MS){
      const pointer=[...this.pointers.values()][0];if(pointer){const rect=this.host.getBoundingClientRect();this.holdCursor.style.left=`${pointer.x-rect.left}px`;this.holdCursor.style.top=`${pointer.y-rect.top}px`;this.holdCursor.style.display='block';}
    }
    let x=Number(this.keys.has('d')||this.keys.has('arrowright'))-Number(this.keys.has('a')||this.keys.has('arrowleft'));
    let z=Number(this.keys.has('s')||this.keys.has('arrowdown'))-Number(this.keys.has('w')||this.keys.has('arrowup'));
    if(!x&&!z&&this.gesture==='steer'&&now-this.heldSince>=HOLD_TO_SAIL_MS){
      const pointer=[...this.pointers.values()][0],rect=this.renderer.domElement.getBoundingClientRect();
      if(pointer){const dx=pointer.x-rect.left-rect.width/2,dy=pointer.y-rect.top-rect.height/2;if(Math.hypot(dx,dy)>STEER_DEAD_ZONE){x=dx;z=dy/(120/Math.hypot(120,85));}}
    }
    if(!x&&!z)return;
    const next=sailStep({x:this.target.x,z:this.target.z},{x,z},BOAT_SPEED*dt,this.obstacles);
    next.x=clamp(next.x,-50000,50000);next.z=clamp(next.z,-50000,50000);
    const dx=next.x-this.target.x,dz=next.z-this.target.z;
    if(Math.hypot(dx,dz)>.00001){this.desiredHeading=Math.atan2(dx,dz);this.sailing=true;this.target.set(next.x,0,next.z);this.callbacks.hover(null);}
  }
  private getPinch(){const p=[...this.pointers.values()];return p.length>1?Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y):0;}
  private emitView(force=false){const view=this.getView(),key=`${view.x.toFixed(1)}:${view.z.toFixed(1)}:${view.zoom.toFixed(3)}`;if(force||key!==this.lastView){this.lastView=key;this.callbacks.view(view,regionAt(view.x,view.z),densityAt(view.x,view.z));}}
  private makeBoat(){
    const wood=new THREE.MeshStandardMaterial({color:'#a17b52',roughness:.9}),inside=new THREE.MeshStandardMaterial({color:'#d2b78d',roughness:1}),trim=new THREE.MeshStandardMaterial({color:'#ede0b7',roughness:1});this.boatMaterials.push(wood,inside,trim);
    const outline=new THREE.Shape();outline.moveTo(0,-1.9);outline.bezierCurveTo(.7,-1.4,.85,.5,.55,1.4);outline.quadraticCurveTo(0,1.8,-.55,1.4);outline.bezierCurveTo(-.85,.5,-.7,-1.4,0,-1.9);
    const hull=new THREE.ExtrudeGeometry(outline,{depth:.24,bevelEnabled:true,bevelThickness:.09,bevelSize:.12,bevelSegments:3,steps:1});hull.rotateX(-Math.PI/2);
    const shell=new THREE.Mesh(hull,wood);shell.castShadow=true;shell.receiveShadow=true;this.boat.add(shell);
    const floor=new THREE.ShapeGeometry(outline,24);floor.rotateX(-Math.PI/2);floor.scale(.75,1,.81);const inner=new THREE.Mesh(floor,inside);inner.position.y=.345;this.boat.add(inner);
    for(const z of [-.65,.45]){const bench=new THREE.Mesh(new THREE.BoxGeometry(1.1,.1,.23),trim);bench.position.set(0,.43,z);bench.castShadow=true;this.boat.add(bench);}
    this.boat.scale.setScalar(BOAT_SCALE);this.boat.rotation.y=Math.PI;this.host.dataset.boatPresent='true';
  }
  private emitGuide(){
    const destination=this.summaries.find(destination=>destination.id===this.selectedId),site=destination?siteFromId(destination.siteId):null;
    if(!site){if(this.guideKey!=='none'){this.guideKey='none';this.callbacks.guide(null);}return;}
    const projected=new THREE.Vector3(site.x,.5,site.z).project(this.camera);
    const guide=guideAt((projected.x*.5+.5)*this.host.clientWidth,(-projected.y*.5+.5)*this.host.clientHeight,this.host.clientWidth,this.host.clientHeight,Math.hypot(site.x-this.target.x,site.z-this.target.z));
    const key=`${Math.round(guide.x)}:${Math.round(guide.y)}:${Math.round(guide.angle)}:${guide.onScreen}:${Math.round(guide.distance)}`;
    if(key!==this.guideKey){this.guideKey=key;this.callbacks.guide(guide);}
  }
  private updateWaterSites(){
    const closest=[...this.visibleSites].sort((a,b)=>Math.hypot(a.x-this.target.x,a.z-this.target.z)-Math.hypot(b.x-this.target.x,b.z-this.target.z)).slice(0,12);
    this.water.material.uniforms.uSiteCount.value=closest.length;
    const uniforms=this.water.material.uniforms.uSites.value as THREE.Vector4[];
    closest.forEach((site,i)=>uniforms[i].set(site.x,site.z,site.radius,site.seed));
    const visible=this.visibleSites.filter(site=>{const p=new THREE.Vector3(site.x,.4,site.z).project(this.camera);return Math.abs(p.x)<1&&Math.abs(p.y)<1;});
    this.host.dataset.visibleIslands=String(visible.length);
  }
  private animate=(now: number)=>{
    if(this.disposed)return;const dt=Math.min((now-this.lastTime)/1000||.016,.05);this.lastTime=now;
    if(!document.hidden&&!this.overviewOpen){const t=this.reducedMotion?0:(now-this.time)/1000;
      this.ensureWater();this.moveBoat(dt,now);this.zoom+=(this.desiredZoom-this.zoom)*(this.reducedMotion?1:Math.min(1,dt*9));this.updateCamera();this.stream();this.emitView();this.emitGuide();this.updateWaterSites();this.water.material.uniforms.uTime.value=t;
      this.boat.rotation.y=this.reducedMotion?this.desiredHeading:easeBoatHeading(this.boat.rotation.y,this.desiredHeading,dt,BOAT_TURN_RESPONSE);
      this.boat.position.set(this.target.x,.12,this.target.z);this.focusMaterial.opacity=this.reducedMotion ? .5 : .42+Math.sin(t*1.8)*.14;
      this.water.material.uniforms.uBoat.value.set(this.target.x,this.target.z,this.boat.rotation.y);this.water.material.uniforms.uMoving.value=this.sailing?1:0;
      this.water.material.uniforms.uView.value.set(this.target.x,this.target.z);this.wind.value=t;
      this.wake.update(this.target.x,this.target.z,this.boat.rotation.y,t,this.sailing,this.reducedMotion);
      this.life.update(t,this.target.x,this.target.z,this.camera,this.visibleSites,this.reducedMotion,pan=>this.audio.gull(pan));
      this.audio.update(this.sailing);this.host.dataset.audioState=this.audio.state;this.host.dataset.wakePoints=String(this.wake.count);
      this.host.dataset.sailing=String(this.sailing);this.host.dataset.boatHeading=String(this.boat.rotation.y);this.host.dataset.boatX=String(this.target.x);this.host.dataset.boatZ=String(this.target.z);
      this.renderer.render(this.scene,this.camera);if(this.firstFrame){this.firstFrame=false;this.host.dataset.ready='true';this.callbacks.ready();}
    }else if(!document.hidden)this.audio.update(false);
    this.frame=requestAnimationFrame(this.animate);
  };
  private disposeGeometries(group: THREE.Object3D){group.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});}
  dispose(){
    this.disposed=true;cancelAnimationFrame(this.frame);this.observers.disconnect();this.callbacks.view(this.getView(),regionAt(this.target.x,this.target.z),densityAt(this.target.x,this.target.z));
    const c=this.renderer.domElement;c.removeEventListener('pointerdown',this.onDown);c.removeEventListener('pointermove',this.onMove);c.removeEventListener('pointerup',this.onUp);c.removeEventListener('pointercancel',this.onCancel);c.removeEventListener('lostpointercapture',this.onCancel);c.removeEventListener('pointerleave',this.onLeave);c.removeEventListener('wheel',this.onWheel);c.removeEventListener('contextmenu',this.onContext);c.removeEventListener('webglcontextlost',this.onContextLost);c.removeEventListener('blur',this.onBlur);window.removeEventListener('keydown',this.onKey);window.removeEventListener('keyup',this.onKeyUp);window.removeEventListener('blur',this.onBlur);document.removeEventListener('visibilitychange',this.onVisibility);
    this.scene.remove(this.life.group,this.wake.mesh);this.life.dispose();this.wake.dispose();
    this.disposeGeometries(this.scene);this.water.material.dispose();this.ground.dispose();this.leaves.dispose();this.trunks.dispose();this.stone.dispose();this.flagMaterial.dispose();this.poleMaterial.dispose();this.dockMaterial.dispose();this.focusMaterial.dispose();this.sun.shadow.dispose();this.boatMaterials.forEach(material=>material.dispose());
    this.renderer.dispose();c.remove();this.holdCursor.remove();
  }
}
