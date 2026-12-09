import type { Bonuses } from './captains';
import { clamp } from './catalog';
import { LAW_BY_ID } from './content';
import type { LawEffect } from './content';
import { conscious, shipOf, unlock } from './state';
import type { Game } from './state';

export function lawBonus(g:Game, effect:LawEffect) {
  return g.laws.reduce((n,id)=>n+(LAW_BY_ID.get(id)?.effects[effect]??0),0);
}
export function assignedCrew(g:Game) {
  const adults=Math.floor(g.cohorts[2]+g.cohorts[3]+g.cohorts[4]*.24);
  return Math.min(shipOf(g).crew,adults);
}
export function crewCoverage(g:Game) {
  return assignedCrew(g)/shipOf(g).crew;
}
export function loseAwake(g:Game,fraction:number) {
  const scale=clamp(fraction);
  const lost=conscious(g)*scale;
  if(!lost) return;
  g.cohorts=g.cohorts.map(n=>n*(1-scale));
  g.deaths+=lost;
}
export function wake(g:Game,count:number) {
  g.cryo-=count;
  g.cohorts[2]+=count;
  g.society.gene=Math.max(0,g.society.gene-60*count/Math.max(1,conscious(g)));
  unlock(g,'wakeGroup');
  if(g.cryo*2<=g.cryoCapacity) unlock(g,'cryoSpace');
}
export const wakeCost=(g:Game,count:number)=>Math.ceil(count*shipOf(g).energy/shipOf(g).capacity*.08);

export function demographics(g:Game, bonuses:Bonuses) {
  const ship=shipOf(g);
  const society=g.society;
  const awake=conscious(g);
  const people=awake+g.cryo;
  const crowd=clamp(people/ship.capacity-1,0,1.5);
  const scarce=g.warnings.includes('shortage')?1:g.stores.food<g.limits.food*.12?.45:0;
  const exposure=awake/Math.max(1,ship.capacity);
  const spans=[12,10,23,22];
  const mortality=[.0015,.0009,.0019,.006,.056];
  const before=g.cohorts.slice();
  const births=before[2]*.050/12*clamp(1.38-people/ship.capacity*.58,.06,1.38)*
    clamp((society.idea+42)/110,.3,1.22)*clamp(1-society.gene*.005,0.35,1)*
    clamp(1+lawBonus(g,'births')-scarce*.6,.1,1.6);
  for(let i=0;i<before.length;i++) {
    const agedOut=i<spans.length?before[i]/(spans[i]*12):0;
    const dead=before[i]*(mortality[i]+scarce*.004+(i===0?society.gene*.000024:0))/12;
    g.cohorts[i]=Math.max(0,before[i]+(i===0?births:before[i-1]/(spans[i-1]*12))-agedOut-dead);
    g.deaths+=dead;
  }
  g.births+=births;
  society.idea=clamp(society.idea+(60-society.idea)*.006+(bonuses.idea??0)+lawBonus(g,'idea')-scarce*.28-crowd*.10,0,100);
  society.knowledge=clamp(society.knowledge-.037+(47-society.knowledge)*.004+(bonuses.knowledge??0)+lawBonus(g,'knowledge')-
    scarce*.21-crowd*.11,0,100);
  const kinshipPressure=(.027+44/Math.max(120,awake+g.cryo*.22))*(births>0?1:.27);
  society.gene=clamp(society.gene+kinshipPressure+(bonuses.gene??0)+lawBonus(g,'gene')+crowd*.10,0,100);
  const opposing=g.factions.reduce((n,f)=>n+Math.max(0,-f.favor)*f.support,0);
  const trustTarget=69+(society.idea-58)*.12+(society.knowledge-55)*.045-society.gene*.10-exposure*.6;
  society.trust=clamp(society.trust+(trustTarget-society.trust)*.033+(bonuses.trust??0)-scarce*.64-crowd*.24-opposing*.0003,0,100);
}
