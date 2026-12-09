import { useEffect, useRef, useState } from 'react';
import { LY, STARS, difference, norm, seeded } from '../engine/catalog';
import type { Language, Vector } from '../engine/catalog';
import { starOf } from '../engine/state';
import type { Game } from '../engine/state';
import { number, pair, translator } from './text';

function planetTexture() {
  const size=480;
  const canvas=document.createElement('canvas');
  canvas.width=size;canvas.height=size;
  const ctx=canvas.getContext('2d')!;
  const pixels=ctx.createImageData(size,size);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const u=(x-size/2)/(size*.48),v=(y-size/2)/(size*.48);
    const r=u*u+v*v;
    if(r>1) continue;
    const z=Math.sqrt(1-r);
    const lat=Math.asin(v);
    const lon=Math.atan2(u,z);
    const density=Math.sin(lon*16+Math.sin(lat*13)*2)*.38+Math.sin(lat*23-lon*9)*.26+Math.sin(lon*51+lat*44)*.12+Math.sin(x*2.7+y*5.2)*.075;
    const clouds=Math.max(0,Math.sin(lat*39+lon*8.3+Math.sin(lon*11.4)*1.8)*.46+density*.45)*.7;
    const light=Math.max(0,-u*.66-v*.57+z*.13);
    const rim=(1-z)**3.4*Math.max(0,-u*.7-v*.51+.22);
    const a=light**.8*(density+.96)+clouds*light;
    const off=(y*size+x)*4;
    pixels.data[off]=12+a*65+rim*103;
    pixels.data[off+1]=20+a*124+rim*173;
    pixels.data[off+2]=36+a*155+rim*204;
    pixels.data[off+3]=255*Math.min(1,(1-Math.sqrt(r))*240);
  }
  ctx.putImageData(pixels,0,0);
  return canvas;
}

export function Vista({animation}:{animation:boolean}) {
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current;
    const ctx=canvas?.getContext('2d');
    if(!canvas||!ctx) return;
    const sphere=planetTexture();
    let state=4042391;
    const random=()=>{state=seeded(state);return state/4294967296;};
    const stars=Array.from({length:390},()=>[random(),random(),random(),random()]);
    let frame=0;
    let last=-1000;
    const draw=(time:number)=>{
      if(time-last<37) {if(animation) frame=requestAnimationFrame(draw);return;}
      last=time;
      const rect=canvas.getBoundingClientRect();
      const scale=Math.min(2,window.devicePixelRatio||1);
      const w=rect.width,h=rect.height;
      if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)) {canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);}
      ctx.setTransform(scale,0,0,scale,0,0);
      ctx.clearRect(0,0,w,h);
      const cx=w*.72,cy=h*.51,r=Math.min(w*.42,h*.58);
      let gradient=ctx.createRadialGradient(cx,cy,30,cx,cy,r*1.6);
      gradient.addColorStop(0,'#1c344b');
      gradient.addColorStop(.63,'#0e2031');
      gradient.addColorStop(1,'#080e18');
      ctx.fillStyle=gradient;
      ctx.fillRect(0,0,w,h);
      const offset=animation?time*.001:0;
      for(const [x,y,a,s] of stars) {
        const px=(x*w+offset*s*.48)%w;
        ctx.globalAlpha=.12+a*.7;
        ctx.fillStyle=s>.94?'#9ddce8':'#bacbd9';
        ctx.fillRect(px,y*h,s>.96?1.8:.75,s>.96?1.8:.75);
      }
      ctx.globalAlpha=1;
      gradient=ctx.createRadialGradient(cx,cy,r*.89,cx,cy,r*1.19);
      gradient.addColorStop(0,'#1d5775');
      gradient.addColorStop(.45,'#1c486639');
      gradient.addColorStop(1,'#315a7000');
      ctx.fillStyle=gradient;
      ctx.fillRect(cx-r*1.2,cy-r*1.2,r*2.4,r*2.4);
      ctx.drawImage(sphere,cx-r,cy-r,r*2,r*2);
      ctx.save();
      ctx.translate(cx,cy);
      ctx.rotate(-.27);
      ctx.setLineDash([2,8]);
      ctx.strokeStyle='#7fa9bd52';
      ctx.lineWidth=1;
      ctx.beginPath();
      ctx.ellipse(0,0,r*1.18,r*.53,0,0,Math.PI*2);
      ctx.stroke();
      ctx.restore();
      const sx=cx-r*.72+Math.sin(offset*.27)*8,sy=cy+r*.14;
      ctx.save();
      ctx.translate(sx,sy);
      ctx.rotate(-.28);
      ctx.shadowColor='#65d8ff';
      ctx.shadowBlur=14;
      ctx.fillStyle='#78cce9';
      ctx.fillRect(-53,-3,19,6);
      ctx.shadowBlur=0;
      ctx.fillStyle='#465666';
      ctx.beginPath();
      ctx.moveTo(-37,-6);ctx.lineTo(-14,-8);ctx.lineTo(-8,-15);ctx.lineTo(13,-15);ctx.lineTo(22,-6);ctx.lineTo(46,-3);ctx.lineTo(48,3);ctx.lineTo(16,6);ctx.lineTo(6,13);ctx.lineTo(-16,11);ctx.lineTo(-20,5);ctx.lineTo(-37,5);
      ctx.closePath();ctx.fill();
      ctx.strokeStyle='#b9d1dd';
      ctx.stroke();
      ctx.strokeStyle='#5e879e';
      ctx.strokeRect(-12,-19,20,36);
      ctx.fillStyle='#bcecff';
      ctx.fillRect(29,-2,4,2);
      ctx.restore();
      if(animation) frame=requestAnimationFrame(draw);
    };
    const resize=()=>{last=-1000;if(!animation) draw(0);};
    addEventListener('resize',resize);
    draw(0);
    return ()=>{removeEventListener('resize',resize);cancelAnimationFrame(frame);};
  },[animation]);
  return <canvas className="vista" ref={ref} aria-hidden="true"/>;
}

