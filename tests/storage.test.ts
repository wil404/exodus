import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { defaultSetup } from '../src/engine/preparation';
import { createGame } from '../src/engine/state';
import { advance } from '../src/engine/simulation';
import { importSave, listSaves, removeSave, renameSave, saveGame, validateGame } from '../src/storage';

describe('IndexedDB saves',()=>{
  it('round-trips an expedition, including story effects and a pending decision',async()=>{
    let game=createGame({...defaultSetup,scenario:'archive',modifiers:['quietTransit']});
    game=advance(game,42,[]);
    game.delayed.push({at:200,effects:{idea:-8}});
    await saveGame(game,'verify','Initial name');
    expect((await listSaves()).find(s=>s.id==='verify')?.game).toEqual(game);
    await renameSave('verify','New name');
    expect((await listSaves()).find(s=>s.id==='verify')?.name).toBe('New name');
    await importSave(JSON.stringify(game));
    const imported=(await listSaves()).find(s=>s.id.startsWith('import-'));
    expect(imported?.game).toEqual(game);
    expect(advance(validateGame(imported?.game),300,[])).toEqual(advance(game,300,[]));
    await removeSave('verify');
    expect((await listSaves()).find(s=>s.id==='verify')).toBeUndefined();
  });

  it('migrates in-flight version 1 saves while preserving the flight, captain, people and journal',async()=>{
    const sample=advance(createGame(defaultSetup),20,[]);
    const legacy={
      version:1,setup:{...defaultSetup,population:820,crew:120,specialists:130,cryo:240,cargo:{fuel:1},
        captain:{first:'Mira',last:'Volkov',gender:'',age:36,specialty:1,traits:[0,12],bio:'obsolete',origin:'',education:''}},
      day:380,rng:sample.rng,flight:sample.flight,condition:83,resources:{fuel:270000,propellant:13230000,food:2010,data:22},
      cohorts:[58,87,209,185,41],cryo:240,trust:63,education:70,morale:76,government:1,offspring:sample.births,officers:[
        {id:0,name:'Mira Volkov',alive:false,age:94,specialty:1,traits:[0]},
        {id:4,name:'Anika Rao',alive:true,age:42,specialty:2,traits:[28]},
      ],captain:4,captains:[{id:0,day:0,name:'Mira Volkov'},{id:4,day:300,name:'Anika Rao'}],
      journal:[{id:1,day:21,channel:'engineering',role:2,text:['Старый доклад','Legacy entry'],critical:false,actor:'Former engineer'}],
      serial:3,delayed:[{at:540,module:'bridge',effects:{morale:-8,parts:-12}}],laws:['education','medical'],
      routeLegs:sample.routeLegs,signals:[],achievements:['departure'],
    };
    const game=validateGame(legacy);
    expect(game.version).toBe(2);
    expect(game.flight).toEqual(sample.flight);
    expect(game.cryo).toBe(240);
    expect(game.cohorts).toEqual(legacy.cohorts);
    expect(game.captain.first+' '+game.captain.last).toBe('Anika Rao');
    expect(game.captains.at(-1)?.name).toBe('Anika Rao');
    expect(game.laws).toEqual(['education']);
    expect(game.stores.energy).toBe(13500);
    expect(game.delayed[0].effects.energy).toBeLessThan(0);
    expect(game.journal[0].text[1]).toBe('Legacy entry');
    expect(game).not.toHaveProperty('officers');
    await importSave(JSON.stringify(legacy));
    expect((await listSaves()).some(s=>s.game.captain.first==='Anika')).toBe(true);
  });

  it('overwrites the Ironman slot and blocks imports',async()=>{
    const game=createGame({...defaultSetup,difficulty:4,seed:'iron-v2'});
    await saveGame(game,'quick');
    await saveGame(advance(game,20,[]),'auto');
    const slots=(await listSaves()).filter(s=>s.id==='ironman-iron-v2');
    expect(slots).toHaveLength(1);
    expect(slots[0].game.day).toBe(20);
    expect(()=>importSave(JSON.stringify(game))).toThrow('ironman');
  });

  it('rejects invalid numbers and incomplete or incompatible data',()=>{
    const game=createGame(defaultSetup);
    expect(()=>validateGame({...game,version:19})).toThrow('save-invalid');
    expect(()=>validateGame({...game,cohorts:[1,2]})).toThrow('save-invalid');
    expect(()=>validateGame({...game,flight:{...game.flight,speed:Infinity}})).toThrow('save-invalid');
    expect(()=>validateGame({...game,stores:{...game.stores,food:-8}})).toThrow('save-invalid');
  });
});
