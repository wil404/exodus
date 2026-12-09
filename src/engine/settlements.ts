import { decision, landingLaw } from './campaign';
import { message } from '../messages';
import { clamp } from './catalog';
import type { Stores, Supply } from './catalog';
import { BUILDING_BY_ID, BUILDINGS } from './content';
import { lawBonus } from './society';
import { awake, canPay, changeStore, conscious, isAtTarget, pay, record, shipOf, unlimitedSupplies, unlock } from './state';
import type { Game, Settlement } from './state';

function installed(c:Settlement,effect:typeof BUILDINGS[number]['effect']) {
  return BUILDINGS.reduce((n,b)=>n+(b.effect===effect?(c.buildings[b.id]??0)*b.gain:0),0);
}
export function settlementLimits(c:Settlement):Stores {
  const reserve=installed(c,'reserve');
  const pad=c.buildings.pad??0;
  return {energy:240+reserve+pad*1200,food:260+reserve+pad*550};
}
export function landingQuote(g:Game,worldId:string) {
  const world=g.worlds.find(w=>w.id===worldId);
  return {energy:Math.ceil(shipOf(g).energy*.004+103+(world?.gravity??1)*8),food:64,
    settlers:Math.min((decision(g,'colony-audit')===0||decision(g,'colony-delegates')===0)&&!g.colonies.length?85:112,Math.floor(awake(g)*.58))};
}
export function canLand(g:Game,worldId:string,index:number) {
  const world=g.worlds.find(w=>w.id===worldId);
  const region=world?.regions[index];
  const law=landingLaw(g);
  return (!law||g.laws.includes(law))&&!(g.arrivals>=2&&g.campaign.expansion!=='none'&&decision(g,'outward-arrival')===undefined)&&isAtTarget(g)&&g.hull>g.hullMax*.20&&!!world&&!!region&&world.type!==4&&region.type!==4&&
    (g.surveys[worldId]??0)>=3&&g.landers>0&&g.kit>0&&g.landingWear<89&&awake(g)>=90&&
    !g.colonies.some(c=>c.world===worldId&&c.region===index);
}
export function land(g:Game,worldId:string,index:number) {
  if(!canLand(g,worldId,index)) return 'unavailable';
  const world=g.worlds.find(w=>w.id===worldId)!;
  const {settlers,energy,food}=landingQuote(g,worldId);
  if(!pay(g,{energy,food})) return 'resources';
  const remaining=1-settlers/conscious(g);
  g.cohorts=g.cohorts.map(n=>n*remaining);
  if(!g.colonies.length&&decision(g,'ark-berths')===1) g.cohorts[2]=Math.max(0,g.cohorts[2]-14);
  g.kit--;
  g.landingWear+=11;
  g.colonies.push({
    id:worldId+'-'+index,world:worldId,region:index,population:settlers,stores:unlimitedSupplies(g)?{energy:240,food:260}:{energy:95,food},buildings:{hab:1,solar:1},
    queue:[],stability:77-world.regions[index].hazard*13,habitat:150,sustained:0,flow:{energy:0,food:0},
  });
  g.colonyWorlds[worldId]=world;
  unlock(g,'colony');
  record(g,'colony',message('settled',world.name),9,true);
}

export function commission(g:Game,c:Settlement,id:string) {
  const building=BUILDING_BY_ID.get(id);
  if(!building||c.population<=0||c.queue.length>=12) return 'unavailable';
  if(!unlimitedSupplies(g)) {
    if(c.stores.energy<building.energy) return 'resources';
    c.stores.energy-=building.energy;
  }
  c.queue.push({id,remaining:building.days});
}
export function transferQuote(g:Game,c:Settlement,key:Supply,amount:number) {
  const maximum=70*g.landers+installed(c,'logistics');
  const delivery=Math.ceil(2+shipOf(g).energy*.0004+amount*.04);
  const capacity=settlementLimits(c);
  const cost=key==='energy'?{energy:amount+delivery}:{food:amount,energy:delivery};
  return {maximum,delivery,cost,available:isAtTarget(g)&&g.worlds.some(w=>w.id===c.world)&&g.hull>0&&g.landers>0&&g.landingWear<100&&
    c.population>0&&Number.isSafeInteger(amount)&&amount>0&&amount<=maximum&&c.stores[key]+amount<=capacity[key]&&canPay(g,cost)};
}
export function transfer(g:Game,c:Settlement,key:Supply,amount:number) {
  if(key!=='energy'&&key!=='food') return 'unavailable';
  const quote=transferQuote(g,c,key,amount);
  if(!quote.available||!pay(g,quote.cost)) return 'resources';
  c.stores[key]+=amount;
  g.landingWear=Math.min(100,g.landingWear+1.5+amount*.011);
}

