import { expect, it } from 'vitest';
import { AU, C, DAY, LY, SHIPS, STARS, YEAR, difference, norm } from '../src/engine/catalog';
import { defaultSetup, manifest, setupValid } from '../src/engine/preparation';
import { createGame, population } from '../src/engine/state';
import type { Game } from '../src/engine/state';
import { advance, execute, forecastRoute } from '../src/engine/simulation';
import type { Command } from '../src/engine/simulation';
import { dailyFood } from '../src/engine/vessel';
import { requiredMass } from '../src/engine/physics';

function order(g:Game,command:Command) {
  const result=execute(g,command);
  expect(result.error).toBeUndefined();
  return result.game;
}

function fly(g:Game,days:number,stopAtArrival=false) {
  const end=g.day+days;
  while(g.day<end&&g.outcome==='active') {
    if(g.event) {
      const handled=execute(g,{type:'resolve',index:1});
      g=handled.error?order(g,{type:'resolve',index:0}):handled.game;
    }
    const next=advance(g,end-g.day,stopAtArrival?['arrival']:[]);
    if(next.day===g.day&&!next.event) break;
    g=next;
    if(stopAtArrival&&g.flight.phase==='orbit') break;
  }
  return g;
}

it.each(SHIPS.map(s=>[s.name,s] as const))('fills the planned berths in %s without a population editor',(_,ship)=>{
  const setup={...defaultSetup,ship:ship.id};
  const launch=manifest(setup,ship);
  const game=createGame(setup);
  expect(population(game)).toBe(ship.capacity);
  expect(launch.crew+launch.cryo+launch.passengers).toBe(ship.capacity);
  expect(game.cryo).toBe(ship.cryo);
  expect(game.hullMax).toBe(ship.hull);
  expect(game.limits.energy).toBe(ship.energy);
  expect(Object.keys(game.stores)).toEqual(['energy','food']);
  expect(forecastRoute(game).reserve).toBeGreaterThan(0);
});

it('applies purchased cargo to actual reserves and enforces the hold limit',()=>{
  const base=createGame(defaultSetup);
  const launch=createGame({...defaultSetup,cargo:{charge:1,food:1,reinforcement:1,probes:1,landers:1,archive:1,habitatKit:1}});
  expect(launch.stores.energy).toBeGreaterThan(base.stores.energy);
  expect(launch.stores.food).toBeGreaterThan(base.stores.food);
  expect(launch.hullMax).toBeGreaterThan(base.hullMax);
  expect(launch.probes).toBe(base.probes+2);
  expect(launch.landers).toBe(base.landers+1);
  expect(launch.kit).toBe(base.kit+1);
  expect(launch.society.knowledge).toBe(base.society.knowledge+6);
  expect(setupValid({...defaultSetup,ship:'pathfinder',cargo:{charge:4}})).toBe(false);
});

it('integrates time and consumes the shared energy stock deterministically',()=>{
  const initial=createGame(defaultSetup);
  const accelerated=fly(initial,365);
  const daily=Array.from({length:365}).reduce<Game>(g=>fly(g,1),initial);
  expect(daily).toEqual(accelerated);
  expect(accelerated.flight.earth).toBe(365*DAY);
  expect(accelerated.flight.proper).toBeLessThan(accelerated.flight.earth);
  expect(accelerated.flight.speed).toBeGreaterThan(0);
  expect(accelerated.flight.speed).toBeLessThan(C);
  expect(accelerated.stores.energy).toBeLessThan(initial.stores.energy);
  expect(accelerated.stores.food).toBeLessThan(initial.stores.food);
  expect(accelerated.flight.travelled).toBeGreaterThan(AU);
  expect(requiredMass(100,.1*C,0)).toBeCloseTo(requiredMass(100,0,.1*C));
});

