import { newCampaign } from './engine/campaign';
import { profileValid } from './engine/captains';
import { C, GOVERNMENTS, STARS, SUPPLIES } from './engine/catalog';
import { BUILDING_BY_ID, EARTH_TIMELINE, EVENT_BY_ID, FACTION_BY_ID, LAW_BY_ID } from './engine/content';
import { EFFECT_KEYS } from './engine/effects';
import { defaultSetup, setupValid } from './engine/preparation';
import { migrateSave, object } from './engine/saveMigration';
import { createGame } from './engine/state';
import type { Game } from './engine/state';
import { settlementLimits } from './engine/settlements';

export type Save = {id:string;name:string;updated:number;game:Game};
const DATABASE='exodus-expeditions';
const finite=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value);
const range=(value:unknown,min:number,max:number)=>finite(value)&&value>=min&&value<=max;
const localized=(value:unknown)=>Array.isArray(value)&&value.length===2&&value.every(x=>typeof x==='string');
const whole=(value:unknown,min:number,max:number)=>range(value,min,max)&&Number.isSafeInteger(value);
const vector=(v:unknown)=>Array.isArray(v)&&v.length===3&&v.every(finite);
const stock=(value:unknown)=>object(value)&&SUPPLIES.every(k=>range(value[k],0,1e15));
const method=(value:unknown)=>['earth','crew','council','command','dynasty'].includes(String(value));
const reason=(value:unknown)=>['term','confidence','vacancy'].includes(String(value));
const world=(value:unknown)=>object(value)&&typeof value.id==='string'&&typeof value.name==='string'&&typeof value.known==='boolean'&&whole(value.type,0,8)&&
  ['mass','radius','gravity','temperature','pressure','water','radiation','orbit','period','dayHours','eccentricity'].every(key=>range(value[key],0,1e9))&&
  Array.isArray(value.regions)&&value.regions.length===12&&value.regions.every((r,i)=>object(r)&&r.id===i&&whole(r.type,0,7)&&['water','ore','hazard'].every(k=>range(r[k],0,1)));
const safeTree=(value:unknown,depth=0):boolean => {
  if(depth>20) return false;
  if(value===null||typeof value==='boolean'||typeof value==='string') return true;
  if(typeof value==='number') return Number.isFinite(value);
  if(Array.isArray(value)) return value.length<100000&&value.every(v=>safeTree(v,depth+1));
  return object(value)&&Object.entries(value).every(([key,v])=>!['__proto__','constructor','prototype'].includes(key)&&safeTree(v,depth+1));
};
function sameShape(sample:unknown,value:unknown):boolean {
  if(sample===null) return true;
  if(Array.isArray(sample)) return Array.isArray(value)&&(!sample.length||value.every((item,i)=>sameShape(sample[Math.min(i,sample.length-1)],item)));
  if(object(sample)) return object(value)&&Object.keys(sample).every(key=>sameShape(sample[key],value[key]));
  return typeof value===typeof sample;
}
const initial=createGame(defaultSetup);
const template={...initial,journal:[] as unknown[]};
const invalid=()=>new Error('save-invalid');

