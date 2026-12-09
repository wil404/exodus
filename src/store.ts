import { create } from 'zustand';
import { advance, execute, PAUSES } from './engine/simulation';
import type { Command, Rate } from './engine/simulation';
import { createGame } from './engine/state';
import type { Setup } from './engine/preparation';
import type { Game, PauseKind } from './engine/state';
import type { Language } from './engine/catalog';
import { saveGame, validateGame } from './storage';

export type Settings = {language:Language;animation:boolean;tutorial:boolean;pauses:PauseKind[];music:number;interface:number;alerts:number;ambience:number};
const defaults:Settings={language:'ru',animation:true,tutorial:true,pauses:[...PAUSES],music:18,interface:28,alerts:38,ambience:19};
function settings():Settings {
  try {
    const saved=JSON.parse(localStorage.getItem('exodus-settings')??'{}') as Partial<Settings>;
    const previous=saved.pauses as string[]|undefined;
    const pauses=Array.isArray(previous)?PAUSES.filter(p=>previous.includes(p)||p==='survey'&&previous.includes('research')):defaults.pauses;
    return {...defaults,...saved,pauses};
  } catch { return defaults; }
}
type State={
  game:Game|null;rate:Rate;settings:Settings;error:string;notice:string;
  start:(s:Setup)=>void;load:(g:Game)=>void;setRate:(r:Rate)=>void;step:(days:number)=>void;dispatch:(command:Command)=>void;
  configure:(setting:Partial<Settings>)=>void;setError:(error:string)=>void;setNotice:(notice:string)=>void;
};
export const useGame=create<State>((set,get)=>({
  game:null,rate:0,settings:settings(),error:'',notice:'',
  start:s=>{
    try {
      const game=createGame(s);
      set({game,rate:0,error:'',notice:''});
      void saveGame(game).catch(()=>set({error:'storage'}));
    } catch { set({error:'setup'}); }
  },
  load:g=>{
    try { set({game:validateGame(g),rate:0,error:'',notice:''}); }
    catch { set({error:'save'}); }
  },
  setRate:rate=>set({rate}),
  step:days=>{
    const {game,settings}=get();
    if(!game||game.event||game.campaign.closed) return;
    const next=advance(game,days,settings.pauses);
    const stop=next.outcome==='defeat'||next.campaign.closed||!next.event&&!!next.pause&&settings.pauses.includes(next.pause);
    set(stop?{game:next,rate:0}:{game:next});
    if(game.setup.difficulty===4||Math.floor(game.day/90)!==Math.floor(next.day/90)||game.outcome!==next.outcome) {
      void saveGame(next).catch(()=>set({error:'storage'}));
    }
  },
  dispatch:command=>{
    const game=get().game;
    if(!game) return;
    const result=execute(game,command);
    set({game:result.game,error:result.error??'',notice:result.error?'':'ordered'});
    if(!result.error&&(game.setup.difficulty===4||command.type==='resolve')) void saveGame(result.game).catch(()=>set({error:'storage'}));
  },
  configure:patch=>{
    const updated={...get().settings,...patch};
    set({settings:updated});
    try { localStorage.setItem('exodus-settings',JSON.stringify(updated)); } catch { set({error:'storage'}); }
  },
  setError:error=>set({error}),
  setNotice:notice=>set({notice}),
}));
