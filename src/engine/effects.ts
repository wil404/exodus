export type EffectKey = 'energy'|'food'|'hull'|'idea'|'knowledge'|'gene'|'trust'|'casualties'|'wake'|'speed'|'colony'|'review'|'influence';
export type Effect = Partial<Record<EffectKey,number>>;
export const EFFECT_KEYS: readonly EffectKey[] = ['energy','food','hull','idea','knowledge','gene','trust','casualties','wake','speed','colony','review','influence'];

// Convert the units of archived decisions and events from the first save format.
export function legacyEffect(old:Record<string,unknown>):Effect {
  const values:Effect={};
  const add=(key:EffectKey,n:number)=>{if(n) values[key]=(values[key]??0)+n;};
  for(const [key,n] of Object.entries(old)) {
    if(typeof n!=='number'||!Number.isFinite(n)) continue;
    switch(key) {
      case 'food': case 'trust': case 'colony': case 'wake': add(key,n);break;
      case 'fuel': case 'propellant': add('energy',n/1000);break;
      case 'metal': case 'parts': case 'electronics': case 'polymer': case 'chemicals': case 'water': case 'oxygen': case 'medicine':
        add('energy',n*2);break;
      case 'biomass': case 'waste': add('food',n*.6);break;
      case 'data': add('knowledge',n*.22);break;
      case 'education': add('knowledge',n);break;
      case 'genes': add('gene',-n*.15);break;
      case 'morale': add('idea',n*.65);add('trust',n*.22);break;
      case 'autonomy': add('idea',-n*.65);break;
      case 'crime': case 'radical': add('trust',-n*.58);break;
      case 'integrity': case 'reactor': add('hull',n);break;
      case 'sick':
        if(n>0) add('casualties',n*.2);
        else add('idea',-n*85);
        break;
      case 'speedLimit': add('speed',n);break;
    }
  }
  for(const key of EFFECT_KEYS) {
    if(values[key]===undefined) continue;
    values[key]=Math.round(values[key]*100000)/100000;
    if(!values[key]) delete values[key];
  }
  return values;
}
