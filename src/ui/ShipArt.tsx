import { useEffect, useRef } from 'react';
import { seeded } from '../engine/catalog';
import type { Ship } from '../engine/catalog';

type Design = {length:number;depth:number;rings:number[];pods:number;engines:number;wing:number;nose:number};
const designs:Record<string,Design>={
  pathfinder:{length:162,depth:15,rings:[],pods:2,engines:1,wing:26,nose:49},
  pioneer:{length:222,depth:16,rings:[63],pods:3,engines:2,wing:20,nose:34},
  odyssey:{length:254,depth:15,rings:[105,154],pods:3,engines:2,wing:24,nose:32},
  leviathan:{length:286,depth:25,rings:[99],pods:5,engines:3,wing:28,nose:20},
  genesis:{length:322,depth:20,rings:[99,160,222],pods:6,engines:3,wing:34,nose:24},
};

export function ShipArt({ship,label}:{ship:Ship;label:string}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const node=canvas.current;
    const ctx=node?.getContext('2d');
    if(!node||!ctx) return;
    const design=designs[ship.id];
    const render=()=>{
      const {width:w,height:h}=node.getBoundingClientRect();
      if(!w||!h) return;
      const ratio=Math.min(2,window.devicePixelRatio||1);
      node.width=Math.round(w*ratio);
      node.height=Math.round(h*ratio);
      ctx.setTransform(ratio,0,0,ratio,0,0);
      const backdrop=ctx.createRadialGradient(w*.61,h*.57,6,w*.61,h*.57,w*.60);
      backdrop.addColorStop(0,'#1b3851');
      backdrop.addColorStop(.64,'#102236');
      backdrop.addColorStop(1,'#0a1422');
      ctx.fillStyle=backdrop;
      ctx.fillRect(0,0,w,h);
      ctx.strokeStyle='#253e53';
      ctx.lineWidth=.75;
      for(let x=w%22/2;x<w;x+=22) {
        ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();
      }
      for(let y=h%22/2;y<h;y+=22) {
        ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();
      }
      let seed=614;
      for(let i=0;i<60;i++) {
        seed=seeded(seed);const tx=(seed%1000)/1000*w;
        seed=seeded(seed);const ty=(seed%1000)/1000*h;
        ctx.fillStyle=i%8===0?'#abccdd88':'#7ba0b548';
        ctx.fillRect(tx,ty,i%8===0?1.5:.85,i%8===0?1.5:.85);
      }

      const length=design.length;
      const scale=Math.min(w/(length+145),h/176,1.44);
      const polygon=(points:number[][],fill:string|CanvasGradient,stroke='#7392a6')=>{
        ctx.beginPath();
        points.forEach(([x,y],i)=>{if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});
        ctx.closePath();
        ctx.fillStyle=fill;ctx.fill();
        ctx.strokeStyle=stroke;ctx.lineWidth=.75;ctx.stroke();
      };
      ctx.save();
      ctx.translate(w*.52,h*.52);
      ctx.scale(scale,scale);
      ctx.rotate(-.16);
      ctx.translate(-length/2,0);
      ctx.setLineDash([3,5]);
      ctx.strokeStyle='#76a7bd6e';
      ctx.beginPath();ctx.moveTo(-44,0);ctx.lineTo(length+26,0);ctx.stroke();
      ctx.setLineDash([]);
      const depth=design.depth;
      const metal=ctx.createLinearGradient(0,-depth-12,0,depth+13);
      metal.addColorStop(0,'#b3c9d7');metal.addColorStop(.29,'#66859b');
      metal.addColorStop(.50,'#3f5b73');metal.addColorStop(.52,'#30495e');metal.addColorStop(1,'#102033');
      const engine=ctx.createLinearGradient(-42,0,-1,0);
      engine.addColorStop(0,'#00000000');engine.addColorStop(.6,ship.color+'63');engine.addColorStop(1,'#b6f3ff');
      for(let i=0;i<design.engines;i++) {
        const y=(i-(design.engines-1)/2)*15;
        polygon([[-44,y-1],[-13,y-5],[3,y-4],[3,y+4],[-13,y+5]],engine,'#6da4b51c');
        polygon([[-9,y-7],[27,y-7],[35,y-3],[35,y+3],[27,y+7],[-9,y+7]],metal);
        ctx.fillStyle=ship.color;ctx.fillRect(-10,y-4,2,8);
      }
      polygon([[16,0],[44,-depth-design.wing],[75,-depth-design.wing],[94,-depth],[91,depth],[74,depth+design.wing],[44,depth+design.wing]],'#29465e','#5b869f');
      polygon([[2,-depth*.62],[29,-depth],[length-design.nose,-depth*.68],[length,0],[length-design.nose,depth*.72],[32,depth],[2,depth*.6]],metal,'#bacedd');
      for(let i=0;i<design.pods;i++) {
        const x=38+(length-80)*i/design.pods;
        const podWidth=Math.min((length-75)/design.pods-4,29);
        polygon([[x,-depth-3],[x+podWidth,-depth-3],[x+podWidth+4,-depth+4],[x+podWidth,depth-5],[x,depth-2],[x-3,depth-6]],metal,'#7593a7');
        ctx.fillStyle='#182e42';ctx.fillRect(x+5,-6,podWidth*.58,9);
        ctx.fillStyle=ship.color+'a9';ctx.fillRect(x+5,-6,Math.max(3,podWidth*.42),1.4);
      }
      for(const x of design.rings) {
        const r=depth+design.wing;
        ctx.beginPath();ctx.ellipse(x,-2,10,r,-.09,0,Math.PI*2);
        ctx.strokeStyle='#102236';ctx.lineWidth=7;ctx.stroke();
        ctx.strokeStyle='#65859a';ctx.lineWidth=4;ctx.stroke();
        ctx.strokeStyle=ship.color+'9a';ctx.lineWidth=.9;ctx.stroke();
        for(const y of [-r+6,r-7]) {
          ctx.fillStyle='#c2d5e0';ctx.fillRect(x-2,y,4,3);
        }
      }
      const canopy=length-design.nose*.72;
      polygon([[canopy-14,-5],[canopy-1,-9],[canopy+15,-.5],[canopy+8,4],[canopy-11,4]],'#203e5b',ship.color);
      ctx.fillStyle=ship.color;ctx.fillRect(canopy-9,-3,11,1.5);
      ctx.restore();
    };
    const observer=new ResizeObserver(render);
    observer.observe(node);
    render();
    return ()=>observer.disconnect();
  },[ship]);
  return <canvas className="ship-art" ref={canvas} role="img" aria-label={label}/>;
}
