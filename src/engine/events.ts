import { decision, nextChapter } from './campaign';
import { message } from '../messages';
import { captainBonuses } from './captains';
import { C, LY, clamp } from './catalog';
import { EVENT_BY_ID } from './content';
import type { EventDefinition, EventOption } from './content';
import type { Effect } from './effects';
import { beginMandate, empowerInterimCouncil, influentialFaction } from './politics';
import { loseAwake, wake } from './society';
import { canPay, changeStore, conscious, flag, isAtTarget, record, shipOf, unlock } from './state';
import type { Game } from './state';

export function aboardEffect(g:Game,effect:Effect):Effect {
  const scale=Math.sqrt(shipOf(g).capacity/1000);
  const fuelScale=Math.sqrt(shipOf(g).energy/16500);
  const casualtyModifier=captainBonuses(g.captain,g.captainActive).casualties??0;
  return {
    ...effect,
    ...(effect.energy?{energy:Math.round(effect.energy*fuelScale*10)/10}:{}),
    ...(effect.food?{food:Math.round(effect.food*scale*10)/10}:{}),
    ...(effect.hull?{hull:Math.round(effect.hull*g.hullMax/180*10)/10}:{}),
    ...(effect.casualties?{casualties:effect.casualties*clamp(1+casualtyModifier,.35,1.5)}:{}),
  };
}
export function optionUnlocked(g:Game,option:EventOption) {
  if(option.needsSleepers&&g.cryo<1) return false;
  const hasGate=option.specialty!==undefined||option.trait!==undefined||option.skill!==undefined;
  return !hasGate||g.captainActive&&(option.specialty===undefined||option.specialty===g.captain.specialty)&&
    (!option.trait||g.captain.traits.includes(option.trait))&&(!option.skill||g.captain.skills.includes(option.skill));
}
export function optionAvailable(g:Game,option:EventOption) {
  const effects=aboardEffect(g,option.effects);
  return optionUnlocked(g,option)&&canPay(g,{energy:Math.max(0,-(effects.energy??0)),food:Math.max(0,-(effects.food??0))});
}

export function applyEffect(g:Game,effect:Effect) {
  const e=aboardEffect(g,effect);
  if((e.food??0)<0) changeStore(g,'food',e.food!);
  if((e.energy??0)<0) changeStore(g,'energy',e.energy!);
  if(e.hull && g.hull>0) g.hull=clamp(g.hull+Math.min(0,e.hull),0,g.hullMax);
  for(const key of ['idea','knowledge','trust','gene'] as const) {
    if(e[key]) g.society[key]=clamp(g.society[key]+e[key]!,0,100);
  }
  if(e.casualties) loseAwake(g,e.casualties);
  if(e.wake&&g.cryo>0) wake(g,Math.min(g.cryo,Math.max(1,Math.round(g.cryo*e.wake))));
  if(e.speed) g.flight.desired=clamp(g.flight.desired+e.speed*C,.02*C,shipOf(g).cruise*C);
  if(e.colony) {
    const site=g.colonies.find(c=>c.population>0&&g.worlds.some(w=>w.id===c.world))??g.colonies.find(c=>c.population>0);
    if(site) site.stability=clamp(site.stability+e.colony,0,100);
  }
  if(e.influence) {
    const faction=influentialFaction(g);
    if(faction) {
      faction.influence=clamp(faction.influence+e.influence,0,100);
      faction.favor=clamp(faction.favor+e.influence*.7,-65,65);
    }
  }
  if(e.review===2) empowerInterimCouncil(g);
  else if(e.review===1) beginMandate(g,'confidence',g.society.trust<26);
}

