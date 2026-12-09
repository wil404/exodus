import { expect, it } from 'vitest';
import { EVENT_BY_ID } from '../src/engine/content';
import { landingLaw, PRESETS } from '../src/engine/campaign';
import { defaultSetup } from '../src/engine/preparation';
import { advance, execute } from '../src/engine/simulation';
import type { Command } from '../src/engine/simulation';
import { createGame, population } from '../src/engine/state';
import type { Game } from '../src/engine/state';

function order(g:Game,command:Command) {
  const result=execute(g,command);
  expect(result.error).toBeUndefined();
  return result.game;
}

it.each([
  ['colony','colony-order','colony-audit','colony-seal'],
  ['archive','ark-call','ark-berths','ark-debt'],
  ['exodus','prison-log','prison-trial','prison-vow'],
] as const)('uses a mandatory, deterministic branch in %s',(scenario,opening,left,right)=>{
  const g=advance(createGame({...defaultSetup,scenario}),365,[]);
  expect(g.day).toBe(30);
  expect(g.event).toBe(opening);
  expect(advance(g,365,[]).day).toBe(g.day);
  const accepted=order(g,{type:'resolve',index:0});
  expect(advance(accepted,30,[]).event).toBe(left);
  expect(advance(order(g,{type:'resolve',index:1}),30,[]).event).toBe(right);
  if(scenario==='archive') expect(population(accepted)).toBeGreaterThan(population(g));
});

it('requires a legal charter when the passengers insist on a referendum',()=>{
  let g=advance(createGame(defaultSetup),30,[]);
  g=advance(order(g,{type:'resolve',index:1}),30,[]);
  g=order(g,{type:'resolve',index:0});
  expect(landingLaw(g)).toBe('assembly');
  g=order(g,{type:'law',id:'assembly'});
  expect(g.laws).not.toContain('assembly');
  g=advance(g,30,[]);
  g=order(g,{type:'resolve',index:0});
  g=advance(g,30,[]);
  expect(g.laws).toContain('assembly');
});

const personalFollowup={mira:'mira-testimony',ren:'ren-rendezvous',amara:'amara-names',ilya:'ilya-file'};
it.each(PRESETS.map(p=>[p.id,p.profile] as const))('starts a specific captain arc for %s',(id,captain)=>{
  let g=createGame({...defaultSetup,captain,captainStory:id});
  g=advance(g,30,[]);
  g=advance(order(g,{type:'resolve',index:1}),30,[]);
  g=advance(order(g,{type:'resolve',index:1}),30,[]);
  expect(g.event).toBe('personal-'+id);
  expect(EVENT_BY_ID.get(g.event!)?.options.every(o=>o.note)).toBe(true);
  expect(advance(order(g,{type:'resolve',index:0}),30,[]).event).toBe(personalFollowup[id as keyof typeof personalFollowup]);
});

it('fills standard reserves and varies them with the launch situation, not difficulty',()=>{
  const base=createGame(defaultSetup);
  const hard=createGame({...defaultSetup,difficulty:4});
  expect(base.stores).toEqual(base.limits);
  expect(hard.stores).toEqual(hard.limits);
  const escape=createGame({...defaultSetup,scenario:'exodus'});
  expect(escape.stores.food/escape.limits.food).toBeCloseTo(.68,2);
  expect(escape.stores.energy/escape.limits.energy).toBeCloseTo(.91,2);
});