export function validateGame(raw:unknown):Game {
  if(!safeTree(raw)) throw invalid();
  const migrated=migrateSave(raw);
  const input=object(migrated)&&migrated.version===2&&!Object.hasOwn(migrated,'campaign')?{...migrated,campaign:newCampaign()}:migrated;
  if(!object(input)||input.version!==2||!sameShape(template,input)) throw invalid();
  const g=input as unknown as Game;
  try {
    if(g.mandate?.method==='earth'&&g.mandate.due===null) g.mandate.due=g.day+30;
    if(g.flight.mode==='emergency') g.flight.mode='automatic';
    if(!['none','accord','charter'].includes(g.campaign.expansion)||!g.campaign.recognized.every(x=>typeof x==='string')||
      g.campaign.heir!==null&&(!object(g.campaign.heir)||!whole(g.campaign.heir.parent,0,1e9)||typeof g.campaign.heir.first!=='string')) throw invalid();
    if(!setupValid(g.setup)||!profileValid(g.captain)||!whole(g.captain.id,0,1e9)||!whole(g.captain.appointed,0,g.day)||
      !whole(g.day,0,1e8)||!whole(g.rng,0,0xffffffff)||!whole(g.government,0,GOVERNMENTS.length-1)||
      !vector(g.flight.position)||!vector(g.flight.heading)||!range(g.flight.speed,0,C-1)||!range(g.flight.desired,0,C-1)||
      !['automatic','coast','emergency'].includes(g.flight.mode)||!['departure','accelerating','cruise','coast','correction','braking','approach','orbit'].includes(g.flight.phase)||
      !STARS.some(s=>s.id===g.flight.target&&s.id!=='sol')||!stock(g.stores)||!stock(g.limits)||SUPPLIES.some(k=>!finite(g.flow[k])||g.limits[k]<=0||g.stores[k]>g.limits[k])||
      !range(g.hull,0,g.hullMax)||!range(g.hullMax,1,1e5)||!['normal','reduced'].includes(g.rations)||
      g.cohorts.length!==5||g.cohorts.some(n=>!range(n,0,1e8))||!whole(g.cryo,0,g.cryoCapacity)||!whole(g.cryoCapacity,0,1e5)||
      Object.values(g.society).some(value=>!range(value,0,100))||!g.captains.length||
      !g.captains.every(c=>whole(c.id,0,1e9)&&whole(c.day,0,g.day)&&(c.method==='launch'||c.method==='legacy'||method(c.method))&&(c.reason==='launch'||c.reason==='legacy'||reason(c.reason)))||
      !g.laws.every(id=>LAW_BY_ID.has(id))||(g.mandate!==null&&(!object(g.mandate)||!method(g.mandate.method)||!reason(g.mandate.reason)||
        !whole(g.mandate.id,0,1e9)||!whole(g.mandate.day,0,g.day)||!(g.mandate.due===null||whole(g.mandate.due,g.day,1e9))||!finite(g.mandate.support)||typeof g.mandate.compulsory!=='boolean'))||
      (g.vote!==null&&(!object(g.vote)||!whole(g.vote.day,g.day,1e9)||!['law','repeal','government'].includes(g.vote.kind)||
        (g.vote.kind==='government'?!whole(Number(g.vote.id),0,GOVERNMENTS.length-1):!LAW_BY_ID.has(g.vote.id))||
        (g.vote.faction!==undefined&&!FACTION_BY_ID.has(g.vote.faction))))||
      !g.factions.every(f=>object(f)&&FACTION_BY_ID.has(f.id)&&range(f.support,0,100)&&range(f.influence,0,100)&&range(f.favor,-65,65)&&
        whole(f.formed,0,g.day)&&whole(f.nextProposal,0,1e9))||new Set(g.factions.map(f=>f.id)).size!==g.factions.length||
      (g.demand!==null&&(!object(g.demand)||!g.factions.some(f=>f.id===g.demand?.faction)||!LAW_BY_ID.has(g.demand.law)||!whole(g.demand.expires,g.day,1e9)))||
      ![g.event,g.suspendedEvent].every(id=>id===null||EVENT_BY_ID.has(id))||!['active','victory','defeat'].includes(g.outcome)||
      !g.worlds.every(world)||!Object.values(g.colonyWorlds).every(world)||!g.routeLegs.length||!g.routeLegs.every(vector)||
      !Object.values(g.surveys).every(n=>whole(n,0,3))||
      (g.surveying!==null&&(!object(g.surveying)||!g.worlds.some(w=>w.id===g.surveying?.id)||!whole(g.surveying.until,g.day,1e9)))||
      !Object.entries(g.eventDecisions).every(([id,d])=>object(d)&&EVENT_BY_ID.has(id)&&whole(d.option,-1,EVENT_BY_ID.get(id)!.options.length-1)&&whole(d.day,0,g.day))||
      !g.colonies.every(c=>object(c)&&typeof c.id==='string'&&g.colonyWorlds[c.world]&&whole(c.population,0,1e7)&&whole(c.region,0,11)&&stock(c.stores)&&
        object(c.buildings)&&Object.entries(c.buildings).every(([id,n])=>BUILDING_BY_ID.has(id)&&whole(n,0,1e5))&&
        range(c.stability,0,100)&&range(c.habitat,0,1e9)&&whole(c.sustained,0,1e9)&&object(c.flow)&&SUPPLIES.every(k=>finite(c.flow[k])&&c.stores[k]<=settlementLimits(c)[k])&&
        Array.isArray(c.queue)&&c.queue.every(job=>object(job)&&BUILDING_BY_ID.has(job.id)&&range(job.remaining,.000001,1e9)))||
      !g.journal.every(e=>object(e)&&whole(e.id,1,1e9)&&whole(e.day,0,g.day)&&typeof e.channel==='string'&&localized(e.text)&&
        (e.body===undefined||localized(e.body))&&(e.actor===undefined||typeof e.actor==='string')&&whole(e.role,-1,11)&&typeof e.critical==='boolean')||
      !g.delayed.every(d=>object(d)&&whole(d.at,g.day,1e9)&&object(d.effects)&&Object.entries(d.effects).every(([key,value])=>EFFECT_KEYS.some(k=>k===key)&&finite(value)))||
      !whole(g.earthIndex,0,EARTH_TIMELINE.length)||!g.signals.every(s=>object(s)&&whole(s.id,1,1e9)&&finite(s.sent)&&range(s.distance,0,1e30)&&
        (s.arrival===null||finite(s.arrival))&&typeof s.text==='string'&&['out','in'].includes(s.direction)&&['report','archive','autonomy','bulletin','mandate'].includes(s.kind))
    ) throw invalid();
  } catch { throw invalid(); }
  return g;
}

