import { AU, C, DAY, EXHAUST, clamp, difference, norm, plus, unit } from './catalog';
import type { Vector } from './catalog';

export const ARRIVAL_RADIUS = .55 * AU;
// Older saves may contain an approach phase. The next step uses the current flight rules.
export type Phase = 'departure'|'accelerating'|'cruise'|'coast'|'correction'|'braking'|'approach'|'orbit';
export type DriveMode = 'automatic'|'coast'|'emergency';
export type Flight = { position:Vector; heading:Vector; speed:number; desired:number; target:string; phase:Phase; mode:DriveMode; earth:number; proper:number; travelled:number; thrust:number; acceleration:number; burn:number; velocityChange:number };
export const gamma = (speed:number) => 1 / Math.sqrt(1 - (speed/C)**2);
const rapidity = (speed:number) => Math.atanh(clamp(speed/C,0,.999999));
export const requiredMass = (mass:number, initial:number, final:number) => mass * -Math.expm1(-Math.abs(rapidity(final)-rapidity(initial))*C/EXHAUST);

export function forecast(f:Flight, target:Vector, dry:number, available:number, thrust:number, desired=f.desired) {
  const range=norm(difference(target,f.position));
  if(f.phase==='orbit'&&range<=ARRIVAL_RADIUS) return {need:0,range,seconds:0};
  const need=requiredMass(dry+available,Math.min(f.speed,desired),desired);
  return {need,range,seconds:range/Math.max(1,desired)+gamma(desired)*need*EXHAUST/(2*Math.max(1,thrust))};
}

export function integrate(f:Flight, target:Vector, dry:number, available:number, thrust:number) {
  f.thrust=0;
  f.burn=0;
  f.acceleration=0;
  f.velocityChange=0;
  f.earth+=DAY;
  if(f.phase==='orbit') { f.proper+=DAY; return 0; }

  const delta=difference(target,f.position);
  const distance=norm(delta);
  const previous=f.speed;
  f.heading=unit(delta);
  const automatic=f.mode!=='coast'&&thrust>0&&available>0;
  const initial=automatic?Math.min(previous,f.desired):previous;
  const mass=dry+available;
  const flightTime=distance<=ARRIVAL_RADIUS?0:Math.min(DAY,distance/Math.max(1,initial));
  const proper=flightTime/gamma(initial);
  const burned=automatic?Math.min(available,requiredMass(mass,initial,f.desired),thrust*proper/EXHAUST):0;
  const next=C*Math.tanh(rapidity(initial)+EXHAUST/C*-Math.log1p(-burned/mass));
  const velocity=(initial+next)*.5;
  const travelled=Math.min(distance,velocity*DAY);
  const arrived=distance<=ARRIVAL_RADIUS||travelled>=distance;
  const underway=arrived?Math.min(DAY,distance/Math.max(1,velocity)):DAY;
  f.proper+=underway/gamma(velocity)+DAY-underway;
  f.position=arrived?[...target]:plus(f.position,f.heading,travelled);
  f.travelled+=arrived?distance:travelled;
  f.speed=arrived?0:next;
  f.phase=arrived?'orbit':!automatic?'coast':next<f.desired*.999?'accelerating':'cruise';
  f.thrust=proper>0?burned/proper*EXHAUST:0;
  f.burn=burned;
  f.velocityChange=next-initial;
  f.acceleration=f.velocityChange/DAY;
  return burned;
}
