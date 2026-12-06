import {useEffect,useRef,type ReactNode} from 'react';
import {X} from 'lucide-react';

export function Modal({title,eyebrow,children,onClose,wide=false}: {title:string;eyebrow:string;children:ReactNode;onClose?:()=>void;wide?:boolean}) {
  const panel=useRef<HTMLDivElement>(null);
  const closeRef=useRef(onClose);closeRef.current=onClose;
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;
    const root=panel.current;const first=root?.querySelector<HTMLElement>('input,textarea')??root?.querySelector<HTMLElement>('button');first?.focus();
    const key=(e:KeyboardEvent)=>{
      if(e.key==='Escape'&&closeRef.current){e.preventDefault();closeRef.current();}
      if(e.key==='Tab'&&root){const nodes=[...root.querySelectorAll<HTMLElement>('button:not(:disabled),input,textarea,select,a[href]')];if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
    };
    document.addEventListener('keydown',key);return()=>{document.removeEventListener('keydown',key);previous?.focus();};
  },[]);
  return <div className="modal-backdrop"><div ref={panel} className={`modal ${wide?'modal-wide':''}`} role="dialog" aria-modal="true" aria-label={title}>
    {onClose&&<button className="icon-button modal-close" onClick={onClose} aria-label="Close dialog"><X size={19}/></button>}
    <span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{children}
  </div></div>;
}