function open():Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DATABASE,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('slots',{keyPath:'id'});
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(new Error('database-blocked'));
  });
}
async function request<T>(mode:IDBTransactionMode,operate:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T> {
  const db=await open();
  try {
    return await new Promise<T>((resolve,reject)=>{
      const tx=db.transaction('slots',mode);
      const req=operate(tx.objectStore('slots'));
      tx.oncomplete=()=>resolve(req.result);
      tx.onerror=()=>reject(tx.error??req.error);
      tx.onabort=()=>reject(tx.error??new Error('database-aborted'));
    });
  } finally { db.close(); }
}
export async function listSaves():Promise<Save[]> {
  const rows=await request('readonly',store=>store.getAll() as IDBRequest<Save[]>);
  return rows.flatMap(save=>{
    try { return [{...save,game:validateGame(save.game)}]; }
    catch { return []; }
  }).sort((a,b)=>b.updated-a.updated);
}
export function saveGame(game:Game,slot='auto',name=game.setup.name) {
  const ironman=game.setup.difficulty===4;
  const id=ironman?'ironman-'+game.setup.seed:slot;
  return request('readwrite',store=>store.put({id,name,updated:Date.now(),game:structuredClone(game)} satisfies Save));
}
export function removeSave(id:string) { return request('readwrite',store=>store.delete(id)); }
export async function renameSave(id:string,name:string) {
  const db=await open();
  try {
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction('slots','readwrite');
      const store=tx.objectStore('slots');
      const read=store.get(id);
      read.onsuccess=()=>{ if(read.result && name.trim()) store.put({...read.result,name:name.trim().slice(0,80)}); };
      tx.oncomplete=()=>resolve();
      tx.onerror=()=>reject(tx.error);
      tx.onabort=()=>reject(tx.error);
    });
  } finally { db.close(); }
}
export function importSave(text:string) {
  const game=validateGame(JSON.parse(text));
  if(game.setup.difficulty===4) throw new Error('ironman');
  return saveGame(game,'import-'+crypto.randomUUID());
}
export function download(name:string,data:string,type='application/json') {
  const url=URL.createObjectURL(new Blob([data],{type}));
  const link=document.createElement('a');
  link.href=url;
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
