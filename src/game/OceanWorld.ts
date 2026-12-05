import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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
  private birdLife = new THREE.Group();
  private ground = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95});
  private leaves = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95});
  private trunks = new THREE.MeshStandardMaterial({color:'#957b55',roughness:1});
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
  private ringMaterial = new THREE.MeshBasicMaterial({color:'#e9e7be',transparent:true,opacity:.45,depthWrite:false});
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
  private obstacles: SeaBounds[] = [];
  private sailing = false;
  private pinchDistance = 0;
  private moved = false;
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private visibleSites: Site[] = [];
  private lastHover: string | null = null;

  constructor(host: HTMLElement, summaries: OceanDestination[], view: OceanView, callbacks: Callbacks) {
    this.host=host;this.callbacks=callbacks;this.summaries=summaries;
    this.target.set(view.x,0,view.z);this.zoom=this.desiredZoom=clamp(view.zoom,OCEAN_MIN_ZOOM,OCEAN_MAX_ZOOM);
    this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));this.renderer.setClearColor('#80bdbd');
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.18;
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    const canvas=this.renderer.domElement;canvas.dataset.testid='ocean-canvas';canvas.setAttribute('aria-label','Sail with WASD or arrow keys, or hold toward a direction. Scroll or pinch to zoom. Tap a story island to visit.');canvas.tabIndex=0;canvas.style.cursor=SAIL_CURSOR;host.appendChild(canvas);
    this.holdCursor.className='sea-steer-cursor';this.holdCursor.setAttribute('aria-hidden','true');this.holdCursor.innerHTML=SAIL_CURSOR_SVG;host.appendChild(this.holdCursor);
    this.scene.add(new THREE.HemisphereLight('#fff5df','#6e9a8a',2.4));
    this.sun.castShadow=true;this.sun.shadow.mapSize.set(1536,1536);this.sun.shadow.camera.left=-65;this.sun.shadow.camera.right=65;this.sun.shadow.camera.top=65;this.sun.shadow.camera.bottom=-65;this.sun.shadow.normalBias=.035;this.sun.shadow.bias=-.0001;this.sun.shadow.radius=4;
    this.scene.add(this.sun,this.sun.target);
    this.water=new THREE.Mesh(new THREE.PlaneGeometry(1800,1800),new THREE.ShaderMaterial({
      uniforms:{uTime:{value:0},uSites:{value:Array.from({length:12},()=>new THREE.Vector4())},uSiteCount:{value:0},uBoat:{value:new THREE.Vector3()},uMoving:{value:0}},
      vertexShader:'varying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:`varying vec2 p;uniform float uTime;uniform vec4 uSites[12];uniform int uSiteCount;uniform vec3 uBoat;uniform float uMoving;
        float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
        float terrain(vec4 s){vec2 d=p-s.xy;float r=s.w*6.2831853;vec2 q=vec2(d.x*cos(r)+d.y*sin(r),-d.x*sin(r)+d.y*cos(r))/vec2(1.02+s.w*.1,.72+s.w*.13);
          float a=atan(q.y,q.x),c=a-s.w*5.;float notch=exp(-pow(atan(sin(c),cos(c)),2.)*5.);
          float coast=1.+.13*sin(a*3.+s.w*15.)+.07*sin(a*5.-s.w*11.)-.22*notch;
          return clamp((coast-length(q)/s.z)*3.4,-.5,1.4)+.035*sin(q.x*.8+s.w*9.)*sin(q.y*.7);}
        void main(){float a=n(p*.035+vec2(uTime*.003,0.));vec3 col=mix(vec3(.22,.49,.52),vec3(.34,.61,.61),a);
          float wave=sin(p.x*.62+p.y*.28+sin(p.y*.45-uTime*.12)*.5+uTime*.24);
          float wave2=sin(p.y*1.05-p.x*.18-uTime*.19);
          col+=pow(max(0.,wave*wave2),26.)*.018*(.3+n(p*.12));
          float h=-.6;for(int i=0;i<12;i++){if(i>=uSiteCount)break;h=max(h,terrain(uSites[i]));}
          float shallows=smoothstep(-.45,.08,h);col=mix(col,vec3(.49,.73,.69),shallows*.65);
          float foam=smoothstep(-.03,.055,h)*(1.-smoothstep(.055,.16,h));
          col=mix(col,vec3(.84,.88,.75),foam*(.38+.1*sin(uTime*.6+p.x*1.4+p.y)));
          vec2 boatDelta=p-uBoat.xy;float heading=uBoat.z;
          vec2 wake=vec2(boatDelta.x*cos(heading)-boatDelta.y*sin(heading),boatDelta.x*sin(heading)+boatDelta.y*cos(heading));
          float oval=length(wake/vec2(1.,1.45));
          float ripple=pow(.5+.5*sin(oval*9.-uTime*1.2),8.)*exp(-oval*1.35)*smoothstep(.5,1.,oval);
          float trail=exp(-pow(wake.x/(.3+max(0.,-wake.y)*.28),2.)*2.)*smoothstep(.2,1.,-wake.y)*exp(-abs(wake.y)*.7)*uMoving;
          col=mix(col,vec3(.74,.84,.76),ripple*.16+trail*.14);
          gl_FragColor=vec4(col,1.);#include <colorspace_fragment>
        }`.replace(';#include',';\n#include'),
    }));
    this.water.rotation.x=-Math.PI/2;this.water.position.y=.07;this.scene.add(this.water,this.markers,this.birdLife,this.boat);
    this.makeBoat();this.makeBirds();this.observers=new ResizeObserver(this.resize);this.observers.observe(host);this.resize();this.updateCamera();this.stream();this.rebuildMarkers();
    canvas.addEventListener('pointerdown',this.onDown);canvas.addEventListener('pointermove',this.onMove);canvas.addEventListener('pointerup',this.onUp);canvas.addEventListener('pointercancel',this.onCancel);canvas.addEventListener('lostpointercapture',this.onCancel);canvas.addEventListener('pointerleave',this.onLeave);canvas.addEventListener('wheel',this.onWheel,{passive:false});canvas.addEventListener('contextmenu',this.onContext);canvas.addEventListener('webglcontextlost',this.onContextLost);canvas.addEventListener('blur',this.onBlur);window.addEventListener('keydown',this.onKey);window.addEventListener('keyup',this.onKeyUp);window.addEventListener('blur',this.onBlur);document.addEventListener('visibilitychange',this.onVisibility);
    this.frame=requestAnimationFrame(this.animate);
  }

  setDestinations(summaries: OceanDestination[]) {
    this.summaries=summaries;
    for(const chunk of this.chunks.values()){this.scene.remove(chunk.group);this.disposeGeometries(chunk.group);}this.chunks.clear();this.lastChunkBounds='';this.stream();
  }
  setDestination(id: string | null){this.selectedId=id;this.host.dataset.destinationId=id??'';this.guideKey='';this.rebuildMarkers();this.emitGuide();}
  setControlsEnabled(enabled: boolean){this.controlsEnabled=enabled;if(!enabled)this.onBlur();}
  zoomBy(amount: number){this.desiredZoom=clamp(this.desiredZoom*amount,OCEAN_MIN_ZOOM,OCEAN_MAX_ZOOM);}
  goTo(x: number,z: number){this.onBlur();this.target.set(clamp(x,-50000,50000),0,clamp(z,-50000,50000));this.callbacks.hover(null);this.updateCamera();this.stream();this.ensureWater();this.updateCamera();this.emitView();}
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
    const terrain: THREE.BufferGeometry[]=[],trees: THREE.BufferGeometry[]=[],trunks: THREE.BufferGeometry[]=[];
    for(const site of sites){
      const diameter=site.radius*2.75;
      const ground=new THREE.PlaneGeometry(diameter,diameter,36,36);ground.rotateX(-Math.PI/2);
      const positions=ground.getAttribute('position') as THREE.BufferAttribute,colors=new Float32Array(positions.count*3);
      const sand=new THREE.Color('#dfcda5'),green=new THREE.Color('#99b77d'),dark=new THREE.Color('#7f9d68'),color=new THREE.Color();
      for(let i=0;i<positions.count;i++){
        const x=positions.getX(i)+site.x,z=positions.getZ(i)+site.z,h=previewHeight(site,x,z);
        positions.setXYZ(i,x-originX,h,z-originZ);
        color.copy(green).lerp(dark,.2+.12*Math.sin(x*.8+z*.6));color.lerp(sand,1-clamp((h-.25)*2.3,0,1));
        colors.set([color.r,color.g,color.b],i*3);
      }
      ground.setAttribute('color',new THREE.BufferAttribute(colors,3));ground.computeVertexNormals();terrain.push(ground);
      const count=5+Math.floor(site.seed*5);
      for(let i=0;i<count;i++){
        const angle=i*2.4+site.seed*9,r=site.radius*.56*Math.sqrt(i/count),x=site.x+Math.cos(angle)*r,z=site.z+Math.sin(angle)*r,h=previewHeight(site,x,z);
        if(h<.5)continue;
        const size=.65+randomAt(site.cellX,site.cellZ,i+404)*.4;
        const trunk=new THREE.CylinderGeometry(.07,.12,1.3,7);trunk.translate(x-originX,h+.6,z-originZ);trunks.push(trunk);
        const crown=new THREE.IcosahedronGeometry(size,2);crown.scale(1,1.15,.9);crown.translate(x-originX,h+1.5,z-originZ);
        const leafColor=new THREE.Color(['#779962','#8eaa6c','#a7bb7f'][i%3]);const leafColors=new Float32Array(crown.getAttribute('position').count*3);
        for(let j=0;j<leafColors.length;j+=3)leafColors.set([leafColor.r,leafColor.g,leafColor.b],j);
        crown.setAttribute('color',new THREE.BufferAttribute(leafColors,3));trees.push(crown);
      }
    }
    for(const [geometries,material]of [[terrain,this.ground],[trees,this.leaves],[trunks,this.trunks]] as [THREE.BufferGeometry[],THREE.Material][]){
      if(geometries.length){const merged=mergeGeometries(geometries,false);if(merged){const mesh=new THREE.Mesh(merged,material);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);}for(const geometry of geometries)geometry.dispose();}
    }
    return group;
  }
  private rebuildMarkers(){
    this.disposeGeometries(this.markers);this.markers.clear();
    const visible=new Set(this.visibleSites.map(site=>site.id));
    for(const destination of this.summaries){
      if(!visible.has(destination.siteId))continue;const site=siteFromId(destination.siteId);if(!site)continue;
      const group=new THREE.Group();group.position.set(site.x,0,site.z);
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.065,.08,2.9,6),this.poleMaterial);pole.position.set(.2,2.1,0);
      const flag=new THREE.Mesh(new THREE.PlaneGeometry(1.65,.85),this.flagMaterial);flag.position.set(1,3.05,0);
      const selected=destination.id===this.selectedId;
      const ring=new THREE.Mesh(new THREE.RingGeometry(site.radius+1,site.radius+(selected?1.22:1.1),64),selected?this.focusMaterial:this.ringMaterial);ring.rotation.x=-Math.PI/2;ring.position.y=.11;
      group.add(pole,flag,ring);this.markers.add(group);
    }
    this.host.dataset.visitableCount=String(this.markers.children.length);
  }
  private hit(e: {clientX:number;clientY:number}): OceanDestination | null {
    const rect=this.renderer.domElement.getBoundingClientRect();this.pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);this.raycaster.setFromCamera(this.pointer,this.camera);
    const point=new THREE.Vector3();if(!this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),point))return null;
    for(const destination of this.summaries){const site=siteFromId(destination.siteId);if(site&&Math.hypot(point.x-site.x,point.z-site.z)<site.radius+1.3)return destination;}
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
    this.gesture='steer';this.down={x:e.clientX,y:e.clientY};this.heldSince=performance.now();this.moved=false;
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
    const tap=this.gesture==='steer'&&!this.moved&&performance.now()-this.heldSince<HOLD_TO_SAIL_MS;
    this.pointers.delete(e.pointerId);this.gesture=this.pointers.size?'pinch':'none';this.holdCursor.style.display='none';this.renderer.domElement.style.cursor=SAIL_CURSOR;this.emitView();
    if(this.renderer.domElement.hasPointerCapture(e.pointerId))this.renderer.domElement.releasePointerCapture(e.pointerId);
    if(tap&&e.button===0){const destination=this.hit(e);if(destination){if(e.pointerType==='touch')this.callbacks.hover({destination,left:e.clientX,top:e.clientY,touch:true});else this.callbacks.visit(destination.id);}}
  };
  private onCancel=(e: PointerEvent)=>{this.pointers.delete(e.pointerId);this.holdCursor.style.display='none';if(!this.pointers.size)this.gesture='none';};
  private onLeave=(e: PointerEvent)=>{if(e.pointerType!=='touch'&&!this.pointers.size){this.callbacks.hover(null);this.lastHover=null;}};
  private onBlur=()=>{this.pointers.clear();this.keys.clear();this.gesture='none';this.sailing=false;this.holdCursor.style.display='none';};
  private onVisibility=()=>{if(document.hidden)this.onBlur();};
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
  private onKeyUp=(e: KeyboardEvent)=>{this.keys.delete(e.key.toLowerCase());};
  private ensureWater(){const point=waterPosition({x:this.target.x,z:this.target.z},this.obstacles);this.target.set(point.x,0,point.z);}
  private moveBoat(dt: number,now: number){
    this.sailing=false;if(!this.controlsEnabled)return;
    if(this.touchSteering&&this.gesture==='steer'&&now-this.heldSince>=HOLD_TO_SAIL_MS){
      const pointer=[...this.pointers.values()][0];if(pointer){const rect=this.host.getBoundingClientRect();this.holdCursor.style.left=`${pointer.x-rect.left}px`;this.holdCursor.style.top=`${pointer.y-rect.top}px`;this.holdCursor.style.display='block';}
    }
    let x=Number(this.keys.has('d')||this.keys.has('arrowright'))-Number(this.keys.has('a')||this.keys.has('arrowleft'));
    let z=Number(this.keys.has('s')||this.keys.has('arrowdown'))-Number(this.keys.has('w')||this.keys.has('arrowup'));
    if(!x&&!z&&this.gesture==='steer'&&now-this.heldSince>=HOLD_TO_SAIL_MS){
      this.moved=true;const pointer=[...this.pointers.values()][0],rect=this.renderer.domElement.getBoundingClientRect();
      if(pointer){const dx=pointer.x-rect.left-rect.width/2,dy=pointer.y-rect.top-rect.height/2;if(Math.hypot(dx,dy)>STEER_DEAD_ZONE){x=dx;z=dy/(120/Math.hypot(120,85));}}
    }
    if(!x&&!z)return;
    const next=sailStep({x:this.target.x,z:this.target.z},{x,z},BOAT_SPEED*dt,this.obstacles);
    next.x=clamp(next.x,-50000,50000);next.z=clamp(next.z,-50000,50000);
    const dx=next.x-this.target.x,dz=next.z-this.target.z;
    if(Math.hypot(dx,dz)>.00001){this.desiredHeading=Math.atan2(dx,dz);this.sailing=true;this.target.set(next.x,0,next.z);this.callbacks.hover(null);}
  }
  private getPinch(){const p=[...this.pointers.values()];return p.length>1?Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y):0;}
  private emitView(){const view=this.getView(),key=`${view.x.toFixed(1)}:${view.z.toFixed(1)}:${view.zoom.toFixed(3)}`;if(key!==this.lastView){this.lastView=key;this.callbacks.view(view,regionAt(view.x,view.z),densityAt(view.x,view.z));}}
  private makeBirds(){
    const material=new THREE.MeshBasicMaterial({color:'#eef0dc',side:THREE.DoubleSide});
    for(let i=0;i<4;i++){const shape=new THREE.Shape();shape.moveTo(-.8,0);shape.lineTo(0,.2);shape.lineTo(.8,0);shape.lineTo(0,-.12);shape.closePath();const bird=new THREE.Mesh(new THREE.ShapeGeometry(shape),material);bird.rotation.x=-Math.PI/2;this.birdLife.add(bird);}
  }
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
    if(!document.hidden){const t=this.reducedMotion?0:(now-this.time)/1000;
      this.ensureWater();this.moveBoat(dt,now);this.zoom+=(this.desiredZoom-this.zoom)*(this.reducedMotion?1:Math.min(1,dt*9));this.updateCamera();this.stream();this.emitView();this.emitGuide();this.updateWaterSites();this.water.material.uniforms.uTime.value=t;
      this.boat.rotation.y=this.reducedMotion?this.desiredHeading:easeBoatHeading(this.boat.rotation.y,this.desiredHeading,dt,BOAT_TURN_RESPONSE);
      this.boat.position.set(this.target.x,.12,this.target.z);this.focusMaterial.opacity=this.reducedMotion ? .5 : .42+Math.sin(t*1.8)*.14;
      this.water.material.uniforms.uBoat.value.set(this.target.x,this.target.z,this.boat.rotation.y);this.water.material.uniforms.uMoving.value=this.sailing?1:0;
      this.host.dataset.sailing=String(this.sailing);this.host.dataset.boatHeading=String(this.boat.rotation.y);this.host.dataset.boatX=String(this.target.x);this.host.dataset.boatZ=String(this.target.z);
      this.birdLife.visible=!this.reducedMotion;this.birdLife.children.forEach((bird,i)=>{bird.position.set(this.target.x+Math.cos(t*.035+i*1.6)*65,9+i,this.target.z+Math.sin(t*.035+i*1.6)*48);bird.rotation.y=-t*.035-i*1.6;});
      this.renderer.render(this.scene,this.camera);if(this.firstFrame){this.firstFrame=false;this.host.dataset.ready='true';this.callbacks.ready();}
    }
    this.frame=requestAnimationFrame(this.animate);
  };
  private disposeGeometries(group: THREE.Object3D){group.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});}
  dispose(){
    this.disposed=true;cancelAnimationFrame(this.frame);this.observers.disconnect();this.callbacks.view(this.getView(),regionAt(this.target.x,this.target.z),densityAt(this.target.x,this.target.z));
    const c=this.renderer.domElement;c.removeEventListener('pointerdown',this.onDown);c.removeEventListener('pointermove',this.onMove);c.removeEventListener('pointerup',this.onUp);c.removeEventListener('pointercancel',this.onCancel);c.removeEventListener('lostpointercapture',this.onCancel);c.removeEventListener('pointerleave',this.onLeave);c.removeEventListener('wheel',this.onWheel);c.removeEventListener('contextmenu',this.onContext);c.removeEventListener('webglcontextlost',this.onContextLost);c.removeEventListener('blur',this.onBlur);window.removeEventListener('keydown',this.onKey);window.removeEventListener('keyup',this.onKeyUp);window.removeEventListener('blur',this.onBlur);document.removeEventListener('visibilitychange',this.onVisibility);
    this.disposeGeometries(this.scene);this.water.material.dispose();this.ground.dispose();this.leaves.dispose();this.trunks.dispose();this.flagMaterial.dispose();this.poleMaterial.dispose();this.ringMaterial.dispose();this.focusMaterial.dispose();this.sun.shadow.dispose();this.boatMaterials.forEach(material=>material.dispose());
    const bird=this.birdLife.children[0] as THREE.Mesh|undefined;if(bird)(bird.material as THREE.Material).dispose();this.renderer.dispose();c.remove();this.holdCursor.remove();
  }
}
