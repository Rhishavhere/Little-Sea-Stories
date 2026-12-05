import * as THREE from 'three';
import { applyBrush, BRUSHES, clamp, GRID, noise, protectAnchors, sample, SEA, SIZE, type Brush, type Island, type Tool } from './island';
import { disposeGroup, disposeSharedMaterials, makeDecoration, makeStoryMarker } from './models';
import { clampFrontAngle, DEFAULT_FRONT_ANGLE, frontCameraOffset, orbitCameraAngle, panCameraDelta } from './camera';

interface WorldCallbacks {
  strokeStart: () => void;
  strokeEnd: () => void;
  strokeCancel: () => void;
  place: (x: number,z: number) => void;
  openPoint: (id: string) => void;
  ready: () => void;
  error: (message: string) => void;
}

export class World {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-23,23,18,-18,0.1,250);
  private terrain: THREE.Mesh<THREE.PlaneGeometry,THREE.MeshStandardMaterial>;
  private decorations = new THREE.Group();
  private stories = new THREE.Group();
  private life = new THREE.Group();
  private waterMaterial: THREE.ShaderMaterial;
  private heightTexture: THREE.DataTexture;
  private cursor: THREE.LineLoop;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private island: Island;
  private callbacks: WorldCallbacks;
  private host: HTMLElement;
  private resizeObserver: ResizeObserver;
  private frame = 0;
  private lastTime = 0;
  private startTime = performance.now();
  private target = new THREE.Vector3(0,0,0);
  private targetZoom = 1;
  private currentZoom = 1;
  private targetAngle = DEFAULT_FRONT_ANGLE;
  private currentAngle = DEFAULT_FRONT_ANGLE;
  private hover: THREE.Vector3 | null = null;
  private pointers = new Map<number,{x:number;y:number}>();
  private gesture: 'none'|'paint'|'pan'|'orbit'|'pinch'|'tap' = 'none';
  private down = {x:0,y:0};
  private last = {x:0,y:0};
  private pinchDistance = 0;
  private strokeActive = false;
  private lastPaint: THREE.Vector3 | null = null;
  private touchBrushAt: number | null = null;
  private touchBrushStart: THREE.Vector3 | null = null;
  private touchOriginal: {heights:number[];grass:number[]} | null = null;
  private space = false;
  private tool: Tool = 'hand';
  private brushRadius = 1.7;
  private preview = false;
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private showMarkers = true;
  private disposed = false;

  constructor(host: HTMLElement, island: Island, callbacks: WorldCallbacks) {
    this.host=host; this.island=island; this.callbacks=callbacks;
    this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.75));
    this.renderer.setClearColor('#81bfc0');
    this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.18;
    this.renderer.domElement.setAttribute('aria-label','Island canvas. Pan tool: left-drag to pan, right-drag to orbit. Orbit tool: drag horizontally to rotate. Hold Space to pan. Scroll to zoom.');
    this.renderer.domElement.setAttribute('tabindex','0');
    this.renderer.domElement.dataset.testid='island-canvas';
    host.appendChild(this.renderer.domElement);
    this.scene.fog=new THREE.Fog('#91c4c2',65,150);
    this.scene.add(new THREE.HemisphereLight('#fff5df','#6e9a8a',2.4));
    const sun=new THREE.DirectionalLight('#fff0d1',3.1);sun.position.set(-14,25,12);sun.castShadow=true;
    sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-22;sun.shadow.camera.right=22;sun.shadow.camera.top=22;sun.shadow.camera.bottom=-22;sun.shadow.normalBias=0.04;sun.shadow.bias=-0.0001;sun.shadow.radius=4;this.scene.add(sun);
    const geometry=new THREE.PlaneGeometry(SIZE,SIZE,GRID-1,GRID-1);geometry.rotateX(-Math.PI/2);
    geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(GRID*GRID*3),3));
    this.terrain=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.95}));
    this.terrain.receiveShadow=true;this.terrain.castShadow=true;this.scene.add(this.terrain);
    this.heightTexture=new THREE.DataTexture(new Float32Array(GRID*GRID),GRID,GRID,THREE.RedFormat,THREE.FloatType);
    this.heightTexture.magFilter=THREE.NearestFilter;this.heightTexture.minFilter=THREE.NearestFilter;
    this.waterMaterial=new THREE.ShaderMaterial({
      uniforms:{uTime:{value:0},uHeights:{value:this.heightTexture},uSize:{value:SIZE}},
      vertexShader:`varying vec3 vWorld; void main(){vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader:`
        varying vec3 vWorld; uniform float uTime; uniform sampler2D uHeights; uniform float uSize;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
        void main(){
          vec2 p=vWorld.xz; vec2 uv=p/uSize+.5;
          float h=-.9;
          if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){
            vec2 g=uv*96.; vec2 cell=floor(g);vec2 f=fract(g);
            vec2 a=(cell+.5)/97.;vec2 d=vec2(1./97.,0.);
            h=mix(mix(texture2D(uHeights,a).r,texture2D(uHeights,a+d).r,f.x),mix(texture2D(uHeights,a+d.yx).r,texture2D(uHeights,a+vec2(d.x)).r,f.x),f.y);
          }
          float shallow=smoothstep(-.95,.12,h);
          vec3 deep=vec3(.29,.58,.61), light=vec3(.48,.74,.71);
          float cloud=n(p*.09+vec2(uTime*.006,0.));
          vec3 color=mix(deep,light,shallow*.7+cloud*.15);
          float wave=sin(p.x*1.4+p.y*.65+sin(p.y*.8-uTime*.24)*.6+uTime*.35);
          float wave2=sin(p.y*2.3-p.x*.4-uTime*.27);
          float glint=pow(max(0.,wave*wave2),18.)*.13;
          color+=glint*(.45+.55*n(p*.28));
          float foam=smoothstep(-.04,.1,h)*(1.-smoothstep(.1,.18,h));
          float ripple=pow(.5+.5*sin(h*42.-uTime*1.15+n(p*.8)*2.),9.);
          color=mix(color,vec3(.87,.91,.8),foam*.65+shallow*ripple*.09);
          float dash=step(.985,n(vec2(p.x*.7,p.y*5.)+vec2(uTime*.04,0.)))*.13;
          color+=dash;
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
        }
      `,
    });
    const water=new THREE.Mesh(new THREE.PlaneGeometry(400,400),this.waterMaterial);water.rotation.x=-Math.PI/2;water.position.y=SEA;this.scene.add(water);
    this.scene.add(this.decorations,this.stories,this.life);
    const ring=new THREE.BufferGeometry().setFromPoints(Array.from({length:80},(_,i)=>new THREE.Vector3(Math.cos(i/80*Math.PI*2),0,Math.sin(i/80*Math.PI*2))));
    this.cursor=new THREE.LineLoop(ring,new THREE.LineBasicMaterial({color:'#fff7dc',transparent:true,opacity:0.95,depthTest:false}));this.cursor.renderOrder=10;this.cursor.visible=false;this.scene.add(this.cursor);
    this.addLife();this.updateTerrain();this.updateObjects();
    this.resizeObserver=new ResizeObserver(this.resize);this.resizeObserver.observe(host);this.resize();
    const c=this.renderer.domElement;
    c.addEventListener('pointerdown',this.onDown);c.addEventListener('pointermove',this.onMove);c.addEventListener('pointerup',this.onUp);c.addEventListener('pointercancel',this.onCancel);c.addEventListener('lostpointercapture',this.onLostCapture);c.addEventListener('pointerleave',this.onLeave);c.addEventListener('wheel',this.onWheel,{passive:false});c.addEventListener('contextmenu',this.onContext);c.addEventListener('webglcontextlost',this.onContextLost);
    window.addEventListener('keydown',this.onKeyDown);window.addEventListener('keyup',this.onKeyUp);window.addEventListener('blur',this.onBlur);
    document.addEventListener('visibilitychange',this.onVisibility);
    this.frame=requestAnimationFrame(this.animate);
  }

  setDocument(island: Island) { this.finishStroke();this.island=island;this.updateTerrain();this.updateObjects(); }
  setOptions(tool: Tool,radius: number,preview: boolean,markers: boolean,reducedMotion: boolean) {
    if(tool!==this.tool || preview!==this.preview) this.finishStroke();
    this.tool=tool;this.brushRadius=radius;this.preview=preview;this.showMarkers=markers;this.stories.visible=markers;this.reducedMotion=reducedMotion;
    this.renderer.domElement.style.cursor=tool==='orbit'?'ew-resize':preview||tool==='hand'?'grab':'crosshair';
  }
  zoomBy(factor: number) {this.targetZoom=clamp(this.targetZoom*factor,0.6,2.8);}
  resetCamera() {this.target.set(0,0,0);this.targetZoom=1;this.targetAngle=DEFAULT_FRONT_ANGLE;}
  refreshObjects() {this.updateObjects();}

  private resize=()=>{
    const width=this.host.clientWidth,height=this.host.clientHeight;if(!width||!height)return;
    const aspect=width/height,vertical=aspect<0.9?24:18;
    this.camera.left=-vertical*aspect;this.camera.right=vertical*aspect;this.camera.top=vertical;this.camera.bottom=-vertical;this.camera.updateProjectionMatrix();this.renderer.setSize(width,height);
  };
  private updateCamera(){
    const offset=frontCameraOffset(this.currentAngle);
    this.camera.position.set(this.target.x+offset.x,offset.y,this.target.z+offset.z);
    this.camera.up.set(0,1,0);this.camera.lookAt(this.target);this.camera.zoom=this.currentZoom;this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
    const angleLabel=this.currentAngle.toFixed(3);
    if(this.host.dataset.viewAngle!==angleLabel)this.host.dataset.viewAngle=angleLabel;
  }
  private pointFromEvent(e: {clientX:number;clientY:number}): THREE.Vector3 | null {
    const rect=this.renderer.domElement.getBoundingClientRect();this.pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);
    this.raycaster.setFromCamera(this.pointer,this.camera);
    const hit=this.raycaster.intersectObject(this.terrain)[0];
    if(hit && hit.point.y>=SEA)return hit.point;
    const p=new THREE.Vector3();return this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-SEA),p);
  }
  private inBounds(p: THREE.Vector3){return Math.abs(p.x)<SIZE/2-1 && Math.abs(p.z)<SIZE/2-1;}
  private onDown=(e: PointerEvent)=>{
    if(e.button!==0 && e.button!==1 && e.button!==2)return;
    this.renderer.domElement.focus({preventScroll:true});this.renderer.domElement.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(this.pointers.size>1){
      if(this.touchOriginal){
        this.island.heights=this.touchOriginal.heights;this.island.grass=this.touchOriginal.grass;this.updateTerrain();this.positionObjects();
        if(this.strokeActive){this.strokeActive=false;this.callbacks.strokeCancel();}
      }
      this.finishStroke();this.gesture='pinch';this.pinchDistance=this.getPinchDistance();return;
    }
    this.down=this.last={x:e.clientX,y:e.clientY};this.hover=this.pointFromEvent(e);
    if(this.space||e.button===1){this.gesture='pan';return;}
    if(this.tool==='orbit'||(e.button===2&&(this.tool==='hand'||this.preview))){this.gesture='orbit';return;}
    if(e.button!==0||this.tool==='hand'){this.gesture='pan';return;}
    if(this.preview){this.gesture='tap';return;}
    if(BRUSHES.includes(this.tool as Brush)&&this.hover&&this.inBounds(this.hover)) {
      if(e.pointerType==='touch'){
        this.gesture='tap';this.touchBrushAt=performance.now()+130;this.touchBrushStart=this.hover.clone();this.touchOriginal={heights:this.island.heights.slice(),grass:this.island.grass.slice()};
      }else{this.gesture='paint';this.strokeActive=true;this.callbacks.strokeStart();this.paint(0.08);}
    } else this.gesture='tap';
  };
  private onMove=(e: PointerEvent)=>{
    if(this.pointers.has(e.pointerId))this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(this.gesture==='pinch'){
      const distance=this.getPinchDistance();if(this.pinchDistance>0&&distance>0)this.zoomBy(distance/this.pinchDistance);this.pinchDistance=distance;return;
    }
    if(this.gesture==='orbit'){
      this.targetAngle=orbitCameraAngle(this.targetAngle,e.clientX-this.last.x);
      this.last={x:e.clientX,y:e.clientY};this.hover=null;return;
    }
    if(this.gesture==='pan'){
      const dx=e.clientX-this.last.x,dy=e.clientY-this.last.y;
      const speed=(this.camera.top-this.camera.bottom)/this.host.clientHeight/this.currentZoom;
      const delta=panCameraDelta(dx,dy,speed,this.currentAngle);
      this.target.x+=delta.x;this.target.z+=delta.z;
      this.target.x=clamp(this.target.x,-22,22);this.target.z=clamp(this.target.z,-22,22);
    }
    this.last={x:e.clientX,y:e.clientY};this.hover=this.pointFromEvent(e);
  };
  private onUp=(e: PointerEvent)=>{
    const moved=Math.hypot(e.clientX-this.down.x,e.clientY-this.down.y);
    if(this.touchBrushAt!==null&&this.pointers.size===1){
      this.strokeActive=true;this.gesture='paint';this.callbacks.strokeStart();this.lastPaint=this.touchBrushStart;this.hover=this.pointFromEvent(e);this.touchBrushAt=null;this.paint(.1);
    }
    if((this.gesture==='tap'||this.gesture==='pan')&&moved<7&&e.button===0){
      const point=this.pointFromEvent(e);
      const hits=this.showMarkers?this.raycaster.intersectObjects(this.stories.children,true):[];
      let story: string|undefined;
      for(const hit of hits){let obj: THREE.Object3D|null=hit.object;while(obj){if(obj.userData.storyId){story=obj.userData.storyId;break;}obj=obj.parent;}if(story)break;}
      if(story&&(this.preview||this.tool!=='erase'))this.callbacks.openPoint(story);
      else if(!this.preview&&this.tool!=='hand'&&this.tool!=='orbit'&&point&&this.inBounds(point))this.callbacks.place(point.x,point.z);
    }
    this.finishStroke();this.pointers.delete(e.pointerId);this.gesture=this.pointers.size?'pinch':'none';
    if(this.renderer.domElement.hasPointerCapture(e.pointerId))this.renderer.domElement.releasePointerCapture(e.pointerId);
  };
  private onCancel=(e: PointerEvent)=>{this.finishStroke();this.pointers.delete(e.pointerId);this.gesture='none';};
  private onLostCapture=(e: PointerEvent)=>{if(this.pointers.has(e.pointerId))this.onCancel(e);};
  private onLeave=()=>{if(!this.pointers.size)this.hover=null;};
  private onContext=(e: Event)=>e.preventDefault();
  private onContextLost=(e: Event)=>{e.preventDefault();cancelAnimationFrame(this.frame);this.callbacks.error('The graphics context was interrupted. Your saved island is safe; reload to continue.');};
  private onWheel=(e: WheelEvent)=>{e.preventDefault();this.zoomBy(Math.exp(-clamp(e.deltaY,-100,100)*0.0015));};
  private onKeyDown=(e: KeyboardEvent)=>{
    if((e.target as HTMLElement)?.closest('input,textarea,button,select,[contenteditable]'))return;
    if(e.code==='Space'){e.preventDefault();this.space=true;}
  };
  private onKeyUp=(e: KeyboardEvent)=>{if(e.code==='Space')this.space=false;};
  private onBlur=()=>{this.finishStroke();this.pointers.clear();this.gesture='none';this.space=false;};
  private onVisibility=()=>{if(document.hidden)this.onBlur();};
  private getPinchDistance(){const p=[...this.pointers.values()];return p.length>=2?Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y):0;}
  private paint(amount: number){
    if(!this.hover||!this.inBounds(this.hover))return;
    const previous=this.lastPaint??this.hover;
    const distance=previous.distanceTo(this.hover);
    const steps=Math.min(32,Math.max(1,Math.ceil(distance/(this.brushRadius*.35))));
    for(let i=1;i<=steps;i++){
      const f=i/steps;
      applyBrush(this.island,this.tool as Brush,previous.x+(this.hover.x-previous.x)*f,previous.z+(this.hover.z-previous.z)*f,this.brushRadius,steps>1?Math.max(amount,.07):amount);
    }
    this.lastPaint=this.hover.clone();
    if(this.tool==='water'||this.tool==='smooth')protectAnchors(this.island);
    this.updateTerrain();this.positionObjects();
  }
  private finishStroke(){this.touchBrushAt=null;this.touchBrushStart=null;this.touchOriginal=null;if(this.strokeActive){this.strokeActive=false;this.callbacks.strokeEnd();}this.lastPaint=null;if(this.gesture==='paint')this.gesture='none';}

  private updateTerrain(){
    const position=this.terrain.geometry.getAttribute('position') as THREE.BufferAttribute;
    const colors=this.terrain.geometry.getAttribute('color') as THREE.BufferAttribute;
    const sand=new THREE.Color('#d9c599'),grass=new THREE.Color('#8eac6c'),grassDark=new THREE.Color('#73985e');
    const c=new THREE.Color();
    for(let i=0;i<GRID*GRID;i++){
      const x=position.getX(i),z=position.getZ(i),h=this.island.heights[i];position.setY(i,h);
      const g=this.island.grass[i]*clamp((h-0.26)*3);
      c.copy(grass).lerp(grassDark,clamp(noise(x*.8,z*.8)*.3+.25));c.lerp(sand,1-g);
      const variation=1+noise(x*2.5,z*2.5)*.025;c.multiplyScalar(variation);colors.setXYZ(i,c.r,c.g,c.b);
    }
    position.needsUpdate=true;colors.needsUpdate=true;this.terrain.geometry.computeVertexNormals();this.terrain.geometry.computeBoundingSphere();
    const pixels=this.heightTexture.image.data as Float32Array;pixels.set(this.island.heights);this.heightTexture.needsUpdate=true;
  }
  private updateObjects(){
    disposeGroup(this.decorations);this.decorations.clear();disposeGroup(this.stories);this.stories.clear();
    for(const object of this.island.objects){const group=makeDecoration(object);group.position.set(object.x,sample(this.island.heights,object.x,object.z),object.z);this.decorations.add(group);}
    this.island.points.forEach((p,i)=>{const marker=makeStoryMarker(i);marker.userData.storyId=p.id;marker.position.set(p.x,sample(this.island.heights,p.x,p.z)+.02,p.z);this.stories.add(marker);});
    this.stories.visible=this.showMarkers;this.positionObjects();
  }
  private positionObjects(){
    this.decorations.children.forEach((group,i)=>{const p=this.island.objects[i];if(p){group.position.y=sample(this.island.heights,p.x,p.z);if(group.userData.boat)group.userData.boatBase=(SEA+.12-group.position.y)/p.scale;}});
    this.stories.children.forEach((group,i)=>{const p=this.island.points[i];if(p)group.position.y=sample(this.island.heights,p.x,p.z)+.02;});
  }
  private addLife(){
    for(let i=0;i<3;i++){
      const bird=new THREE.Group();
      const material=new THREE.MeshBasicMaterial({color:'#f0eee0',side:THREE.DoubleSide});
      for(const side of [-1,1]){const shape=new THREE.Shape();shape.moveTo(0,0);shape.lineTo(side*.6,.14);shape.lineTo(side*.25,-.12);shape.closePath();const wing=new THREE.Mesh(new THREE.ShapeGeometry(shape),material);wing.rotation.x=-Math.PI/2;bird.add(wing);}
      bird.userData.phase=i*2.1;this.life.add(bird);
    }
  }
  private animate=(now: number)=>{
    if(this.disposed)return;
    const dt=Math.min((now-this.lastTime)/1000||0.016,0.05);this.lastTime=now;
    if(!document.hidden){
      const t=this.reducedMotion?0:(now-this.startTime)/1000;
      const easing=this.reducedMotion?1:Math.min(1,dt*9);
      this.currentZoom+=(this.targetZoom-this.currentZoom)*easing;
      this.currentAngle=clampFrontAngle(this.currentAngle+(this.targetAngle-this.currentAngle)*easing);this.updateCamera();
      if(this.touchBrushAt!==null&&now>=this.touchBrushAt&&this.pointers.size===1){this.touchBrushAt=null;this.strokeActive=true;this.gesture='paint';this.callbacks.strokeStart();this.lastPaint=this.touchBrushStart;}
      if(this.strokeActive)this.paint(dt*1.45);
      this.waterMaterial.uniforms.uTime.value=t;
      this.cursor.visible=!!this.hover&&!this.preview&&BRUSHES.includes(this.tool as Brush)&&this.inBounds(this.hover)&&this.gesture!=='pan';
      if(this.hover){this.cursor.position.set(this.hover.x,Math.max(SEA,this.hover.y)+.055,this.hover.z);this.cursor.scale.setScalar(this.brushRadius);}
      this.decorations.children.forEach((o,i)=>{
        const sway=o.userData.sway as THREE.Group|undefined;if(sway)sway.rotation.z=Math.sin(t*.7+i)*.025;
        const boat=o.userData.boat as THREE.Group|undefined;if(boat){boat.position.y=(o.userData.boatBase??-.2)+Math.sin(t*1.1)*.035;boat.rotation.z=Math.sin(t*.8)*.045;}
      });
      this.life.visible=!this.reducedMotion;
      this.life.children.forEach((bird,i)=>{const a=t*.04+i*2.1;bird.position.set(Math.cos(a)*16,8+i*.5,Math.sin(a)*12);bird.rotation.y=-a;bird.children.forEach((wing,j)=>{wing.rotation.y=Math.sin(t*3+i)*(j===0?1:-1)*.25;});});
      this.renderer.render(this.scene,this.camera);
      if(!this.host.dataset.ready){this.host.dataset.ready='true';this.callbacks.ready();}
    }
    this.frame=requestAnimationFrame(this.animate);
  };

  dispose(){
    this.disposed=true;cancelAnimationFrame(this.frame);this.finishStroke();this.resizeObserver.disconnect();
    const c=this.renderer.domElement;
    c.removeEventListener('pointerdown',this.onDown);c.removeEventListener('pointermove',this.onMove);c.removeEventListener('pointerup',this.onUp);c.removeEventListener('pointercancel',this.onCancel);c.removeEventListener('lostpointercapture',this.onLostCapture);c.removeEventListener('pointerleave',this.onLeave);c.removeEventListener('wheel',this.onWheel);c.removeEventListener('contextmenu',this.onContext);c.removeEventListener('webglcontextlost',this.onContextLost);
    window.removeEventListener('keydown',this.onKeyDown);window.removeEventListener('keyup',this.onKeyUp);window.removeEventListener('blur',this.onBlur);document.removeEventListener('visibilitychange',this.onVisibility);
    disposeGroup(this.scene);this.scene.traverse(o=>{if(o instanceof THREE.Mesh){for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}if(o instanceof THREE.DirectionalLight)o.shadow.dispose();});
    this.cursor.geometry.dispose();(this.cursor.material as THREE.Material).dispose();this.heightTexture.dispose();disposeSharedMaterials();this.renderer.dispose();c.remove();
  }
}
