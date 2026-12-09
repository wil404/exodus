import { CARGO, DIFFICULTIES, MODIFIERS, SCENARIOS, SHIPS, SPONSORS, STARS, clamp } from './catalog';
import type { CargoId, Modifier, Scenario, Ship, Stores } from './catalog';
import { profileValid } from './captains';
import type { CaptainProfile } from './captains';

export type Setup = {
  name:string;ship:string;target:string;sponsor:number;scenario:Scenario;modifiers:Modifier[];difficulty:number;
  captainStory?:string; captainPast?:string; captainVow?:string;
  cargo:Partial<Record<CargoId,number>>;captain:CaptainProfile;seed:string;risk:number;
};
export const defaultSetup: Setup = {
  name:'Horizon',ship:'pioneer',target:'proxima',sponsor:0,scenario:'colony',modifiers:[],difficulty:1,cargo:{},captainStory:'mira',
  captain:{first:'Mira',last:'Volkov',gender:'unspecified',age:36,specialty:1,skills:['maintenance'],traits:['pragmatic']},
  seed:'2180-horizon',risk:1,
};

export function cargoEffects(ship:Ship) {
  return {
    charge:Math.round(ship.energy*.06),food:Math.round(ship.food*.16),reinforcement:Math.round(ship.hull*.10),
    probes:2,landers:1,habitatKit:1,archive:6,
  };
}
export function cargoTotals(s:Setup) {
  return CARGO.reduce((result,item)=>{
    const amount=s.cargo[item.id]??0;
    return {credits:result.credits+amount*item.cost,slots:result.slots+amount*item.slots};
  },{credits:0,slots:0});
}
export function manifest(s:Setup,ship:Ship) {
  const sponsor=SPONSORS[s.sponsor];
  const scenario=SCENARIOS[s.scenario];
  const cargo=cargoEffects(ship);
  const added=(key:CargoId)=>cargo[key]*(s.cargo[key]??0);
  const unlimited=s.modifiers.includes('unlimitedSupplies');
  const limits:Stores={energy:ship.energy+added('charge'),food:ship.food+added('food')};
  const hullMax=ship.hull+added('reinforcement');
  return {
    population:ship.capacity,crew:ship.crew,cryo:ship.cryo,passengers:ship.capacity-ship.crew-ship.cryo,hullMax,hull:Math.round(hullMax*scenario.hull),
    limits,stores:{
      energy:unlimited?limits.energy:Math.min(limits.energy,Math.round(ship.energy*scenario.energy)+added('charge')),
      food:unlimited?limits.food:Math.min(limits.food,Math.round(ship.food*scenario.food)+added('food')),
    },
    probes:ship.probes+added('probes'),landers:ship.landers+added('landers'),kit:ship.kit+added('habitatKit'),
    knowledge:clamp(scenario.knowledge+sponsor.knowledge+added('archive'),0,100),idea:clamp(scenario.idea+sponsor.idea,0,100),
    gene:scenario.gene,trust:clamp(scenario.trust+sponsor.trust+DIFFICULTIES[s.difficulty].trust,0,100),
    credits:ship.budget-ship.cost+sponsor.budget-cargoTotals(s).credits,slots:ship.cargo-cargoTotals(s).slots,
  };
}
export function setupValid(s:Setup) {
  const ship=SHIPS.find(x=>x.id===s.ship);
  if(!ship||!STARS.some(x=>x.id===s.target&&x.id!=='sol')||!Number.isInteger(s.sponsor)||!SPONSORS[s.sponsor]||
    !Number.isInteger(s.difficulty)||!DIFFICULTIES[s.difficulty]||!Object.hasOwn(SCENARIOS,s.scenario)||
    !Array.isArray(s.modifiers)||new Set(s.modifiers).size!==s.modifiers.length||!s.modifiers.every(id=>MODIFIERS.some(m=>m.id===id))||
    !s.cargo||Object.entries(s.cargo).some(([id,count])=>!CARGO.some(x=>x.id===id&&Number.isSafeInteger(count)&&count>=0&&count<=x.max))) return false;
  const cargo=manifest(s,ship);
  return (s.captainStory===undefined||['mira','ren','amara','ilya','custom'].includes(s.captainStory))&&
    (s.captainPast===undefined||['rescue','strike','order'].includes(s.captainPast))&&
    (s.captainVow===undefined||['crew','mission'].includes(s.captainVow))&&cargo.credits>=0&&cargo.slots>=0&&
    typeof s.name==='string'&&s.name.trim().length>0&&s.name.length<=40&&typeof s.seed==='string'&&s.seed.trim().length>0&&s.seed.length<=80&&
    profileValid(s.captain)&&Number.isInteger(s.captain.age)&&s.captain.age<=80&&s.risk>=.5&&s.risk<=2;
}
