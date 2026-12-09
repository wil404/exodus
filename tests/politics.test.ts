import { expect, it } from 'vitest';
import { defaultSetup } from '../src/engine/preparation';
import { advance, execute } from '../src/engine/simulation';
import type { Command } from '../src/engine/simulation';
import { createGame } from '../src/engine/state';
import type { Game } from '../src/engine/state';
import { ageCaptain } from '../src/engine/politics';

function order(g:Game,command:Command) {
  const result=execute(g,command);
  expect(result.error).toBeUndefined();
  return result.game;
}
function fixture() {
  const g=createGame(defaultSetup);
  g.day=900;
  for(const id of ['colony-order','colony-audit','personal-mira','mira-testimony','earth-news','earth-oath','assembly-oath','council-oath','command-oath']) {
    g.eventDecisions[id]={day:0,option:0};
  }
  return g;
}
it.each([[0,'earth',60],[4,'crew',48],[2,'council',28]] as const)('fills a vacancy under sponsor %s',(sponsor,method,days)=>{
  let g=fixture();
  g.government=[1,3,4,5,2][sponsor];
  g.captain.age=95;
  ageCaptain(g,1);
  expect(g.captainActive).toBe(false);
  expect(g.mandate?.method).toBe(method);
  expect(g.mandate?.due).toBe(g.day+days);
  g=advance(g,days,[]);
  expect(g.captainActive).toBe(true);
  expect(g.captain.id).toBe(1);
  expect(g.captains[1].method).toBe(method);
});

it('gives the monarch a named successor who takes power at the vacancy',()=>{
  let g=fixture();
  g.government=7;
  g=advance(g,30,[]);
  expect(g.event).toBe('dynasty-oath');
  g=order(g,{type:'resolve',index:0});
  const surname=g.captain.last;
  const heir=g.campaign.heir;
  g.captain.age=95;
  ageCaptain(g,1);
  g=advance(g,15,[]);
  expect(g.captain.first).toBe(heir?.first);
  expect(g.captain.last).toBe(surname);
  expect(g.captains[1].method).toBe('dynasty');
});
it('holds a democratic bill for two months',()=>{
  let g=fixture();
  g.government=2;
  g.society.trust=95;
  g=order(g,{type:'law',id:'education'});
  g=advance(g,59,[]);
  expect(g.laws).not.toContain('education');
  g=advance(g,1,[]);
  expect(g.laws).toContain('education');
});