export function settlementDay(g:Game,c:Settlement) {
  const world=g.colonyWorlds[c.world];
  if(!world||!c.population) return;
  const region=world.regions[c.region];
  const limits=settlementLimits(c);
  const climate=clamp(1.13-world.radiation*.30-Math.abs(260-world.temperature)*.0024,.49,1.12);
  const gen=installed(c,'power')+installed(c,'solar')*climate;
  const powerExport=(c.buildings.pad??0)*Math.max(0,gen-2)*1.6;
  const equipment=BUILDINGS.reduce((n,b)=>n+(c.buildings[b.id]??0)*b.load,0);
  const electrical=.42+c.population*.0035+equipment;
  const available=(unlimitedSupplies(g)?limits.energy:c.stores.energy)+gen+powerExport;
  const service=clamp(available/electrical);
  const workers=clamp(c.population/35);
  const food=installed(c,'food')*service*workers*clamp(.65+region.water*.49-region.hazard*.16,.35,1.2);
  const neededFood=c.population*.009;
  const coverage=unlimitedSupplies(g)?1:clamp((c.stores.food+food)/neededFood);
  c.flow={energy:gen+powerExport-electrical,food:food-neededFood};
  c.stores.energy=unlimitedSupplies(g)?limits.energy:clamp(available-electrical,0,limits.energy);
  c.stores.food=unlimitedSupplies(g)?limits.food:clamp(c.stores.food+c.flow.food,0,limits.food);
  c.habitat=installed(c,'housing');
  const development=lawBonus(g,'settle');
  const desired=75+installed(c,'stability')+development*17-region.hazard*12;
  c.stability=clamp(c.stability+(desired-c.stability)*.012-(1-coverage)*.35-(1-service)*.30-
    Math.max(0,c.population-c.habitat)*.002,0,100);
  if(g.day%30===0) {
    const delta=coverage>.97&&service>.90&&c.stability>=59&&c.population<c.habitat?
      Math.min(c.habitat-c.population,Math.max(1,Math.floor(c.population*.018))):
      -Math.min(c.population,Math.round(c.population*(1-Math.min(coverage,service))*.12));
    c.population+=delta;
    if(delta>=0) g.births+=delta;
    else g.deaths-=delta;
  }
  const building=c.queue[0];
  if(building&&c.population>0) {
    building.remaining-=clamp(.48+c.population/200+development,.15,1.7)*clamp(service,.18,1);
    if(building.remaining<=0) {
      c.buildings[building.id]=(c.buildings[building.id]??0)+1;
      c.queue.shift();
      record(g,'colony',message('built',BUILDING_BY_ID.get(building.id)!.name),9);
    }
  }
  c.sustained=c.flow.energy>=0&&c.flow.food>=0&&c.population>=45&&c.habitat>=c.population&&c.stability>=60?c.sustained+1:0;
}

export function loadQuote(g:Game,c:Settlement,key:Supply) {
  const limits=settlementLimits(c);
  const accord=g.campaign.expansion!=='charter'||decision(g,'earth-news')===1||decision(g,'colony-seal')===1||decision(g,'colony-delegates')===1||decision(g,'prison-generation')===1;
  const keep=Math.max(key==='energy'?35:55,limits[key]*(accord?.24:.12));
  const debt=key==='food'&&decision(g,'ark-debt')===1&&!g.campaign.recognized.includes('meridian-repaid')?110:0;
  const capacity=g.limits[key]-g.stores[key];
  const port=Math.max(150,90*g.landers+installed(c,'logistics')*6);
  const transfer=Math.floor(Math.max(0,Math.min(capacity,port,c.stores[key]-keep-debt)));
  const available=isAtTarget(g)&&g.worlds.some(w=>w.id===c.world)&&g.hull>0&&c.population>0&&g.landers>0&&
    g.campaign.staged&&g.campaign.recognized.includes(c.id)&&c.flow[key]>0&&transfer>0;
  return {transfer,debt,available};
}

export function loadFromSurface(g:Game,c:Settlement,key:Supply) {
  if(key!=='energy'&&key!=='food') return 'unavailable';
  const quote=loadQuote(g,c,key);
  if(!quote.available) return 'unavailable';
  c.stores[key]-=quote.transfer+quote.debt;
  if(quote.debt) g.campaign.recognized.push('meridian-repaid');
  changeStore(g,key,quote.transfer);
  if(g.campaign.expansion==='charter') c.stability=Math.max(0,c.stability-2);
}
