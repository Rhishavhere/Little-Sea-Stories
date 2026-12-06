import * as THREE from 'three';
import { WATER_DEEP_COLOR,WATER_BLUE_COLOR,WATER_LAGOON_COLOR,WATER_SHALLOW_COLOR,WATER_SATURATION,WATER_ANIMATION_SPEED,WAVE_SPATIAL_SCALE,WAVE_SPEED,WAVE_DISTORTION,WAVE_GLINT_STRENGTH,SHORE_WAVE_AMPLITUDE,SHORE_WAVE_SPEED,CAUSTICS_STRENGTH,GLAZE_STRENGTH,REEF_STRENGTH,BOAT_RIPPLE_STRENGTH,BOAT_RIPPLE_FREQUENCY,BOAT_RIPPLE_SPEED,PREVIEW_HEIGHT_RATIO } from './oceanSettings.ts';

/** Painterly depth, reef silhouettes, refracted light and a soft moving sunlight glaze. */
export function oceanWaterMaterial(){
  return new THREE.ShaderMaterial({
    uniforms:{uTime:{value:0},uView:{value:new THREE.Vector2()},uSites:{value:Array.from({length:12},()=>new THREE.Vector4())},uSiteCount:{value:0},uBoat:{value:new THREE.Vector3()},uMoving:{value:0},
      uDeep:{value:new THREE.Color(WATER_DEEP_COLOR)},uBlue:{value:new THREE.Color(WATER_BLUE_COLOR)},uLagoon:{value:new THREE.Color(WATER_LAGOON_COLOR)},uShallow:{value:new THREE.Color(WATER_SHALLOW_COLOR)},
      uSaturation:{value:WATER_SATURATION},uAnimationSpeed:{value:WATER_ANIMATION_SPEED},uIslandHeightRatio:{value:PREVIEW_HEIGHT_RATIO},
      uWave:{value:new THREE.Vector4(WAVE_SPATIAL_SCALE,WAVE_SPEED,WAVE_DISTORTION,WAVE_GLINT_STRENGTH)},uShore:{value:new THREE.Vector2(SHORE_WAVE_AMPLITUDE,SHORE_WAVE_SPEED)},
      uEffects:{value:new THREE.Vector4(CAUSTICS_STRENGTH,GLAZE_STRENGTH,REEF_STRENGTH,BOAT_RIPPLE_STRENGTH)},uRipple:{value:new THREE.Vector2(BOAT_RIPPLE_FREQUENCY,BOAT_RIPPLE_SPEED)}},
    vertexShader:'varying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`varying vec2 p;uniform float uTime;uniform vec2 uView;uniform vec4 uSites[12];uniform int uSiteCount;uniform vec3 uBoat;uniform float uMoving;
      uniform vec3 uDeep,uBlue,uLagoon,uShallow;
      uniform float uSaturation,uAnimationSpeed,uIslandHeightRatio;uniform vec4 uWave,uEffects;uniform vec2 uShore,uRipple;
      float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      float terrain(vec4 s){vec2 d=p-s.xy;float r=s.w*6.2831853;vec2 q=vec2(d.x*cos(r)+d.y*sin(r),-d.x*sin(r)+d.y*cos(r));
        float a=atan(q.y,q.x),c=a-s.w*5.;float notch=exp(-pow(atan(sin(c),cos(c)),2.)*5.);
        float coast=1.+.13*sin(a*3.+s.w*15.)+.07*sin(a*5.-s.w*11.)-.22*notch;
        float heightScale=s.z*uIslandHeightRatio/1.4;
        return clamp((coast-length(q)/s.z)*3.4*heightScale,-.5,1.4*heightScale)+.035*sin(q.x*.8+s.w*9.)*sin(q.y*.7)*heightScale;}
      void main(){
        float time=uTime*uAnimationSpeed;vec2 drift=vec2(time*.012,-time*.009);
        float broad=noise(p*.023),middle=noise(p*.074+vec2(broad*2.));
        float depth=smoothstep(.16,.82,broad*.7+middle*.3);
        vec3 col=mix(uDeep,uBlue,smoothstep(.1,.65,depth));col=mix(col,uLagoon,smoothstep(.42,.95,depth)*.8);
        // World-anchored reefs: broad soft shelves with darker recessed edges and scattered coral.
        vec2 cell=floor(p/23.),q=fract(p/23.)-.5;float seed=hash(cell+17.);
        vec2 center=(vec2(hash(cell+4.),hash(cell+8.))-.5)*.25;
        float edge=length((q-center)*vec2(.95,1.23))+.035*sin(q.x*27.+seed*20.)+.025*sin(q.y*33.);
        float reef=(1.-smoothstep(.20,.25,edge))*smoothstep(.33,.72,seed)*uEffects.z;
        float shelf=(1.-smoothstep(.245,.28,edge))*smoothstep(.33,.72,seed)*uEffects.z;
        col=mix(col,uDeep*.73,shelf*.15);col=mix(col,mix(uBlue,uShallow,.43),reef*.32);
        float stone=pow(noise(p*1.4+cell),5.)*reef;
        col=mix(col,uDeep*.62,stone*.65);
        vec2 grassCell=floor(p*1.7);vec2 blade=fract(p*1.7)-.5;
        float grass=step(.77,hash(grassCell))*reef*exp(-abs(blade.x+sin(blade.y*5.+time*.35)*.08)*25.)*(1.-smoothstep(.08,.45,abs(blade.y)));
        col=mix(col,vec3(.018,.24,.23),grass*.18);
        // Refraction/caustics stretch and drift instead of flashing in place.
        vec2 warped=p*.8+vec2(sin(p.y*.27+time*.17),cos(p.x*.23-time*.14))*.25+drift;
        float caustic=pow(1.-abs(sin(warped.x+sin(warped.y*1.3)))*abs(sin(warped.y+sin(warped.x*.9))),16.);
        col+=vec3(.09,.17,.12)*caustic*(.10+reef*.2+depth*.12)*uEffects.x;
        float h=-.6;for(int i=0;i<12;i++){if(i>=uSiteCount)break;vec2 offset=p-uSites[i].xy;if(dot(offset,offset)>uSites[i].z*uSites[i].z*2.56)continue;h=max(h,terrain(uSites[i]));}
        float shallow=smoothstep(-.5,.1,h);col=mix(col,uShallow,shallow*.68);
        float tide=uShore.x*sin(time*uShore.y+p.x*.43+p.y*.37);
        float shore=exp(-pow((h+.12+tide)/.075,2.))*.38+exp(-pow((h+.33+tide)/.055,2.))*.13;
        col=mix(col,vec3(.83,.96,.84),shore);
        // Broad translucent sunlight glaze, with small broken glints inside it.
        vec2 screen=p-uView;float glaze=exp(-pow((screen.x-screen.y*.5-17.)/20.,2.));
        col=mix(col,vec3(.46,.88,.70),glaze*uEffects.y);
        vec2 waveP=p*max(.01,uWave.x);float waveTime=time*uWave.y;
        float wave=sin(waveP.x*1.8+waveP.y*.6+sin(waveP.y*.55-waveTime*.3)*uWave.z+waveTime*.45);
        float crossWave=sin(waveP.y*2.6-waveP.x*.2-waveTime*.38);
        float glint=pow(max(0.,wave*crossWave),32.)*smoothstep(.42,.8,noise(p*.36));
        col+=vec3(.6,.72,.57)*glint*(.035+glaze*.2)*uWave.w;
        vec2 delta=p-uBoat.xy;float heading=uBoat.z;
        vec2 wake=vec2(delta.x*cos(heading)-delta.y*sin(heading),delta.x*sin(heading)+delta.y*cos(heading));
        float oval=length(wake/vec2(.85,1.3));float ripple=pow(.5+.5*sin(oval*uRipple.x-time*uRipple.y),10.)*exp(-oval*1.6)*smoothstep(.45,.8,oval);
        col=mix(col,vec3(.84,.96,.88),ripple*uEffects.w);
        float bow=exp(-pow((length(vec2(wake.x,wake.y-.7))-.7)/.1,2.))*smoothstep(0.,.6,wake.y)*uMoving;
        col=mix(col,vec3(.87,.97,.90),bow*.3);
        float luma=dot(col,vec3(.2126,.7152,.0722));col=clamp(mix(vec3(luma),col,max(0.,uSaturation)),0.,1.);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
}
