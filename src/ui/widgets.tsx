import type { ReactNode } from 'react';
import { useId } from 'react';
import { useGame } from '../store';
import type { Pair } from '../engine/catalog';
import type { Command } from '../engine/simulation';
import { number, pair, translator } from './text';

export function useText() {
  const language=useGame(s=>s.settings.language);
  return {language,t:translator(language),l:(x:Pair)=>pair(language,x)};
}
export function Panel({title,kicker,action,children,className=''}:{title:string;kicker?:string;action?:ReactNode;children:ReactNode;className?:string}) {
  return <section className={'panel '+className}><header className="panel-title"><div>{kicker&&<div className="eyebrow">{kicker}</div>}<h2>{title}</h2></div>{action}</header>{children}</section>;
}
export function Meter({value,kind}:{value:number;kind?:string}) {
  return <div className={'meter '+(kind??(value<24?'danger':value<50?'warn':''))} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.max(0,Math.min(100,value)))}><i style={{width:Math.max(0,Math.min(100,value))+'%'}}/></div>;
}
export function Order({command,children,disabled=false,className=''}:{command:Command;children:ReactNode;disabled?:boolean;className?:string}) {
  const dispatch=useGame(s=>s.dispatch);
  return <button className={className} disabled={disabled} onClick={()=>dispatch(command)}>{children}</button>;
}
export function Stat({label,value,detail}:{label:string;value:ReactNode;detail?:string}) {
  return <div className="stat"><span>{label}</span><strong>{value}</strong>{detail&&<small>{detail}</small>}</div>;
}
export function Range({label,value,min=0,max=100,step=1,onChange,suffix='%',digits=0}:{label:string;value:number;min?:number;max?:number;step?:number;onChange:(n:number)=>void;suffix?:string;digits?:number}) {
  const id=useId();
  return <div className="range"><label htmlFor={id}>{label}<b>{number(value,digits)}{suffix}</b></label><input id={id} type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(Number(e.target.value))}/></div>;
}
export function Spark({values,label}:{values:number[];label:string}) {
  const id=useId();
  if(values.length<2) return null;
  const min=Math.min(...values),max=Math.max(...values);
  const x=(i:number)=>i*300/(values.length-1);
  const y=(n:number)=>77-68*((max===min?.5:(n-min)/(max-min)));
  const points=values.map((n,i)=>x(i)+','+y(n)).join(' ');
  return <svg className="spark" viewBox="0 0 300 84" preserveAspectRatio="none" role="img" aria-label={label}><defs><linearGradient id={id} x2="0" y2="1"><stop stopColor="#63d4df" stopOpacity=".33"/><stop offset="1" stopColor="#63d4df" stopOpacity="0"/></linearGradient></defs><path d={'M0 84 L'+points.replaceAll(' ',' L')+' L300 84Z'} fill={'url(#'+id+')'}/><path d="M0 25H300 M0 50H300 M0 75H300" stroke="#243449" strokeDasharray="3 5"/><polyline vectorEffect="non-scaling-stroke" points={points} fill="none" stroke="#70d5e0" strokeWidth="1.5"/></svg>;
}
