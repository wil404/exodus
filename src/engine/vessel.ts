import { decision } from './campaign';
import { captainBonuses } from './captains';
import { C, DAY, DIFFICULTIES, MASS_PER_CHARGE, clamp } from './catalog';
import { forecast, gamma } from './physics';
import { crewCoverage, lawBonus, loseAwake } from './society';
import { changeStore, conscious, hullRatio, shipOf, starOf, unlimitedSupplies } from './state';
import type { Game } from './state';

export function thrust(g:Game) {
  if(g.hull<=0) return 0;
  const bonus=captainBonuses(g.captain,g.captainActive).thrust??0;
  return shipOf(g).thrust*clamp(.65+hullRatio(g)*.35+bonus,.4,1.3)*(.55+.45*crewCoverage(g));
}
export function upkeep(g:Game) {
  const ship=shipOf(g);
  const bonus=captainBonuses(g.captain,g.captainActive).upkeep??0;
  return ship.energy*.0000038*(.30+conscious(g)/ship.capacity*.59+g.cryo/ship.capacity*.47)*
    DIFFICULTIES[g.setup.difficulty].consumption*clamp(1+bonus+lawBonus(g,'upkeep')+(g.government===0&&decision(g,'command-oath')===0?.12:0),.55,1.6);
}
export function dailyFood(g:Game) {
  const bonus=captainBonuses(g.captain,g.captainActive).food??0;
  const difficulty=DIFFICULTIES[g.setup.difficulty];
  const recovery=clamp(.949-(1-hullRatio(g))*.105+(g.society.knowledge-70)*.00035,.69,.97);
  const awakeUse=conscious(g)*.00145*(1-recovery);
  const cryoUse=g.cryo*.000015;
  return (awakeUse+cryoUse)*(g.rations==='reduced'?.77:1)*difficulty.consumption*
    clamp(1+bonus+lawBonus(g,'food'),.46,1.6);
}

export function forecastRoute(g:Game, target=starOf(g), speed=g.flight.desired) {
  const ship=shipOf(g);
  const planned=forecast(g.flight,target.position,ship.dry,g.stores.energy*MASS_PER_CHARGE,thrust(g),speed);
  const engine=planned.need/MASS_PER_CHARGE;
  const housekeeping=planned.seconds/DAY*upkeep(g)/gamma(speed);
  // Only the engine reserve is an immediate maneuver constraint. A long voyage can also need help with upkeep.
  return {...planned,need:engine,upkeep:housekeeping,reserve:g.stores.energy-engine,arrivalReserve:g.stores.energy-engine-housekeeping};
}
export function upkeepDay(g:Game) {
  const needed=upkeep(g)/gamma(g.flight.speed);
  const powered=g.hull>0&&(unlimitedSupplies(g)||g.stores.energy>=needed);
  if(g.hull>0) changeStore(g,'energy',-needed);
  return powered;
}
export function vesselDay(g:Game, properDays:number, powered:boolean) {
  const bonus=captainBonuses(g.captain,g.captainActive);
  const wanted=dailyFood(g)*properDays;
  const delivered=unlimitedSupplies(g)?wanted:Math.min(wanted,g.stores.food);
  const shortage=wanted?(wanted-delivered)/wanted:0;
  changeStore(g,'food',-wanted);
  if(g.hull>0) {
    const wear=clamp(1+(bonus.wear??0)+lawBonus(g,'wear')+(1-crewCoverage(g))*.38,.25,1.8);
    const strain=(.72+g.flight.speed/C*2.2)*properDays;
    g.hull=Math.max(0,g.hull-g.hullMax*.000031*wear*strain*(g.setup.modifiers.includes('quietTransit')?.83:1)*(decision(g,'hull-crossing')===0?.70:1)*(g.government===0&&decision(g,'command-oath')===0?.83:1)*DIFFICULTIES[g.setup.difficulty].risk);
  }
  if(shortage>.02||!powered) {
    loseAwake(g,properDays*(shortage*.004+(powered?0:.013)));
    g.society.trust=clamp(g.society.trust-properDays*(shortage*.08+(powered?0:.13)),0,100);
    g.society.idea=clamp(g.society.idea-properDays*shortage*.035,0,100);
  }
  if(!powered&&g.cryo&&g.day%30===0) {
    const lost=Math.min(g.cryo,Math.max(1,Math.floor(g.cryo*.09)));
    g.cryo-=lost;
    g.deaths+=lost;
  }
  return shortage>.02||!powered;
}
