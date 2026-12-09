import { CHAPTERS } from './campaign';
import earthData from '../data/earth-timeline.json';
import eventData from '../data/events.json';
import eventChains from '../data/event-chains.json';
import eventIncidents from '../data/event-incidents.json';
import expeditionIncidents from '../data/event-expedition.json';
import engineeringIncidents from '../data/event-engineering.json';
import medicalIncidents from '../data/event-medical.json';
import civilIncidents from '../data/event-civil.json';
import politicalIncidents from '../data/event-politics.json';
import spaceIncidents from '../data/event-space.json';
import knowledgeIncidents from '../data/event-science.json';
import supplyIncidents from '../data/event-economy.json';
import personalIncidents from '../data/event-personal.json';
import earthIncidents from '../data/event-earth.json';
import colonyIncidents from '../data/event-colonization.json';
import crisisIncidents from '../data/crisis-events.json';
import specialtyOptions from '../data/specialty-options.json';
import lawData from '../data/laws.json';
import buildingData from '../data/buildings.json';
import factionData from '../data/factions.json';
import type { Pair, Scenario } from './catalog';
import type { Effect } from './effects';

export type EventOption = {label:Pair;note?:Pair;effects:Effect;delay?:[number,Effect];specialty?:number;trait?:string;skill?:string;needsSleepers?:boolean};
export type EventDefinition = {
  id:string;channel:string;role:number;year:number;title:Pair;body:Pair;options:EventOption[];
  after?:[string,number,number];chance?:number;trigger?:string;scenario?:Scenario;opening?:number;priority?:number;crisis?:boolean;
  condition?:'sleepers'|'food'|'gene'|'crowded';
};
export type LawEffect = 'food'|'upkeep'|'wear'|'idea'|'knowledge'|'gene'|'births'|'settle'|'deliberation';
export type Law = {id:string;name:Pair;effects:Partial<Record<LawEffect,number>>;trust:number;minYear:number;surface?:boolean};
export type Building = {id:string;name:Pair;energy:number;days:number;load:number;effect:'housing'|'solar'|'power'|'food'|'stability'|'reserve'|'logistics';gain:number};
export type FactionDefinition = {id:string;name:Pair;doctrine:Pair;description:Pair;laws:string[];opposes:string[];threshold:number};

export const EARTH_TIMELINE=earthData as unknown as {id:string;year:number;title:Pair;body:Pair;effects:Effect}[];
export const EVENTS = ([...eventData,...eventChains,...eventIncidents,...expeditionIncidents,...engineeringIncidents,...medicalIncidents,...civilIncidents,...politicalIncidents,
  ...spaceIncidents,...knowledgeIncidents,...supplyIncidents,...personalIncidents,...earthIncidents,...colonyIncidents,...crisisIncidents] as unknown as EventDefinition[])
  .map(event=>({...event,options:[...event.options,...(specialtyOptions as unknown as (EventOption & {id:string})[]).filter(o=>o.id===event.id)]}));
export const EVENT_BY_ID = new Map([...EVENTS,...CHAPTERS].map(e=>[e.id,e]));
export const LAWS = lawData as unknown as Law[];
export const LAW_BY_ID = new Map(LAWS.map(l=>[l.id,l]));
export const BUILDINGS = buildingData as unknown as Building[];
export const BUILDING_BY_ID = new Map(BUILDINGS.map(b=>[b.id,b]));
export const FACTIONS = factionData as unknown as FactionDefinition[];
export const FACTION_BY_ID = new Map(FACTIONS.map(f=>[f.id,f]));