export function resolveEvent(g:Game,index:number) {
  const event=g.event?EVENT_BY_ID.get(g.event):undefined;
  if(!event||!Number.isInteger(index)) return 'unavailable';
  if(index===-1&&!event.options.some(o=>optionAvailable(g,o))) {
    g.society.trust=Math.max(0,g.society.trust-4);
    record(g,event.channel,message('deferredDecision'),0,false,event.title);
  } else {
    const option=event.options[index];
    if(!option||!optionUnlocked(g,option)) return 'unavailable';
    if(!optionAvailable(g,option)) return 'resources';
    if(option.delay) g.delayed.push({at:g.day+option.delay[0],effects:{...option.delay[1]}});
    applyEffect(g,option.effects);
    record(g,event.channel,option.label,0,false,event.title);
    if(event.channel==='medical') unlock(g,'careDecision');
    if(event.scenario||['colony-order','ark-call','prison-log'].includes(event.id)) unlock(g,'scenarioDecision');
    storyChoice(g,event.id,index);
  }
  g.eventDecisions[event.id]={day:g.day,option:index};
  g.event=g.suspendedEvent;
  g.suspendedEvent=null;
}
function showEvent(g:Game,event:EventDefinition) {
  g.event=event.id;
  if(!g.seen.includes(event.id)) g.seen.push(event.id);
  record(g,event.channel,event.title,event.role,true,event.body);
  flag(g,event.channel==='politics'?'politics':'accident');
}
export function eligibleEvent(g:Game,event:EventDefinition) {
  if(event.scenario && event.scenario!==g.setup.scenario) return false;
  if(event.trigger && !g.colonies.some(c=>c.population>0&&c.buildings[event.trigger!] > 0)) return false;
  if(event.after) {
    const [parent,choice,delay]=event.after;
    const previous=g.eventDecisions[parent];
    if(!previous||previous.option!==choice||g.day<previous.day+delay) return false;
  }
  if(event.condition==='sleepers' && !g.cryo) return false;
  if(event.condition==='food' && g.stores.food>g.limits.food*.32) return false;
  if(event.condition==='gene' && g.society.gene<27) return false;
  if(event.condition==='crowded' && (conscious(g)<40||conscious(g)/shipOf(g).capacity<.60&&g.society.trust>51)) return false;
  if(event.channel==='colony' && !g.colonies.some(c=>c.population>0)) return false;
  if(event.id==='dust' && g.flight.speed<=.025*C) return false;
  if(event.channel==='space' && (isAtTarget(g)||g.flight.travelled<.02*LY)) return false;
  if(event.channel==='earth' && !event.scenario&&!g.signals.some(s=>s.direction==='in'&&s.arrival!==null)) return false;
  return g.day>=event.year*365;
}

function crisis(g:Game) {
  if(g.society.trust>42||g.lowTrustDays<65||g.day<g.crisisAfter||g.mandate&&!(g.mandate.method==='earth'&&g.society.trust<=23&&g.lowTrustDays>180)||conscious(g)<12) return false;
  if(g.event&&EVENT_BY_ID.get(g.event)?.crisis) return false;
  const pressure=influentialFaction(g)?.influence??0;
  const event=g.society.trust<=23||g.lowTrustDays>=520?'mutiny':
    g.society.trust<=33||g.lowTrustDays>=210&&pressure>37?'shadow-committee':'crew-petition';
  g.suspendedEvent=g.event;
  g.crisisAfter=g.day+620;
  showEvent(g,EVENT_BY_ID.get(event)!);
  return true;
}
export function checkEvents(g:Game) {
  if(crisis(g)||g.event||g.hull<=0||conscious(g)<5) return;
  const id=nextChapter(g);
  if(id) showEvent(g,EVENT_BY_ID.get(id)!);
}

function storyChoice(g:Game,id:string,index:number) {
  if(id==='ark-call'&&index===0) g.cohorts[2]+=Math.max(14,Math.round(shipOf(g).capacity*.025));
  if(id==='prison-vow'&&index===1||id==='reserve-crisis'&&index===0) g.rations='reduced';
  if(id==='dynasty-oath'&&index===0&&g.government===7&&g.captainActive) g.campaign.heir={parent:g.captain.id,first:'Leon'};
  if(id==='new-home') {
    if(index===0) g.campaign.closed=true;
    else {
      g.campaign.expansion=index===1?'accord':'charter';
      g.campaign.staged=false;
      g.outcome='active';
    }
  }
  if(id==='outward-terms'||id==='outward-guarantee') {
    g.campaign.staged=true;
    if(g.probes===0) g.probes=1;
    if(g.kit===0) g.kit=1;
    g.campaign.expansion=(id==='outward-terms')===(index===0)?'accord':'charter';
  }
  if(id==='ren-rendezvous'&&index===0) g.flight.desired*=.89;
  if(id==='amara-names'&&index===0) g.rations='reduced';
  if(id==='ilya-file'&&index===0) g.society.trust=clamp(g.society.trust+6,0,100);
  if(id==='personal-custom'&&g.setup.captainVow==='crew'&&index===0) g.society.trust=clamp(g.society.trust+4,0,100);
}

export function portDecision(g:Game) {
  delete g.eventDecisions['outward-terms'];
  delete g.eventDecisions['outward-guarantee'];
  g.suspendedEvent=g.event;
  showEvent(g,EVENT_BY_ID.get('new-home')!);
}

export const hasArkMap=(g:Game)=>decision(g,'ark-call')===1||decision(g,'ark-witness')===1;
