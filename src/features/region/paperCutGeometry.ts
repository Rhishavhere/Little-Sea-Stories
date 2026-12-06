interface Point {x:number;y:number}

const grain=(index:number,seed:number)=>{const value=Math.sin(index*127.1+seed*311.7)*43758.5453;return value-Math.floor(value);};

/** Stable, independently torn inside/outside edges; generated only when the sheet resizes. */
export function paperFrame(width:number,height:number,inset:number){
  const fiberScale=width<550?.7:1;
  const outline=(margin:number,seed:number,inner:boolean)=>{
    const left=margin+3,right=width-margin-3,top=margin+3,bottom=height-margin-3;
    const corners=[{x:left,y:top},{x:right,y:top},{x:right,y:bottom},{x:left,y:bottom}],normals=[{x:0,y:1},{x:-1,y:0},{x:0,y:-1},{x:1,y:0}];
    const points:Point[]=[];
    for(let edge=0;edge<4;edge++){
      const from=corners[edge],to=corners[(edge+1)%4],normal=normals[edge],steps=Math.max(6,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/21));
      for(let i=0;i<steps;i++){
        const t=i/steps,noise=grain(i,seed+edge*7),chip=noise>.91?(inner?-3.8:4.3):noise<.07&&inner?3.5:0;
        const wave=Math.sin(t*17+seed+edge)*1.05+Math.sin(t*41+edge*2)*.45;
        const cut=(inner?wave+(noise-.5)*1.8+chip:1.4+wave+(noise-.5)*1.2+chip)*fiberScale;
        points.push({x:from.x+(to.x-from.x)*t+normal.x*cut,y:from.y+(to.y-from.y)*t+normal.y*cut});
      }
    }
    return points;
  };
  const outer=outline(0,117,false),inner=outline(inset,461,true);
  const number=(n:number)=>n.toFixed(2),path=(points:Point[])=>points.map((p,i)=>`${i?'L':'M'}${number(p.x)},${number(p.y)}`).join(' ')+' Z';
  return {outerPath:path(outer),innerPath:path(inner),clip:`polygon(${outer.map(p=>`${number(p.x)}px ${number(p.y)}px`).join(',')})`};
}
