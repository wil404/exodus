import { message } from '../messages';
import { captainBonuses } from './captains';
import { C, DAY, LY, MASS_PER_CHARGE, STARS, clamp, norm } from './catalog';
import type { Supply } from './catalog';
import { applyEffect, checkEvents, hasArkMap, portDecision, resolveEvent } from './events';
import { gamma, integrate } from './physics';
import type { DriveMode } from './physics';
import { ageCaptain, answerDemand, politicsDay, proposeGovernment, proposeLaw, repealLaw, requestReview, stance, updateFactions } from './politics';
import { canLand, commission, land, loadFromSurface, settlementDay, transfer } from './settlements';
import { demographics, wake, wakeCost } from './society';
import { changeStore, flag, generateWorlds, hullRatio, isAtTarget, pay, population, record, shipOf, starOf, unlock, unlimitedSupplies } from './state';
import type { Game, PauseKind } from './state';
import { forecastRoute, thrust, upkeepDay, vesselDay } from './vessel';

export { forecastRoute };
export const PAUSES:PauseKind[]=['survey','shortage','arrival'];
export const RATES=[0,30] as const;
export type Rate=typeof RATES[number];

function tick(g:Game) {
  g.day++;
  const previousStores={...g.stores};
  const phase=g.flight.phase;
  const proper=g.flight.proper;
  const powered=upkeepDay(g);
  const burn=integrate(g.flight,starOf(g).position,shipOf(g).dry,g.stores.energy*MASS_PER_CHARGE,powered?thrust(g):0);
  changeStore(g,'energy',-burn/MASS_PER_CHARGE);
  if(phase!=='orbit'&&isAtTarget(g)) {
    g.arrivals++;
    g.routeLegs.push([...g.flight.position]);
    g.worlds=generateWorlds(g.setup.seed,g.flight.target);
    g.surveys=g.arrivals===1&&(hasArkMap(g)||g.eventDecisions['ren-rendezvous']?.option===0)&&g.worlds[1]?{[g.worlds[1].id]:1}:{};
    unlock(g,'arrival');
    if(g.arrivals>=2) unlock(g,'standing');
    record(g,'navigation',message('arrive',starOf(g).name),6,true);
    flag(g,'arrival');
  }
  const short=vesselDay(g,(g.flight.proper-proper)/DAY,powered);
  if(g.surveying&&g.day>=g.surveying.until) {
    const {id}=g.surveying;
    g.surveys[id]=(g.surveys[id]??0)+1;
    g.surveying=null;
    const surveyed=Object.values(g.surveys).filter(level=>level===3).length;
    if(surveyed>=1) unlock(g,'deepSurvey');
    if(surveyed>=3) unlock(g,'catalog');
    record(g,'navigation',message('surveyComplete'),9);
    flag(g,'survey');
  }
  const scheduled=g.delayed;
  g.delayed=[];
  for(const item of scheduled) {
    if(item.at>g.day) g.delayed.push(item);
    else {
      applyEffect(g,item.effects);
      record(g,'command',message('delayDue'),1);
    }
  }
  for(const colony of g.colonies) settlementDay(g,colony);
  politicsDay(g);

  const warnings:string[]=[];
  if(short) warnings.push('shortage');
  if(g.stores.food<g.limits.food*.20) warnings.push('food');
  if(g.stores.energy<g.limits.energy*.12) warnings.push('energy');
  if(hullRatio(g)<.40) warnings.push('hull');
  if(g.society.trust<=42) warnings.push('politics');
  if(warnings.some(key=>['food','energy','shortage'].includes(key)&&!g.warnings.includes(key))) {
    record(g,'stores',message('shortage'),7,true);
    flag(g,'shortage');
  }
  g.warnings=warnings;
  if(g.day%30===0) {
    demographics(g,captainBonuses(g.captain,g.captainActive));
    ageCaptain(g,30/gamma(g.flight.speed));
    updateFactions(g);
    checkEvents(g);
    if(g.day%360===0) g.history.push({day:g.day,population:population(g),society:{...g.society}});
    secondaryMilestones(g);
  }
  g.flow={energy:g.stores.energy-previousStores.energy,food:g.stores.food-previousStores.food};
  if(norm(g.flight.position)>.0019*LY) unlock(g,'departure');
  if(g.flight.travelled>=10*LY) unlock(g,'distance');
  if(g.flight.speed>=C*.10) unlock(g,'speed');
  if(g.society.knowledge>=90) unlock(g,'archiveKeeper');
  const colony=g.colonies.find(c=>c.sustained>=730&&!g.campaign.recognized.includes(c.id));
  if(g.outcome==='active'&&colony) {
    g.campaign.recognized.push(colony.id);
    g.outcome='victory';
    g.outcomeReason=g.colonies.length>=2?'network':g.laws.includes('charter')?'independence':'stable';
    unlock(g,'victory');
    if(g.setup.difficulty===4) unlock(g,'ironman');
    if(g.outcomeReason==='independence') unlock(g,'freeColony');
    record(g,'colony',message('stable'),9,true);
    portDecision(g);
    flag(g,'arrival');
  }
  if(g.outcome==='active'&&(population(g)<1||g.hull<=0&&!g.colonies.some(c=>c.population>=12))) {
    g.outcome='defeat';
    g.outcomeReason=population(g)<1?'population':'hull';
    record(g,'system',message('failure'),-1,true);
  }
}

