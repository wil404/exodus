import text from './data/messages.json';
import type { Pair } from './engine/catalog';

export function message(key:keyof typeof text,value?:string|Pair):Pair {
  const [ru,en]=text[key];
  if(value===undefined) return [ru,en];
  return [ru.replace('{value}',()=>typeof value==='string'?value:value[0]),en.replace('{value}',()=>typeof value==='string'?value:value[1])];
}
