import { GENDERS, SKILLS, SPECIALTIES, TRAITS } from './captains';
import type { CaptainProfile, Gender } from './captains';
import { CARGO, GOVERNMENTS, SHIPS, SPONSORS, STARS, clamp } from './catalog';
import type { Vector } from './catalog';
import { BUILDING_BY_ID, EARTH_TIMELINE, EVENT_BY_ID, LAW_BY_ID } from './content';
import { legacyEffect } from './effects';
import { cargoTotals, defaultSetup, manifest } from './preparation';
import type { Setup } from './preparation';
import { createGame } from './state';
import type { CaptainRecord, Entry, Game, Settlement, Signal, Society, World } from './state';

export const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
const obj=(value:unknown)=>object(value)?value:{};
const arr=(value:unknown):unknown[]=>Array.isArray(value)?value:[];
const n=(value:unknown,fallback=0)=>typeof value==='number'&&Number.isFinite(value)?value:fallback;
const s=(value:unknown,fallback='')=>typeof value==='string'?value:fallback;
const int=(value:unknown,min:number,max:number,fallback=min)=>Math.round(clamp(n(value,fallback),min,max));
const listOfIds=(value:unknown,ids:ReadonlyMap<string,unknown>)=>[...new Set(arr(value).map(id=>s(id)).filter(id=>ids.has(id)))];

