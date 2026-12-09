import { decision, reformLaw } from './campaign';
import { message } from '../messages';
import { captainBonuses, captainName, successor } from './captains';
import { GOVERNMENTS, MANDATE_NAMES, clamp } from './catalog';
import { FACTIONS, FACTION_BY_ID, LAW_BY_ID } from './content';
import type { Law } from './content';
import { lawBonus } from './society';
import { conscious, flag, hullRatio, random, record, unlock } from './state';
import type { Game, Mandate, Vote } from './state';

const reviewCooldown=730;
const politicalYear=365.25;
const governmentOf=(g:Game)=>GOVERNMENTS[g.government];
const nextTerm=(g:Game)=>g.day+Math.round(governmentOf(g).term*politicalYear);

function pressures(g:Game) {
  const {idea,knowledge,gene,trust}=g.society;
  return {
    loyalists:10+idea*.22+(g.government===1?6:0),
    autonomists:8+(100-idea)*.30+(70-trust)*.19+(g.setup.scenario==='exodus'?5:0),
    civic:9+knowledge*.16+(74-trust)*.16,
    order:8+(100-trust)*.28+(1-hullRatio(g))*23,
    archivists:9+(100-knowledge)*.39+(g.setup.scenario==='archive'?5:0),
    solidarity:10+(1-g.stores.food/g.limits.food)*24+(g.rations==='reduced'?8:0),
    lineage:8+gene*.48+(65-idea)*.16,
    integrators:8+gene*.53+knowledge*.075,
  } as Record<string,number>;
}

export function influentialFaction(g:Game) {
  return g.factions.slice().sort((a,b)=>b.influence-a.influence)[0];
}

export function updateFactions(g:Game) {
  const trend=pressures(g);
  const total=Object.values(trend).reduce((n,value)=>n+Math.max(1,value),0);
  if(g.day>=g.nextFaction && conscious(g)>=30) {
    const candidates=FACTIONS.filter(f=>!g.factions.some(existing=>existing.id===f.id)&&trend[f.id]>=f.threshold);
    const candidate=candidates.sort((a,b)=>(trend[b.id]-b.threshold)-(trend[a.id]-a.threshold))[0];
    if(candidate) {
      const support=Math.max(1,trend[candidate.id])/total*87;
      g.factions.push({id:candidate.id,support,influence:support*2.15,favor:0,formed:g.day,nextProposal:g.day+285});
      g.nextFaction=g.day+390;
      record(g,'politics',message('factionAppeared',candidate.name),10,false,candidate.description);
      unlock(g,'firstFaction');
      if(g.factions.length>=3) unlock(g,'threeFactions');
    }
  }
  for(const faction of g.factions) {
    const base=Math.max(1,trend[faction.id])/total*87;
    faction.support=clamp(faction.support+(base+faction.favor*.055-faction.support)*.12,0,85);
  }
  const organized=g.factions.reduce((sum,f)=>sum+f.support,0);
  const share=organized>96?96/organized:1;
  for(const faction of g.factions) {
    faction.support*=share;
    faction.influence=clamp(faction.influence+(faction.support*2.15+faction.favor*.78-faction.influence)*.2,0,100);
  }
  if(g.demand||g.vote||g.mandate||g.event) return;
  const eligible=g.factions.slice().sort((a,b)=>b.influence-a.influence);
  for(const faction of eligible) {
    if(g.day<faction.nextProposal||faction.influence<22) continue;
    const demand=FACTION_BY_ID.get(faction.id)?.laws.find(id=>canProposeLaw(g,id));
    if(!demand) continue;
    faction.nextProposal=g.day+900;
    g.demand={faction:faction.id,law:demand,expires:g.day+155};
    record(g,'politics',message('factionDemand',LAW_BY_ID.get(demand)!.name),10,true,FACTION_BY_ID.get(faction.id)?.name);
    flag(g,'politics');
    break;
  }
}
export function stance(g:Game,id:string,action:'support'|'suppress') {
  const faction=g.factions.find(f=>f.id===id);
  if(!faction||g.day<g.factionActionAfter||!g.captainActive||!['support','suppress'].includes(action)) return 'unavailable';
  const backing=action==='support';
  faction.favor=clamp(faction.favor+(backing?24:-28),-65,65);
  faction.influence=clamp(faction.influence+(backing?17:-21),0,100);
  const effect=backing?1:-8;
  g.society.trust=clamp(g.society.trust+effect,0,100);
  g.factionActionAfter=g.day+300;
  record(g,'politics',message(backing?'factionSupport':'factionSuppress',FACTION_BY_ID.get(id)!.name),0);
}