const color:Record<string,string>={A:'#a1c8ff',M:'#e9866e',K:'#f8b981',G:'#f0db95',F:'#e1e9fa',D:'#bacde4'};
export function StarMap({game,language,selected,onSelect,compact=false}:{game:Game;language:Language;selected:string;onSelect:(id:string)=>void;compact?:boolean}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const hits=useRef<{id:string;x:number;y:number}[]>([]);
  const drag=useRef<{x:number;y:number;shift:boolean;moved:boolean}|null>(null);
  const [offset,setOffset]=useState([0,0]);
  const [zoom,setZoom]=useState(1);
  const [filter,setFilter]=useState('all');
  const [system,setSystem]=useState(false);
  const [measure,setMeasure]=useState(false);
  const t=translator(language);
  useEffect(()=>{
    const node=canvas.current;
    const ctx=node?.getContext('2d');
    if(!node||!ctx) return;
    const draw=()=>{
      const {width:w,height:h}=node.getBoundingClientRect();
      const dpr=Math.min(2,window.devicePixelRatio||1);
      const pw=Math.round(w*dpr),ph=Math.round(h*dpr);
      if(node.width!==pw||node.height!==ph) {node.width=pw;node.height=ph;}
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,w,h);
      ctx.fillStyle='#080f1c';ctx.fillRect(0,0,w,h);
      ctx.strokeStyle='#172337';ctx.lineWidth=1;
      for(let x=(w/2+offset[0])%36;x<w;x+=36) {ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
      for(let y=(h/2+offset[1])%36;y<h;y+=36) {ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
      const scale=Math.min(w/(compact?16:27),h/(compact?13:24))*zoom;
      const project=(v:Vector):[number,number]=>[w/2+offset[0]+v[0]/LY*scale,h/2+offset[1]+(v[1]*.83-v[2]*.42)/LY*scale];
      ctx.font=(compact?'9':'11')+'px monospace';
      if(system && game.worlds.length) {
        hits.current=[];
        ctx.fillStyle='#d2c68c';ctx.beginPath();ctx.arc(w/2,h/2,6,0,Math.PI*2);ctx.fill();
        game.worlds.forEach((world,i)=>{
          const radius=Math.min(w,h)*(.08+i*.078)*zoom;
          ctx.strokeStyle='#304d62';ctx.beginPath();ctx.ellipse(w/2,h/2,radius*1.12,radius*.7,0,0,Math.PI*2);ctx.stroke();
          const angle=1.27+i*2.35;
          ctx.fillStyle=game.surveys[world.id]?'#8be2e4':'#89a5bb';
          ctx.beginPath();ctx.arc(w/2+Math.cos(angle)*radius*1.12,h/2+Math.sin(angle)*radius*.7,3,0,Math.PI*2);ctx.fill();
        });
        return;
      }
      const origin=project([0,0,0]);
      const current=project(game.flight.position);
      const target=project(starOf(game).position);
      const line=(a:[number,number],b:[number,number],ink:string,dash:number[])=>{
        ctx.strokeStyle=ink;ctx.setLineDash(dash);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();ctx.setLineDash([]);
      };
      const journey=[origin,...game.routeLegs.slice(1).map(project),current];
      for(let i=1;i<journey.length;i++) line(journey[i-1],journey[i],'#4c9fa0',[]);
      line(current,target,'#67d4dd',[4,5]);
      if(measure) {
        const star=STARS.find(s=>s.id===selected);
        if(star) {
          line(current,project(star.position),'#d9b677',[2,4]);
          ctx.fillStyle='#d9b677';
          ctx.fillText(number(norm(difference(star.position,game.flight.position))/LY,2)+' ly',current[0]+9,current[1]-11);
        }
      }
      hits.current=[];
      for(const star of STARS) {
        if(filter!=='all'&&star.spectral!==filter&&star.id!==game.flight.target&&star.id!=='sol') continue;
        const [x,y]=project(star.position);
        if(x<0||y<0||x>w||y>h) continue;
        hits.current.push({id:star.id,x,y});
        ctx.fillStyle=color[star.spectral]??'#a9bacc';
        ctx.beginPath();ctx.arc(x,y,star.id===selected?4:2.6,0,Math.PI*2);ctx.fill();
        if(star.id===selected||star.id==='sol'||star.id===game.flight.target) {
          ctx.strokeStyle=star.id===selected?'#79cad8':'#71859f';
          ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.stroke();
          ctx.fillStyle='#bfd9e7';
          ctx.fillText(pair(language,star.name),x+12,y+4);
        }
      }
      ctx.fillStyle='#a5fff0';ctx.beginPath();ctx.moveTo(current[0]+5,current[1]);ctx.lineTo(current[0]-4,current[1]-4);ctx.lineTo(current[0]-4,current[1]+4);ctx.closePath();ctx.fill();
    };
    const resize=new ResizeObserver(draw);resize.observe(node);draw();
    return ()=>resize.disconnect();
  },[game,selected,language,offset,zoom,filter,system,measure,compact]);
  return <div className={'star-map'+(compact?' compact':'')}>
    <canvas ref={canvas} aria-label={t('Звёздная карта','Stellar map')} onPointerDown={e=>{drag.current={x:e.clientX,y:e.clientY,moved:false,shift:e.shiftKey};e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerMove={e=>{const d=drag.current;if(!d)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.abs(dx)+Math.abs(dy)<2)return;d.x=e.clientX;d.y=e.clientY;d.moved=true;setOffset(([x,y])=>[x+dx,y+dy]);}}
      onPointerCancel={()=>{drag.current=null;}}
      onPointerUp={e=>{const d=drag.current;drag.current=null;if(d?.moved)return;const r=e.currentTarget.getBoundingClientRect();const hit=hits.current.map(s=>({...s,d:Math.hypot(s.x-e.clientX+r.left,s.y-e.clientY+r.top)})).sort((a,b)=>a.d-b.d)[0];if(hit&&hit.d<15)onSelect(hit.id);}} />
    <div className="map-tools">
      <button onClick={()=>setZoom(z=>Math.min(5,z*1.25))} aria-label={t('Приблизить','Zoom in')}>+</button>
      <button onClick={()=>setZoom(z=>Math.max(.4,z/1.25))} aria-label={t('Отдалить','Zoom out')}>−</button>
      <button onClick={()=>{setOffset([0,0]);setZoom(1);}} aria-label={t('Центрировать','Center')}>⌖</button>
      {!compact&&<><select value={filter} onChange={e=>setFilter(e.target.value)} aria-label={t('Спектр','Spectral class')}><option value="all">{t('Все','All')}</option>{Object.keys(color).map(x=><option key={x}>{x}</option>)}</select>
      <button className={measure?'active':''} onClick={()=>setMeasure(v=>!v)}>{t('Линейка','Ruler')}</button>
      {!!game.worlds.length&&<button onClick={()=>setSystem(v=>!v)}>{system?t('Звёзды','Stars'):t('Система','System')}</button>}</>}
    </div>
    <div className="map-caption"><span>{system?t('Орбитальная схема','Orbital layout'):'ICRS · XY'}</span><span>{number(zoom,1)}×</span></div>
  </div>;
}