const traitMap:Record<number,string>={
  0:'pragmatic',1:'resolute',2:'cautious',3:'resolute',4:'hardline',6:'empathetic',7:'cautious',8:'dogmatic',9:'pragmatic',10:'impulsive',
  11:'suspicious',12:'diligent',13:'wasteful',16:'cautious',17:'resolute',18:'resolute',19:'aloof',21:'aloof',22:'pragmatic',23:'wasteful',
  24:'diligent',26:'hardline',27:'cautious',28:'curious',29:'resolute',
};
function legacyProfile(raw:unknown,names?:[string,string]):CaptainProfile {
  const p=obj(raw);
  const oldGender=s(p.gender).toLowerCase();
  const gender:Gender=Object.hasOwn(GENDERS,oldGender)?oldGender as Gender:oldGender==='ж'?'female':oldGender==='м'?'male':'unspecified';
  const specialty=int(p.specialty,0,SPECIALTIES.length-1,defaultSetup.captain.specialty);
  return {
    first:(names?.[0]??s(p.first)).trim().slice(0,36)||defaultSetup.captain.first,
    last:(names?.[1]??s(p.last)).trim().slice(0,36)||defaultSetup.captain.last,
    age:int(p.age,21,names?120:80,defaultSetup.captain.age),gender,specialty,
    skills:arr(p.skills).map(v=>s(v)).filter(id=>SKILLS.some(k=>k.id===id)).slice(0,2),
    traits:[...new Set(arr(p.traits).flatMap(v=>typeof v==='number'?(traitMap[v]?[traitMap[v]]:[]):TRAITS.some(t=>t.id===v)?[s(v)]:[]))].slice(0,3),
  };
}
function legacySetup(old:Record<string,unknown>):Setup {
  const ship=SHIPS.find(x=>x.id===old.ship);
  const star=STARS.find(x=>x.id===old.target&&x.id!=='sol');
  if(!ship||!star||!object(old.captain)||!object(old.cargo)) throw new Error('save-invalid');
  const setup:Setup={
    ...defaultSetup,name:s(old.name).trim().slice(0,40)||defaultSetup.name,ship:ship.id,target:star.id,
    sponsor:int(old.sponsor,0,SPONSORS.length-1),difficulty:int(old.difficulty,0,4,1),
    cargo:{},captain:legacyProfile(old.captain),seed:s(old.seed,defaultSetup.seed).trim().slice(0,80)||defaultSetup.seed,risk:clamp(n(old.risk,1),.5,2),
  };
  const names:Record<string,string>={charge:'fuel',food:'food',reinforcement:'shield',probes:'probes',landers:'landers',habitatKit:'build',archive:'lab'};
  for(const item of CARGO) {
    const count=int(old.cargo[names[item.id]],0,item.max);
    if(!count) continue;
    const totals=cargoTotals(setup);
    const allowed=Math.min(count,Math.floor((ship.cargo-totals.slots)/item.slots),
      Math.floor((ship.budget-ship.cost+SPONSORS[setup.sponsor].budget-totals.credits)/item.cost));
    if(allowed>0) setup.cargo[item.id]=allowed;
  }
  return setup;
}
function scienceChannel(channel:string) {
  return ({science:'knowledge',economy:'stores',security:'politics',personal:'civil'} as Record<string,string>)[channel]??channel;
}
const oldSignalKind:Record<string,Signal['kind']>={report:'report',science:'archive',technical:'archive',political:'autonomy',personal:'report',emergency:'report',bulletin:'bulletin'};
function legacySignals(value:unknown):Signal[] {
  const signals:Signal[]=[];
  const responded=new Set<number>();
  for(const raw of arr(value)) {
    const old=obj(raw);
    const kind=oldSignalKind[s(old.kind)];
    if(!kind||!['in','out'].includes(s(old.direction))) continue;
    const direction=old.direction as 'out'|'in';
    const sent=n(old.sent);
    const parent=direction==='in'&&kind!=='bulletin'?
      signals.find(p=>p.direction==='out'&&p.kind===kind&&p.arrival!==null&&p.arrival<=sent&&!responded.has(p.id)):undefined;
    if(parent) responded.add(parent.id);
    signals.push({id:n(old.id),kind,direction,sent,distance:n(old.distance),arrival:old.arrival===null?null:n(old.arrival),text:s(old.text),
      ...(typeof old.bulletin==='string'?{bulletin:old.bulletin}:{}),...(parent?{parent:parent.id}:{})});
  }
  return signals;
}
function legacySettlements(raw:unknown):Settlement[] {
  return arr(raw).map(value=>{
    const old=obj(value);
    const stocks=obj(old.stock);
    const buildings:Record<string,number>={};
    const converted:Record<string,string>={solarfield:'solar',outpost:'outpost',workshop:'warehouse',reclaim:'warehouse',recycler:'warehouse',
      factory:'warehouse',mill:'warehouse',spaceport:'pad',university:'school',observatory:'school',lab:'school'};
    for(const [id,count] of Object.entries(obj(old.buildings))) {
      const next=converted[id]??id;
      if(BUILDING_BY_ID.has(next)) buildings[next]=(buildings[next]??0)+int(count,0,1000);
    }
    const reserve=(buildings.warehouse??0)*180;
    return {
      id:s(old.id),world:s(old.world),region:int(old.region,0,11),population:int(old.population,0,1e7),
      stores:{energy:clamp(100+n(stocks.parts)*.6+n(stocks.metal)*.4,0,240+reserve),food:clamp(n(stocks.food),0,260+reserve)},
      buildings,queue:arr(old.queue).flatMap(work=>{
        const item=obj(work);
        const id=converted[s(item.id)]??s(item.id);
        const def=BUILDING_BY_ID.get(id);
        if(!def||n(item.total)<=0) return [];
        return [{id,remaining:Math.max(.01,def.days*clamp(n(item.remaining)/n(item.total)))}];
      }),
      stability:clamp(n(old.stability,70),0,100),habitat:n(old.habitat,150),sustained:int(old.sustained,0,10000000),flow:{energy:0,food:0},
    };
  });
}
function societyFrom(g:Game,old:Record<string,unknown>):Society {
  return {
    idea:clamp(n(old.morale,g.society.idea)*.85+10-n(old.autonomy)*.2,0,100),
    knowledge:clamp(n(old.education,g.society.knowledge)+n(obj(old.resources).data)*.012,0,100),
    gene:clamp(g.society.gene+g.day/365.25*.38+700/Math.max(120,SHIPS.find(x=>x.id===g.setup.ship)!.capacity),0,100),
    trust:clamp(n(old.trust,g.society.trust),0,100),
  };
}
export function migrateSave(input:unknown):unknown {
  if(!object(input)) return input;
  const old=input.version===0&&object(input.game)?{...input.game,version:1}:input;
  if(old.version!==1) return old;
  if(!object(old.setup)||!object(old.flight)||!object(old.resources)||!Array.isArray(old.cohorts)||old.cohorts.length!==5||
    !old.cohorts.every(x=>typeof x==='number'&&Number.isFinite(x)&&x>=0)) throw new Error('save-invalid');
  const setup=legacySetup(old.setup);
  const g=createGame(setup);
  const ship=SHIPS.find(x=>x.id===setup.ship)!;
  const initial=manifest(setup,ship);
  g.day=int(old.day,0,10000000);
  g.rng=int(old.rng,0,0xffffffff,g.rng);
  g.flight=old.flight as unknown as Game['flight'];
  g.hull=clamp(n(old.condition,100)/100)*g.hullMax;
  const wet=Math.min(n(old.resources.fuel)/.02,n(old.resources.propellant)/.98);
  g.stores.energy=clamp(wet/1000,0,g.limits.energy);
  const stockRates=[1.4,1,.84,.69,.78];
  const oldStart=ship.capacity*(2.5+.75*n(obj(old.setup.cargo).food))*stockRates[setup.difficulty];
  g.stores.food=clamp(n(old.resources.food)/oldStart*initial.stores.food,0,g.limits.food);
  g.arrivals=int(old.arrivals,0,10000);
  g.routeLegs=Array.isArray(old.routeLegs)&&old.routeLegs.length?old.routeLegs as Vector[]:g.routeLegs;
  g.cohorts=old.cohorts as number[];
  g.cryo=int(old.cryo,0,ship.capacity);
  g.cryoCapacity=Math.max(g.cryo,ship.cryo);
  g.society=societyFrom(g,old);
  g.births=Math.max(0,n(old.births));
  g.deaths=Math.max(0,n(old.deaths));
  g.government=int(old.government,0,GOVERNMENTS.length-1,g.government);
  g.reformDay=int(old.reform,0,g.day);
  g.reviewAfter=g.day+730;
  g.laws=listOfIds(old.laws,LAW_BY_ID);
  g.nextFaction=g.day+120;
  const officer=arr(old.officers).map(obj).find(o=>o.id===old.captain);
  if(officer) {
    const [first,...last]=s(officer.name).split(/\s+/);
    g.captain={...legacyProfile(officer,[first,last.join(' ')]),id:int(officer.id,0,1000000),appointed:g.day};
    g.captainActive=officer.alive!==false;
  }
  const captains:CaptainRecord[]=arr(old.captains).flatMap(value=>{
    const c=obj(value);
    if(typeof c.name!=='string') return [];
    return [{id:int(c.id,0,1000000),day:int(c.day,0,g.day),name:c.name,method:'legacy',reason:'legacy'}];
  });
  const latest=captains.at(-1);
  if(latest&&latest.id===g.captain.id) g.captain.appointed=latest.day;
  g.captains=captains.length?captains:g.captains;
  g.termDay=Math.max(g.day+30,g.captain.appointed+Math.round(GOVERNMENTS[g.government].term*365.25));
  g.journal=arr(old.journal).map(value=>{
    const raw=obj(value);
    return {...raw,channel:scienceChannel(s(raw.channel)),...(raw.role!==0&&raw.role!==-1?{actor:undefined}:{})} as Entry;
  }).map(e=>{if(e.actor===undefined) delete e.actor;return e;});
  g.serial=int(old.serial,g.journal.length,1e9);
  g.seen=listOfIds(old.seen,EVENT_BY_ID);
  const event=s(old.event);
  g.event=EVENT_BY_ID.has(event)?event:null;
  g.eventDecisions=Object.fromEntries(Object.entries(obj(old.eventDecisions)).filter(([id])=>EVENT_BY_ID.has(id)).map(([id,result])=>[id,{
    day:int(obj(result).day,0,g.day),option:int(obj(result).option,-1,EVENT_BY_ID.get(id)!.options.length-1,-1),
  }]));
  g.delayed=arr(old.delayed).map(d=>({at:n(obj(d).at),effects:legacyEffect(obj(obj(d).effects))})).filter(d=>d.at>g.day&&Object.keys(d.effects).length>0);
  g.signals=legacySignals(old.signals);
  g.worlds=arr(old.worlds) as World[];
  g.colonyWorlds=obj(old.colonyWorlds) as Record<string,World>;
  for(const world of g.worlds) g.colonyWorlds[world.id]??=world;
  g.surveys=obj(old.surveys) as Record<string,number>;
  if(object(old.surveying)&&g.worlds.some(w=>w.id===obj(old.surveying).id)) g.surveying=old.surveying as unknown as Game['surveying'];
  g.colonies=legacySettlements(old.colonies);
  g.earthIndex=int(old.earthIndex,0,EARTH_TIMELINE.length);
  g.probes=int(old.probes,0,100,initial.probes);
  g.landers=int(old.landers,0,100,initial.landers);
  g.landingWear=clamp(n(old.landingWear),0,100);
  g.kit=int(old.kit,0,100,initial.kit);
  g.history=arr(old.history).map(value=>{
    const sample=obj(value);
    return {day:int(sample.day,0,g.day),population:int(sample.population,0,1e7),society:{...g.society,idea:clamp(n(sample.morale,g.society.idea),0,100)}};
  });
  g.outcome=old.outcome==='victory'||old.outcome==='defeat'?old.outcome:'active';
  g.outcomeReason=s(old.outcomeReason);
  g.achievements=arr(old.achievements).filter((id):id is string=>typeof id==='string');
  g.repairs=int(old.repairs,0,1e8);
  return g;
}