it('arrives without a separate braking phase and develops a self-sustaining settlement with only energy and food',()=>{
  let g=createGame(defaultSetup);
  for(let i=0;i<48*12&&g.flight.phase!=='orbit'&&g.outcome==='active';i++) {
    if(g.stores.food<g.limits.food*.25&&g.rations==='normal') g=order(g,{type:'rations',value:'reduced'});
    g=fly(g,30,true);
  }
  expect(g.flight.phase).toBe('orbit');
  expect(g.flight.speed).toBe(0);
  expect(norm(difference(g.flight.position,STARS[1].position))).toBeLessThan(AU);
  expect(g.flight.travelled).toBeGreaterThan(4*LY);
  expect(population(g)).toBeGreaterThan(200);
  const world=g.worlds[1].id;
  for(let stage=0;stage<3;stage++) g=fly(order(g,{type:'survey',id:world}),65);
  g=order(g,{type:'land',id:world,region:0});
  const colony=g.colonies[0].id;
  g=order(g,{type:'build',id:'farm',colony});
  g=order(g,{type:'build',id:'solar',colony});
  g=fly(g,1250);
  expect(g.colonies[0].population).toBeGreaterThan(70);
  expect(g.colonies[0].flow.food).toBeGreaterThan(0);
  expect(g.colonies[0].flow.energy).toBeGreaterThan(0);
  expect(g.outcome).toBe('victory');
  expect(g.event).toBe('new-home');
  g=order(g,{type:'resolve',index:1});
  g=advance(g,30,[]);
  expect(g.event).toBe('outward-terms');
  g=order(g,{type:'resolve',index:0});
  const before=g.stores.energy;
  g=order(g,{type:'loadSurface',colony,key:'energy'});
  expect(g.stores.energy).toBeGreaterThan(before);
  expect(g.achievements).toContain('victory');

  g=order(g,{type:'route',target:'alpha'});
  g=fly(g,2000,true);
  expect(g.flight.phase).toBe('orbit');
  expect(g.arrivals).toBe(2);
  if(!g.event) g=advance(g,30,[]);
  expect(g.event).toBe('outward-arrival');
  g=order(g,{type:'resolve',index:1});
  const nextWorld=g.worlds[1].id;
  for(let stage=0;stage<3;stage++) g=fly(order(g,{type:'survey',id:nextWorld}),65);
  g=order(g,{type:'land',id:nextWorld,region:0});
  expect(g.colonies).toHaveLength(2);
});

it('uses more food and energy and wears the hull faster on Ironman from the same starting stores',()=>{
  const base=createGame(defaultSetup);
  const iron=createGame({...defaultSetup,difficulty:4});
  expect(iron.stores).toEqual(base.stores);
  const regular=fly(base,2400);
  const difficult=fly(iron,2400);
  expect(difficult.stores.food).toBeLessThan(regular.stores.food);
  expect(difficult.stores.energy).toBeLessThan(regular.stores.energy);
  expect(difficult.hull).toBeLessThan(regular.hull);
});

it('waking a group uses energy and trades greater food use for lower close-kin risk',()=>{
  const g=createGame(defaultSetup);
  g.society.gene=30;
  const next=order(g,{type:'wake',count:50});
  expect(next.cryo).toBe(g.cryo-50);
  expect(population(next)).toBe(population(g));
  expect(next.society.gene).toBeLessThan(g.society.gene);
  expect(dailyFood(next)).toBeGreaterThan(dailyFood(g));
  expect(next.stores.energy).toBeLessThan(g.stores.energy);
  expect(execute(g,{type:'wake',count:g.cryo+1}).game).toBe(g);
});

it('keeps irreversible hull damage even with unlimited supplies',()=>{
  const easy=createGame({...defaultSetup,modifiers:['unlimitedSupplies']});
  easy.event='shieldPits';
  const afterEvent=order(easy,{type:'resolve',index:1});
  expect(afterEvent.hull).toBeLessThan(easy.hull);
  const flown=fly(afterEvent,365);
  expect(flown.stores).toEqual(flown.limits);
  expect(flown.hull).toBeLessThan(easy.hull);
  expect(execute(flown,{type:'repair'} as unknown as Command).error).toBe('unavailable');
});

it('pauses at a resource shortage without stepping through it',()=>{
  const g=createGame(defaultSetup);
  g.stores.food=0;
  const next=advance(g,365,['shortage']);
  expect(next.day).toBe(1);
  expect(next.pause).toBe('shortage');
  expect(next.stores.food).toBe(0);
});

it('ends a mission after the hull is lost',()=>{
  const g=createGame(defaultSetup);
  g.hull=.00001;
  const lost=advance(g,30,[]);
  expect(lost.outcome).toBe('defeat');
  expect(advance(lost,30,[]).day).toBe(lost.day);
  expect(execute(lost,{type:'drive',mode:'automatic'}).error).toBe('ended');
});

it.each([10,50,100,200])('keeps finite reserves and cohorted population through a %s-year simulation',years=>{
  const days=Math.round(years*YEAR/DAY);
  const g=fly(createGame(defaultSetup),days);
  expect(g.day===days||g.outcome!=='active').toBe(true);
  for(const key of ['energy','food'] as const) {
    expect(Number.isFinite(g.stores[key])).toBe(true);
    expect(g.stores[key]).toBeGreaterThanOrEqual(0);
  }
  expect(g.cohorts.every(n=>Number.isFinite(n)&&n>=0)).toBe(true);
  expect(g.flight.speed).toBeLessThan(C);
  expect(new Set(g.seen).size).toBe(g.seen.length);
});
