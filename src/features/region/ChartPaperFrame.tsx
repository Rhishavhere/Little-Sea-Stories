import { useLayoutEffect,useRef,useState,type RefObject } from 'react';
import { paperFrame } from './paperCutGeometry';

/** Pale paper rim with a cut-out chart opening; no image or map-art changes. */
export function PaperFrame({sheet}:{sheet:RefObject<HTMLElement>}){
  const svg=useRef<SVGSVGElement>(null);
  const [size,setSize]=useState({width:1100,height:740});
  const frame=paperFrame(size.width,size.height,size.width<550?14:20);
  useLayoutEffect(()=>{
    const element=sheet.current;if(!element)return;
    const resize=()=>{
      const width=element.clientWidth,height=element.clientHeight;if(!width||!height)return;
      const next=paperFrame(width,height,width<550?14:20);element.style.setProperty('--paper-cut-outline',next.clip);
      setSize(current=>current.width===width&&current.height===height?current:{width,height});
    };
    const observer=new ResizeObserver(resize);observer.observe(element);resize();return()=>{observer.disconnect();element.style.removeProperty('--paper-cut-outline');};
  },[sheet]);
  return <svg ref={svg} className="chart-torn-frame" aria-hidden="true" viewBox={`0 0 ${size.width} ${size.height}`} preserveAspectRatio="none">
    <path d={`${frame.outerPath} ${frame.innerPath}`} fill="#eee5cf" fillRule="evenodd"/>
    <path d={frame.outerPath} className="paper-outer-fiber"/>
    <path d={frame.innerPath} className="paper-inner-fiber"/>
    <path d={`${frame.outerPath} ${frame.innerPath}`} fill="url(#chart-paper-fibers)" fillRule="evenodd" opacity=".24"/>
    <defs><pattern id="chart-paper-fibers" width="97" height="83" patternUnits="userSpaceOnUse"><path d="m7 12 8-.5m31 9 12 .4M18 63l9-.7m37-20 7 1M82 72l8-.3" stroke="#b9a984" strokeWidth=".45" opacity=".5"/><path d="m24 35 11 .5m41-26 9-.4M4 79l8-.3m42-13 9 .5" stroke="#fff9e5" strokeWidth="1.3" opacity=".7"/></pattern></defs>
  </svg>;
}