function secondaryMilestones(g:Game) {
  const built=(id:string)=>g.colonies.some(c=>c.buildings[id]>0);
  const checks:Record<string,boolean>={
    quarterLight:g.flight.travelled>=.25*LY, oneLight:g.flight.travelled>=LY, twentyLight:g.flight.travelled>=20*LY,
    relativity:g.flight.earth-g.flight.proper>=10*DAY, children:g.births>=10, centuryChildren:g.births>=100,
    twentyYears:g.day>=7305, century:g.day>=36525, generations:g.day>=27394,
    lawsFive:g.laws.length>=5, civil:g.laws.includes('assembly')&&g.laws.includes('audit'), goodTrust:g.society.trust>=90,
    surfacePower:built('fission'), firstSchool:built('school'), firstPad:built('pad'),
    secondColony:g.colonies.length>=2, surfaceCity:g.colonies.some(c=>c.population>=150), sustained:g.colonies.some(c=>c.sustained>=365),
  };
  Object.entries(checks).forEach(([id,achieved])=>{if(achieved) unlock(g,id);});
}

export function advance(g:Game,days:number,pauses:readonly PauseKind[]=PAUSES) {
  if(!Number.isSafeInteger(days)||days<0||days>100000) throw new RangeError('time-range');
  const next=structuredClone(g);
  next.pause=null;
  if(next.outcome==='victory'&&!next.event&&!next.campaign.closed&&next.campaign.expansion==='none') {
    const site=next.colonies.find(c=>c.sustained>=730);
    if(site&&!next.campaign.recognized.includes(site.id)) next.campaign.recognized.push(site.id);
    portDecision(next);
    return next;
  }
  for(let i=0;i<days&&next.outcome!=='defeat'&&!next.campaign.closed&&!next.event;i++) {
    next.pause=null;
    tick(next);
    if(next.pause&&pauses.includes(next.pause)) break;
  }
  return next;
}

export type Command =
  | {type:'drive';mode:DriveMode} | {type:'speed';fraction:number} | {type:'route';target:string}
  | {type:'confidence'} | {type:'rations';value:'normal'|'reduced'} | {type:'wake';count:number}
  | {type:'government';value:number} | {type:'law'|'repeal'|'survey';id:string}
  | {type:'stance';faction:string;action:'support'|'suppress'} | {type:'demand';accept:boolean}
  | {type:'resolve';index:number} | {type:'land';id:string;region:number}
  | {type:'build';colony:string;id:string} | {type:'transfer';colony:string;key:Supply;quantity:number} | {type:'loadSurface';colony:string;key:Supply};
