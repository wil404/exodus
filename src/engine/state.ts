import { message } from '../messages';
import { newCampaign } from './campaign';
import type { CampaignState } from './campaign';
import { captainName } from './captains';
import type { Captain } from './captains';
import { C, GOVERNMENTS, SCENARIOS, SHIPS, SPONSORS, STARS, clamp, hash, seeded, unit } from './catalog';
import type { MandateMethod, Pair, Stores, Supply, Vector } from './catalog';
import type { Effect } from './effects';
import { manifest, setupValid } from './preparation';
import type { Setup } from './preparation';
import type { Flight } from './physics';

export type Entry = {id:number;day:number;channel:string;role:number;text:Pair;body?:Pair;critical:boolean;actor?:string};
export type Work = {id:string;remaining:number};
export type Transmission = 'report'|'archive'|'autonomy';
export type Signal = {
  id:number;kind:Transmission|'bulletin'|'mandate';direction:'out'|'in';sent:number;distance:number;arrival:number|null;text:string;
  bulletin?:string;review?:number;parent?:number;
};
export type Delayed = {at:number;effects:Effect};
export type Region = {id:number;type:number;water:number;ore:number;hazard:number};
export type World = {id:string;name:string;known:boolean;type:number;mass:number;radius:number;gravity:number;temperature:number;pressure:number;water:number;radiation:number;orbit:number;period:number;dayHours:number;eccentricity:number;regions:Region[]};
export type Settlement = {
  id:string;world:string;region:number;population:number;stores:Stores;buildings:Record<string,number>;queue:Work[];
  stability:number;habitat:number;sustained:number;flow:Stores;
};
export type Society = {idea:number;knowledge:number;gene:number;trust:number};
export type History = {day:number;population:number;society:Society};
export type PauseKind = 'accident'|'message'|'survey'|'death'|'shortage'|'arrival'|'politics';

export type Faction = {id:string;support:number;influence:number;favor:number;formed:number;nextProposal:number};
export type Demand = {faction:string;law:string;expires:number};
export type Vote = {id:string;day:number;kind:'law'|'repeal'|'government';faction?:string};
export type Mandate = {id:number;method:MandateMethod;reason:'term'|'confidence'|'vacancy';day:number;due:number|null;support:number;compulsory:boolean};
export type CaptainRecord = {id:number;day:number;name:string;method:MandateMethod|'launch'|'legacy';reason:Mandate['reason']|'launch'|'legacy'};
export type Game = {
  version:2;campaign:CampaignState;setup:Setup;day:number;rng:number;flight:Flight;hull:number;hullMax:number;stores:Stores;limits:Stores;flow:Stores;rations:'normal'|'reduced';
  arrivals:number;routeLegs:Vector[];orbitStable:number;cohorts:number[];cryo:number;cryoCapacity:number;society:Society;births:number;deaths:number;
  captain:Captain;captainActive:boolean;captains:CaptainRecord[];government:number;reformDay:number;termDay:number;reviewAfter:number;mandate:Mandate|null;
  factions:Faction[];nextFaction:number;factionActionAfter:number;demand:Demand|null;laws:string[];vote:Vote|null;lowTrustDays:number;crisisAfter:number;
  journal:Entry[];serial:number;seen:string[];event:string|null;suspendedEvent:string|null;eventDecisions:Record<string,{day:number;option:number}>;delayed:Delayed[];signals:Signal[];earthIndex:number;
  worlds:World[];colonyWorlds:Record<string,World>;surveys:Record<string,number>;surveying:{id:string;until:number}|null;colonies:Settlement[];probes:number;landers:number;landingWear:number;kit:number;
  warnings:string[];history:History[];pause:PauseKind|null;outcome:'active'|'victory'|'defeat';outcomeReason:string;achievements:string[];repairs:number;
};

export const shipOf = (g:Game) => SHIPS.find(x=>x.id===g.setup.ship)!;
export const starOf = (g:Game) => STARS.find(x=>x.id===g.flight.target)!;
export const conscious = (g:Game) => g.cohorts.reduce((a,b)=>a+b,0);
export const awake = (g:Game) => Math.round(conscious(g));
export const population = (g:Game) => awake(g)+g.cryo+g.colonies.reduce((n,c)=>n+c.population,0);
export const isAtTarget = (g:Game) => g.flight.phase==='orbit';
export const hullRatio = (g:Game) => g.hull/g.hullMax;
export const unlimitedSupplies = (g:Game) => g.setup.modifiers.includes('unlimitedSupplies');

export function flag(g:Game,kind:PauseKind) { g.pause??=kind; }
export function unlock(g:Game,id:string) {
  if(!g.achievements.includes(id)) g.achievements.push(id);
}
export function record(g:Game, channel:string, text:Pair, role=-1, critical=false, body?:Pair) {
  const actor=role===-1?'AURORA':role===0&&g.captainActive?captainName(g.captain):undefined;
  g.journal.push({id:++g.serial,day:g.day,channel,role,text,critical,...(body?{body}:{}),...(actor?{actor}:{})});
}