export function canProposeLaw(g:Game,id:string) {
  const law=LAW_BY_ID.get(id);
  return !!law&&!g.laws.includes(id)&&g.day>=law.minYear*politicalYear&&(!law.surface||g.colonies.some(c=>c.population>0));
}
function enact(g:Game,law:Law,faction?:string) {
  if(g.laws.includes(law.id)) return;
  g.laws.push(law.id);
  g.society.trust=clamp(g.society.trust+law.trust,0,100);
  if(faction) {
    const group=g.factions.find(f=>f.id===faction);
    if(group) group.favor=clamp(group.favor+11,-65,65);
    unlock(g,'factionLaw');
  }
  if(law.id==='charter') unlock(g,'charter');
  record(g,'politics',law.name,10);
}
const lawDays=(g:Game)=>({crew:60,council:45,earth:60,command:30,dynasty:30})[governmentOf(g).method]+
  (g.government===6&&decision(g,'republic-oath')===0?30:0);
export function proposeLaw(g:Game,id:string,faction?:string) {
  if(g.vote||!canProposeLaw(g,id)) return 'unavailable';
  const sponsor=faction??(g.demand?.law===id?g.demand.faction:undefined);
  if(g.demand?.law===id) g.demand=null;
  g.vote={kind:'law',id,day:g.day+lawDays(g),...(sponsor?{faction:sponsor}:{})};
}
function removeLaw(g:Game,law:Law) {
  g.laws=g.laws.filter(id=>id!==law.id);
  record(g,'politics',message('repealed',law.name),10);
}
export function repealLaw(g:Game,id:string) {
  if(g.vote||!g.laws.includes(id)) return 'unavailable';
  g.vote={kind:'repeal',id,day:g.day+lawDays(g)};
}
export function answerDemand(g:Game,accept:boolean) {
  const demand=g.demand;
  if(!demand||typeof accept!=='boolean') return 'unavailable';
  if(accept) return proposeLaw(g,demand.law,demand.faction);
  dismissDemand(g,false);
}
function dismissDemand(g:Game,expired:boolean) {
  const demand=g.demand;
  if(!demand) return;
  const faction=g.factions.find(f=>f.id===demand.faction);
  if(faction) {
    faction.favor=clamp(faction.favor-(expired?7:13),-65,65);
    g.society.trust=clamp(g.society.trust-faction.influence*(expired?.055:.085),0,100);
  }
  record(g,'politics',message(expired?'demandExpired':'demandRejected',LAW_BY_ID.get(demand.law)!.name),10);
  g.demand=null;
}

export function canProposeGovernment(g:Game,id:number) {
  return Number.isInteger(id)&&id!==g.government&&!!GOVERNMENTS[id]&&!g.vote&&!g.mandate&&!reformLaw(g)&&!(g.setup.scenario==='archive'&&id===1)&&
    g.day>=365&&g.day>=g.reformDay+500&&conscious(g)>=20;
}
export function proposeGovernment(g:Game,id:number) {
  if(!canProposeGovernment(g,id)) return 'unavailable';
  g.vote={id:String(id),day:g.day+65,kind:'government'};
  g.reformDay=g.day;
}

function votePressure(g:Game,vote:Vote) {
  return g.factions.reduce((total,faction)=>{
    const doctrine=FACTION_BY_ID.get(faction.id)!;
    const weight=faction.influence*.075;
    if(vote.kind==='government') return total+faction.favor*faction.influence*.0015;
    const direction=vote.kind==='law'?1:-1;
    if(doctrine.laws.includes(vote.id)) return total+weight*direction;
    if(doctrine.opposes.includes(vote.id)) return total-weight*direction;
    return total+faction.favor*faction.influence*.0008;
  },0);
}
function finishVote(g:Game) {
  const vote=g.vote;
  if(!vote||g.day<vote.day) return;
  g.vote=null;
  const perks=captainBonuses(g.captain,g.captainActive);
  const {trust,idea,knowledge}=g.society;
  const support=trust*.69+idea*.12+knowledge*.075+lawBonus(g,'deliberation')*.5+(perks.vote??0)+votePressure(g,vote)+(random(g)-.5)*15;
  const threshold=vote.kind==='government'?61:governmentOf(g).assembly?55:48;
  if(support<threshold) record(g,'politics',message('voteRejected'),10,true);
  else if(vote.kind==='government') {
    g.government=Number(vote.id);
    g.termDay=Math.min(g.termDay,nextTerm(g));
    unlock(g,'reform');
    if(g.government===6) unlock(g,'constitution');
    record(g,'politics',message('voteGovernment'),10,true,GOVERNMENTS[g.government].name as [string,string]);
  } else {
    const law=LAW_BY_ID.get(vote.id)!;
    if(vote.kind==='repeal') removeLaw(g,law);
    else enact(g,law,vote.faction);
  }
  flag(g,'politics');
}

