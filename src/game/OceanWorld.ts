import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CHUNK_SIZE, densityAt, HOME, randomAt, regionAt, sitesInChunk, siteFromId, type OceanDestination, type OceanView, type Site } from './ocean';

interface HoverInfo { destination: OceanDestination; left: number; top: number; touch?: boolean }
interface Callbacks {
  hover: (info: HoverInfo | null) => void;
  visit: (id: string) => void;
  view: (view: OceanView, region: string, density: number) => void;
  ready: () => void;
  error: (message: string) => void;
}

interface Chunk { group: THREE.Group; sites: Site[] }
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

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
  private sand = new THREE.MeshStandardMaterial({color:'#ddcba1',roughness:1});
  private grass = new THREE.MeshStandardMaterial({color:'#92af75',roughness:1});
  private leaves = new THREE.MeshStandardMaterial({color:'#709366',roughness:1});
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
  private gesture: 'none'|'pan'|'pinch' = 'none';
  private down = {x:0,y:0};
  private last = {x:0,y:0};
  private pinchDistance = 0;
  private moved = false;
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private visibleSites: Site[] = [];
  private lastHover: string | null = null;

  constructor(host: HTMLElement, summaries: OceanDestination[], view: OceanView, callbacks: Callbacks) {
    this.host=host;this.callbacks=callbacks;this.summaries=summaries;
    this.target.set(view.x,0,view.z);this.zoom=this.desiredZoom=view.zoom;
    this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));this.renderer.setClearColor('#80bdbd');
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;
    const canvas=this.renderer.domElement;canvas.dataset.testid='ocean-canvas';canvas.setAttribute('aria-label','The sea. Drag to explore, scroll or pinch to zoom. Only islands with stories can be visited.');canvas.tabIndex=0;canvas.style.cursor='grab';host.appendChild(canvas);
    this.scene.add(new THREE.HemisphereLight('#fff4dd','#729b8d',2.5));
    const sun=new THREE.DirectionalLight('#fff1d2',2.8);sun.position.set(-25,60,30);this.scene.add(sun);
    this.water=new THREE.Mesh(new THREE.PlaneGeometry(1800,1800),new THREE.ShaderMaterial({
      uniforms:{uTime:{value:0}},
      vertexShader:'varying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:`varying vec2 p;uniform float uTime;
        float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
        void main(){float a=n(p*.018+vec2(uTime*.003,0.));vec3 col=mix(vec3(.31,.59,.61),vec3(.44,.69,.68),a);
          float wave=sin(p.x*.8+p.y*.32+sin(p.y*.6-uTime*.12)*.4+uTime*.3);
          float wave2=sin(p.y*1.3-p.x*.21-uTime*.24);
          col+=pow(max(0.,wave*wave2),22.)*.08*(.3+n(p*.12));
          gl_FragColor=vec4(col,1.);#include <colorspace_fragment>
        }`.replace(';#include',';\n#include'),
    }));
    this.water.rotation.x=-Math.PI/2;this.water.position.y=.07;this.scene.add(this.water,this.markers,this.birdLife);
    this.makeBirds();this.observers=new ResizeObserver(this.resize);this.observers.observe(host);this.resize();this.updateCamera();this.stream();this.rebuildMarkers();
    canvas.addEventListener('pointerdown',this.onDown);canvas.addEventListener('pointermove',this.onMove);canvas.addEventListener('pointerup',this.onUp);canvas.addEventListener('pointercancel',this.onCancel);canvas.addEventListener('lostpointercapture',this.onCancel);canvas.addEventListener('pointerleave',this.onLeave);canvas.addEventListener('wheel',this.onWheel,{passive:false});canvas.addEventListener('contextmenu',this.onContext);canvas.addEventListener('keydown',this.onKey);canvas.addEventListener('webglcontextlost',this.onContextLost);window.addEventListener('blur',this.onBlur);
    this.frame=requestAnimationFrame(this.animate);
  }

  setDestinations(summaries: OceanDestination[]) {this.summaries=summaries;this.rebuildMarkers();}
  zoomBy(amount: number){this.desiredZoom=clamp(this.desiredZoom*amount,.65,2.8);}
  goTo(x: number,z: number){this.target.set(clamp(x,-50000,50000),0,clamp(z,-50000,50000));this.callbacks.hover(null);this.updateCamera();this.stream();this.emitView();}
  reset(){this.desiredZoom=1;this.goTo(HOME.x,HOME.z);}
  getView(): OceanView{return {x:this.target.x,z:this.target.z,zoom:this.desiredZoom};}

  private resize=()=>{
    const width=this.host.clientWidth,height=this.host.clientHeight;if(!width||!height)return;
    const aspect=width/height,vertical=aspect<.8?90:68;
    this.camera.left=-vertical*aspect;this.camera.right=vertical*aspect;this.camera.top=vertical;this.camera.bottom=-vertical;this.camera.updateProjectionMatrix();this.renderer.setSize(width,height);this.lastChunkBounds='';
  };
  private updateCamera(){this.camera.position.set(this.target.x,120,this.target.z+85);this.camera.lookAt(this.target);this.camera.zoom=this.zoom;this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();this.water.position.x=this.target.x;this.water.position.z=this.target.z;}
  private stream(){
    const halfX=this.camera.right/this.zoom+32,halfZ=this.camera.top/this.zoom/.816+32;
    const x0=Math.floor((this.target.x-halfX)/CHUNK_SIZE),x1=Math.floor((this.target.x+halfX)/CHUNK_SIZE),z0=Math.floor((this.target.z-halfZ)/CHUNK_SIZE),z1=Math.floor((this.target.z+halfZ)/CHUNK_SIZE);
    const bounds=`${x0}:${x1}:${z0}:${z1}`;if(bounds===this.lastChunkBounds)return;this.lastChunkBounds=bounds;
    const wanted=new Set<string>();
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
      const key=`${x}:${z}`;wanted.add(key);
      if(!this.chunks.has(key)){const sites=sitesInChunk(x,z);const group=this.createChunk(sites,x*CHUNK_SIZE,z*CHUNK_SIZE);this.chunks.set(key,{group,sites});this.scene.add(group);}
    }
    for(const [key,chunk]of this.chunks)if(!wanted.has(key)){this.scene.remove(chunk.group);this.disposeGeometries(chunk.group);this.chunks.delete(key);}
    this.visibleSites=[...this.chunks.values()].flatMap(chunk=>chunk.sites);
    this.host.dataset.loadedChunks=String(this.chunks.size);this.host.dataset.sceneryCount=String(this.visibleSites.length);this.rebuildMarkers();
  }
  private outline(site: Site): THREE.Shape {
    const shape=new THREE.Shape();
    for(let i=0;i<22;i++){
      const a=i/22*Math.PI*2;
      const r=site.radius*(1+.11*Math.sin(a*3+site.seed*15)+.07*Math.sin(a*5+site.seed*27));
      const x=Math.cos(a)*r,z=Math.sin(a)*r*(.72+site.seed*.2);
      if(i===0)shape.moveTo(x,z);else shape.lineTo(x,z);
    }
    shape.closePath();return shape;
  }
  private createChunk(sites: Site[],originX: number,originZ: number): THREE.Group{
    const group=new THREE.Group();group.position.set(originX,0,originZ);
    const sand: THREE.BufferGeometry[]=[],grass: THREE.BufferGeometry[]=[],trees: THREE.BufferGeometry[]=[];
    for(const site of sites){
      const base=new THREE.ExtrudeGeometry(this.outline(site),{depth:.55,bevelEnabled:true,bevelThickness:.2,bevelSize:.35,bevelSegments:1,steps:1});base.rotateX(-Math.PI/2);base.translate(site.x-originX,.12,site.z-originZ);sand.push(base);
      const top=new THREE.ExtrudeGeometry(this.outline(site),{depth:.3,bevelEnabled:true,bevelThickness:.18,bevelSize:.22,bevelSegments:1,steps:1});top.rotateX(-Math.PI/2);top.scale(.79,1,.79);top.translate(site.x-originX,.78,site.z-originZ);grass.push(top);
      const count=1+Math.floor(site.seed*4);
      for(let i=0;i<count;i++){
        const angle=i*2.4+site.seed*9,r=site.radius*.35*Math.sqrt(i/count);
        const crown=new THREE.IcosahedronGeometry(.75+randomAt(site.cellX,site.cellZ,i+404)*.45,1);crown.scale(1,1.25,1);crown.translate(site.x-originX+Math.cos(angle)*r,1.9,site.z-originZ+Math.sin(angle)*r);trees.push(crown);
      }
    }
    for(const [geometries,material]of [[sand,this.sand],[grass,this.grass],[trees,this.leaves]] as [THREE.BufferGeometry[],THREE.Material][]){
      if(geometries.length){const merged=mergeGeometries(geometries,false);if(merged)group.add(new THREE.Mesh(merged,material));for(const geometry of geometries)geometry.dispose();}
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
      const ring=new THREE.Mesh(new THREE.RingGeometry(site.radius+1,site.radius+1.18,44),this.ringMaterial);ring.rotation.x=-Math.PI/2;ring.position.y=.11;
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
    const destination=this.hit(e);this.renderer.domElement.style.cursor=destination?'pointer':'grab';
    const key=destination?`${destination.id}:${Math.round(e.clientX/4)}:${Math.round(e.clientY/4)}`:null;
    if(key!==this.lastHover){this.lastHover=key;this.callbacks.hover(destination?{destination,left:e.clientX,top:e.clientY}:null);}
  }
  private onDown=(e: PointerEvent)=>{
    if(e.button!==0&&e.button!==1&&e.button!==2)return;
    this.renderer.domElement.focus({preventScroll:true});this.renderer.domElement.setPointerCapture(e.pointerId);this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});this.callbacks.hover(null);
    if(this.pointers.size>1){this.gesture='pinch';this.pinchDistance=this.getPinch();this.moved=true;return;}
    this.gesture='pan';this.down=this.last={x:e.clientX,y:e.clientY};this.moved=false;
  };
  private onMove=(e: PointerEvent)=>{
    if(this.pointers.has(e.pointerId))this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(this.gesture==='pinch'){const d=this.getPinch();if(this.pinchDistance>0&&d>0)this.zoomBy(d/this.pinchDistance);this.pinchDistance=d;return;}
    if(this.gesture==='pan'){
      const dx=e.clientX-this.last.x,dy=e.clientY-this.last.y,speed=(this.camera.top-this.camera.bottom)/this.host.clientHeight/this.zoom;
      this.target.x=clamp(this.target.x-dx*speed,-50000,50000);this.target.z=clamp(this.target.z-dy*speed/.816,-50000,50000);this.last={x:e.clientX,y:e.clientY};
      if(Math.hypot(e.clientX-this.down.x,e.clientY-this.down.y)>7)this.moved=true;
      this.renderer.domElement.style.cursor='grabbing';this.callbacks.hover(null);return;
    }
    if(e.pointerType!=='touch')this.hover(e);
  };
  private onUp=(e: PointerEvent)=>{
    if(this.gesture==='pan'&&!this.moved&&e.button===0){const destination=this.hit(e);if(destination){if(e.pointerType==='touch')this.callbacks.hover({destination,left:e.clientX,top:e.clientY,touch:true});else this.callbacks.visit(destination.id);}}
    this.pointers.delete(e.pointerId);this.gesture=this.pointers.size?'pinch':'none';this.renderer.domElement.style.cursor='grab';this.emitView();
    if(this.renderer.domElement.hasPointerCapture(e.pointerId))this.renderer.domElement.releasePointerCapture(e.pointerId);
  };
  private onCancel=(e: PointerEvent)=>{this.pointers.delete(e.pointerId);if(!this.pointers.size)this.gesture='none';};
  private onLeave=(e: PointerEvent)=>{if(e.pointerType!=='touch'&&!this.pointers.size){this.callbacks.hover(null);this.lastHover=null;}};
  private onBlur=()=>{this.pointers.clear();this.gesture='none';};
  private onWheel=(e: WheelEvent)=>{e.preventDefault();this.zoomBy(Math.exp(-clamp(e.deltaY,-100,100)*.0015));this.callbacks.hover(null);};
  private onContext=(e: Event)=>e.preventDefault();
  private onContextLost=(e: Event)=>{e.preventDefault();cancelAnimationFrame(this.frame);this.callbacks.error('The sea renderer was interrupted. Your islands are saved locally; reload to continue.');};
  private onKey=(e: KeyboardEvent)=>{
    const step=9/this.zoom;
    if(e.key==='ArrowLeft')this.goTo(this.target.x-step,this.target.z);
    else if(e.key==='ArrowRight')this.goTo(this.target.x+step,this.target.z);
    else if(e.key==='ArrowUp')this.goTo(this.target.x,this.target.z+step);
    else if(e.key==='ArrowDown')this.goTo(this.target.x,this.target.z-step);
    else if(e.key==='+'||e.key==='=')this.zoomBy(1.2);
    else if(e.key==='-')this.zoomBy(1/1.2);
    else return;e.preventDefault();
  };
  private getPinch(){const p=[...this.pointers.values()];return p.length>1?Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y):0;}
  private emitView(){const view=this.getView(),key=`${view.x.toFixed(1)}:${view.z.toFixed(1)}:${view.zoom.toFixed(3)}`;if(key!==this.lastView){this.lastView=key;this.callbacks.view(view,regionAt(view.x,view.z),densityAt(view.x,view.z));}}
  private makeBirds(){
    const material=new THREE.MeshBasicMaterial({color:'#eef0dc',side:THREE.DoubleSide});
    for(let i=0;i<4;i++){const shape=new THREE.Shape();shape.moveTo(-.8,0);shape.lineTo(0,.2);shape.lineTo(.8,0);shape.lineTo(0,-.12);shape.closePath();const bird=new THREE.Mesh(new THREE.ShapeGeometry(shape),material);bird.rotation.x=-Math.PI/2;this.birdLife.add(bird);}
  }
  private animate=(now: number)=>{
    if(this.disposed)return;const dt=Math.min((now-this.lastTime)/1000||.016,.05);this.lastTime=now;
    if(!document.hidden){const t=this.reducedMotion?0:(now-this.time)/1000;
      this.zoom+=(this.desiredZoom-this.zoom)*(this.reducedMotion?1:Math.min(1,dt*9));this.updateCamera();this.stream();this.emitView();this.water.material.uniforms.uTime.value=t;
      this.birdLife.visible=!this.reducedMotion;this.birdLife.children.forEach((bird,i)=>{bird.position.set(this.target.x+Math.cos(t*.035+i*1.6)*65,9+i,this.target.z+Math.sin(t*.035+i*1.6)*48);bird.rotation.y=-t*.035-i*1.6;});
      this.renderer.render(this.scene,this.camera);if(this.firstFrame){this.firstFrame=false;this.host.dataset.ready='true';this.callbacks.ready();}
    }
    this.frame=requestAnimationFrame(this.animate);
  };
  private disposeGeometries(group: THREE.Object3D){group.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});}
  dispose(){
    this.disposed=true;cancelAnimationFrame(this.frame);this.observers.disconnect();this.callbacks.view(this.getView(),regionAt(this.target.x,this.target.z),densityAt(this.target.x,this.target.z));
    const c=this.renderer.domElement;c.removeEventListener('pointerdown',this.onDown);c.removeEventListener('pointermove',this.onMove);c.removeEventListener('pointerup',this.onUp);c.removeEventListener('pointercancel',this.onCancel);c.removeEventListener('lostpointercapture',this.onCancel);c.removeEventListener('pointerleave',this.onLeave);c.removeEventListener('wheel',this.onWheel);c.removeEventListener('contextmenu',this.onContext);c.removeEventListener('keydown',this.onKey);c.removeEventListener('webglcontextlost',this.onContextLost);window.removeEventListener('blur',this.onBlur);
    this.disposeGeometries(this.scene);this.water.material.dispose();this.sand.dispose();this.grass.dispose();this.leaves.dispose();this.flagMaterial.dispose();this.poleMaterial.dispose();this.ringMaterial.dispose();
    const bird=this.birdLife.children[0] as THREE.Mesh|undefined;if(bird)(bird.material as THREE.Material).dispose();this.renderer.dispose();c.remove();
  }
}