export function createGame(input:Setup):Game {
  if(!setupValid(input)) throw new Error('setup-invalid');
  const s=structuredClone(input);
  s.name=s.name.trim();
  s.seed=s.seed.trim();
  const ship=SHIPS.find(x=>x.id===s.ship)!;
  const target=STARS.find(x=>x.id===s.target)!;
  const manifestData=manifest(s,ship);
  const {hull,hullMax,stores,limits,cryo,probes,landers,kit,knowledge,idea,gene,trust}=manifestData;
  const awakeCount=ship.capacity-cryo;
  const government=s.scenario==='archive'&&SPONSORS[s.sponsor].government===1?5:SPONSORS[s.sponsor].government;
  const society={idea,knowledge,gene,trust};
  const g:Game={
    version:2,campaign:newCampaign(),setup:s,rng:hash(s.seed),day:0,flight:{position:[0,0,0],heading:unit(target.position),speed:0,desired:ship.cruise*C,target:s.target,phase:'departure',mode:'automatic',earth:0,proper:0,travelled:0,thrust:0,burn:0,acceleration:0,velocityChange:0},
    hull,hullMax,stores,limits,flow:{energy:0,food:0},rations:'normal',arrivals:0,routeLegs:[[0,0,0]],orbitStable:0,
    cohorts:[awakeCount*.1,awakeCount*.15,awakeCount*.36,awakeCount*.32,awakeCount*.07],cryo,cryoCapacity:ship.cryo,society,births:0,deaths:0,
    captain:{...s.captain,id:0,appointed:0},captainActive:true,captains:[{id:0,day:0,name:captainName(s.captain),method:'launch',reason:'launch'}],
    government,reformDay:0,termDay:Math.round(GOVERNMENTS[government].term*365.25),reviewAfter:730,mandate:null,
    factions:[],nextFaction:550,factionActionAfter:0,demand:null,laws:[],vote:null,lowTrustDays:0,crisisAfter:0,
    journal:[],serial:0,seen:[],event:null,suspendedEvent:null,eventDecisions:{},delayed:[],signals:[],earthIndex:0,
    worlds:[],colonyWorlds:{},surveys:{},surveying:null,colonies:[],probes,landers,landingWear:0,kit,
    warnings:[],history:[{day:0,population:ship.capacity,society:{...society}}],pause:null,outcome:'active',outcomeReason:'',achievements:[],repairs:0,
  };
  record(g,'command',message('bridgeStart'),1,false,message('clearance'));
  record(g,'command',SCENARIOS[s.scenario].name,1,false,SCENARIOS[s.scenario].description);
  record(g,'system',message('auroraStart'),-1,false,message('clockStart'));
  return g;
}

export function changeStore(g:Game,key:Supply,amount:number) {
  if(unlimitedSupplies(g)) {
    g.stores[key]=g.limits[key];
    return;
  }
  g.stores[key]=clamp(g.stores[key]+amount,0,g.limits[key]);
}
export function canPay(g:Game, cost:Partial<Stores>) {
  return unlimitedSupplies(g)||g.stores.energy>=(cost.energy??0)&&g.stores.food>=(cost.food??0);
}
export function pay(g:Game,cost:Partial<Stores>) {
  if(!canPay(g,cost)) return false;
  changeStore(g,'energy',-(cost.energy??0));
  changeStore(g,'food',-(cost.food??0));
  return true;
}
export function random(g:Game) {
  g.rng=seeded(g.rng);
  return g.rng / 4294967296;
}

export function generateWorlds(seed:string,star:string):World[] {
  const label=STARS.find(s=>s.id===star)?.name[1]??star;
  let number=hash(seed+star);
  const draw=()=>{number=seeded(number);return number/4294967296;};
  return Array.from({length:5},(_,i)=>{
    const known=star==='proxima'&&i===1;
    const type=i===1 ? 0 : i===4 ? 4 : Math.floor(draw()*9);
    const mass=known?1.07:type===4?70+draw()*230:.28+draw()*3.9;
    const radius=type===4 ? 8+draw()*4 : mass**.28;
    const orbit=known?.0485:.11+(i+.35)**1.85*(.04+draw()*.16);
    const water=type===1?.93:type===3?.08:.2+draw()*.64;
    const temp=type===2?164+draw()*42:type===7?420+draw()*90:i===1?238+draw()*63:194+draw()*137;
    const radiation=.1+draw()*.68;
    const periods=known?11.2:365.25*Math.sqrt(orbit**3/(star==='proxima'?.122:STARS.find(s=>s.id===star)?.spectral==='M'?.27:.88));
    const regions=Array.from({length:12},(_,id)=>({id,type:id===0?0:Math.floor(draw()*8),water:id===0?Math.max(.5,water):clamp(water*(.3+draw())),ore:.25+draw()*.7,hazard:id===0?radiation*.4:clamp(radiation*(.5+draw()))}));
    return {id:star+'-'+i,name:known?'Proxima Centauri b':label+' '+String.fromCharCode(98+i),known,type,mass,radius,gravity:mass/radius**2,temperature:temp,pressure:type===5?.001:type===4?150:.08+draw()*(type===6?9:2),water,radiation,orbit,period:periods,dayHours:8+draw()*90,eccentricity:draw()*.16,regions};
  });
}