export function execute(current:Game,c:Command):{game:Game;error?:string} {
  if(current.outcome==='defeat'||current.campaign.closed) return {game:current,error:'ended'};
  const g=structuredClone(current);
  const error=applyCommand(g,c);
  return error?{game:current,error}:{game:g};
}
function applyCommand(g:Game,c:Command):string|undefined {
  switch(c.type) {
    case 'drive':
      if(!['automatic','coast'].includes(c.mode)||!g.hull||isAtTarget(g)) return 'unavailable';
      g.flight.mode=c.mode;
      return;
    case 'speed':
      if(!(c.fraction>=.02&&c.fraction<=shipOf(g).cruise)||!g.hull||isAtTarget(g)) return 'unavailable';
      if(!unlimitedSupplies(g)&&forecastRoute(g,starOf(g),c.fraction*C).reserve<0) return 'unsafe';
      g.flight.desired=c.fraction*C;
      return;
    case 'route': {
      const star=STARS.find(s=>s.id===c.target);
      if(!g.hull||!star||star.id===g.flight.target||star.id==='sol'||g.campaign.recognized.length>0&&(!g.campaign.staged||!!g.event)) return 'unavailable';
      if(!unlimitedSupplies(g)&&forecastRoute(g,star).arrivalReserve<0) return 'unsafe';
      if(isAtTarget(g)) {
        g.flight.phase='departure';
        g.flight.mode='automatic';
        delete g.eventDecisions['outward-arrival'];
      }
      g.surveying=null;
      g.routeLegs.push([...g.flight.position]);
      g.flight.target=star.id;
      unlock(g,'course');
      if(g.colonies.some(c=>c.sustained>=730)) unlock(g,'relayExpedition');
      record(g,'navigation',message('course',star.name),6);
      return;
    }
    case 'rations':
      if(!['normal','reduced'].includes(c.value)||g.rations===c.value||!g.hull) return 'unavailable';
      g.rations=c.value;
      return;
    case 'wake': {
      if(!Number.isSafeInteger(c.count)||c.count<1||c.count>g.cryo||!g.hull) return 'unavailable';
      if(!pay(g,{energy:wakeCost(g,c.count)})) return 'resources';
      wake(g,c.count);
      record(g,'civil',message('woken'),8);
      return;
    }
    case 'government':return proposeGovernment(g,c.value);
    case 'confidence':return requestReview(g);
    case 'law':return proposeLaw(g,c.id);
    case 'repeal':return repealLaw(g,c.id);
    case 'stance':return stance(g,c.faction,c.action);
    case 'demand':return answerDemand(g,c.accept);
    case 'resolve':return resolveEvent(g,c.index);
    case 'survey': {
      const level=g.surveys[c.id]??0;
      if(!isAtTarget(g)||!g.hull||g.surveying||!g.worlds.some(w=>w.id===c.id)||level>=3||(!level&&!g.probes)) return 'unavailable';
      const energy=Math.ceil(shipOf(g).energy*.0012+level*3);
      if(!pay(g,{energy})) return 'resources';
      if(!level) g.probes--;
      const rate=clamp(1+(captainBonuses(g.captain,g.captainActive).survey??0)+(g.society.knowledge-65)*.003,.65,1.56);
      g.surveying={id:c.id,until:g.day+Math.ceil((21+level*15)/rate)};
      record(g,'navigation',message('surveyStart'),9);
      return;
    }
    case 'land':
      return canLand(g,c.id,c.region)?land(g,c.id,c.region):'unavailable';
    case 'build': {
      const colony=g.colonies.find(site=>site.id===c.colony);
      return colony?commission(g,colony,c.id):'unavailable';
    }
    case 'loadSurface': {
      const colony=g.colonies.find(site=>site.id===c.colony);
      return colony?loadFromSurface(g,colony,c.key):'unavailable';
    }
    case 'transfer': {
      const colony=g.colonies.find(site=>site.id===c.colony);
      return colony?transfer(g,colony,c.key,c.quantity):'unavailable';
    }
    default:return 'unavailable';
  }
}