export function canRequestReview(g:Game) {
  return !g.mandate&&g.captainActive&&g.day>=g.reviewAfter&&g.society.trust<=42&&conscious(g)>=12;
}
function mandateSupport(g:Game,method:Mandate['method']) {
  const {trust,idea,knowledge}=g.society;
  const affinity=g.factions.reduce((total,f)=>total+f.influence*f.favor*.0025,0);
  switch(method) {
    case 'crew': return trust*.8+idea*.2+(decision(g,'assembly-oath')===0?0:affinity*.56);
    case 'council': {
      const publicSeats=g.government===3&&decision(g,'council-oath')===0||g.government===4&&decision(g,'corporate-oath')===1;
      return (publicSeats?trust*.75+knowledge*.13:trust*.58+knowledge*.30)+idea*.12+affinity*(g.government===4&&decision(g,'corporate-oath')===0?1.5:1);
    }
    case 'command': return trust*.47+idea*.37+knowledge*.16+(g.captain.specialty===0?7:0);
    case 'dynasty': return trust*.75+idea*.25;
    case 'earth': return (decision(g,'earth-oath')===0?trust*.70+idea*.19:trust*.47+idea*.42)+knowledge*.11+(g.laws.includes('earthAccord')?5:0)-(g.laws.includes('charter')?15:0);
  }
}
export function beginMandate(g:Game,reason:Mandate['reason'],compulsory=false) {
  if(conscious(g)<12) return false;
  if(g.mandate) {
    if(reason==='vacancy') g.mandate.reason='vacancy';
    return false;
  }
  const method=governmentOf(g).method;
  const id=++g.serial;
  const delay={command:16,crew:48,council:g.government===5&&decision(g,'collective-oath')===0?15:28,earth:decision(g,'earth-oath')===0?60:30,dynasty:15}[method];
  g.mandate={id,method,reason,day:g.day,due:g.day+delay,support:mandateSupport(g,method),compulsory};
  record(g,'politics',message('reviewOpened',MANDATE_NAMES[method]),10,true);
  flag(g,'politics');
  return true;
}
export function requestReview(g:Game) {
  if(!canRequestReview(g)||!beginMandate(g,'confidence')) return 'unavailable';
}
export function empowerInterimCouncil(g:Game) {
  g.government=5;
  g.reformDay=g.day;
  g.captainActive=false;
  g.mandate=null;
  record(g,'politics',message('interim'),10,true);
  beginMandate(g,'vacancy',true);
}

function finishMandate(g:Game,mandate:Mandate) {
  const support=mandate.method==='earth'?mandate.support:mandateSupport(g,mandate.method);
  const threshold=mandate.reason==='confidence'?56:49;
  const retain=g.captainActive&&mandate.reason!=='vacancy'&&!mandate.compulsory&&support+(random(g)-.5)*12>=threshold;
  if(retain) record(g,'politics',message('reviewRenewed',captainName(g.captain)),10,true);
  else {
    const id=Math.max(g.captain.id,...g.captains.map(entry=>entry.id))+1;
    const preferred=mandate.method==='command'?0:mandate.method==='earth'?4:undefined;
    const heir=mandate.method==='dynasty'&&g.campaign.heir?.parent===g.captain.id?g.campaign.heir:null;
    const inherited=heir?{first:heir.first,last:g.captain.last,gender:'male' as const}:{};
    g.captain={...successor(g.rng,id,preferred),...inherited,id,appointed:g.day};
    if(heir) g.campaign.heir=null;
    g.captainActive=true;
    const name=captainName(g.captain);
    g.captains.push({id,day:g.day,name,method:mandate.method,reason:mandate.reason});
    g.society.trust=clamp(Math.max(53,g.society.trust)+6,0,100);
    g.lowTrustDays=0;
    unlock(g,'succession');
    if(g.captains.length>=5) unlock(g,'captains');
    record(g,'politics',message('appointment',name),0,true,MANDATE_NAMES[mandate.method]);
  }
  g.reviewAfter=g.day+reviewCooldown;
  g.termDay=nextTerm(g);
  g.mandate=null;
  flag(g,'politics');
}
export function ageCaptain(g:Game,properAge:number) {
  if(!g.captainActive) return;
  g.captain.age+=properAge/politicalYear;
  if(g.captain.age<94&&(g.captain.age<74||random(g)>=(g.captain.age-73)*.0016)) return;
  g.captainActive=false;
  record(g,'politics',message('captainDeath',captainName(g.captain)),10,true);
  record(g,'politics',message('interim'),10);
  flag(g,'death');
  beginMandate(g,'vacancy');
}

export function politicsDay(g:Game) {
  if(g.society.trust<=42) g.lowTrustDays++;
  else g.lowTrustDays=0;
  if(g.demand&&g.day>=g.demand.expires) dismissDemand(g,true);
  finishVote(g);
  if(g.mandate) {
    if(g.mandate.due!==null&&g.day>=g.mandate.due) finishMandate(g,g.mandate);
  } else if(!g.captainActive) beginMandate(g,'vacancy');
  else if(g.day>=g.termDay) beginMandate(g,'term');
}
