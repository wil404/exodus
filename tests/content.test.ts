import { expect, it } from 'vitest';
import { ROLES } from '../src/engine/catalog';
import { BUILDING_BY_ID, EVENT_BY_ID, EVENTS, FACTIONS, LAW_BY_ID } from '../src/engine/content';
import { EFFECT_KEYS } from '../src/engine/effects';

it('keeps the authored catalog usable without legacy resources and module trees',()=>{
  expect(EVENTS.length).toBeGreaterThanOrEqual(250);
  expect(EVENT_BY_ID.size).toBeGreaterThan(EVENTS.length);
  expect(new Set(EVENTS.flatMap(e=>e.after?[e.after[0]]:[])).size).toBeGreaterThanOrEqual(25);
  for(const event of EVENTS) {
    expect(event.options.length).toBeGreaterThanOrEqual(2);
    expect(event.options.length).toBeLessThanOrEqual(5);
    expect(event.title.every(x=>x.trim())).toBe(true);
    expect(event.body.every(x=>x.trim())).toBe(true);
    expect(ROLES[event.role]).toBeDefined();
    if(event.trigger) expect(BUILDING_BY_ID.has(event.trigger)).toBe(true);
    if(event.after) {
      expect(EVENT_BY_ID.get(event.after[0])?.options[event.after[1]]).toBeDefined();
      expect(event.after[2]).toBeGreaterThan(0);
    }
    for(const choice of event.options) {
      expect(choice.label.every(x=>x.trim())).toBe(true);
      for(const effect of [choice.effects,choice.delay?.[1]??{}]) {
        expect(Object.entries(effect).every(([key,value])=>EFFECT_KEYS.some(k=>k===key)&&Number.isFinite(value))).toBe(true);
      }
    }
  }
  expect(FACTIONS.every(f=>[...f.laws,...f.opposes].every(id=>LAW_BY_ID.has(id)))).toBe(true);
});


