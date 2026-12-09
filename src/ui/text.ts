import achievementData from '../data/achievements.json';
import type { Language, Pair } from '../engine/catalog';
import type { Phase } from '../engine/physics';
import type { PauseKind } from '../engine/state';

export const pair=(language:Language,value:Pair)=>value[language==='ru'?0:1];
export const translator=(language:Language)=>(ru:string,en:string)=>language==='ru'?ru:en;
export const date=(seconds:number,language:Language)=>new Intl.DateTimeFormat(language==='ru'?'ru-RU':'en-GB',{month:'short',day:'2-digit',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(2180,0,1)+seconds*1000));
export const number=(n:number,digits=0)=>n.toLocaleString('en-GB',{minimumFractionDigits:digits,maximumFractionDigits:digits});
export const percentage=(value:number,max:number)=>number(value/max*100,1)+'%';
export const signed=(n:number,digits=0)=>(n>0?'+':'')+number(n,digits);
export const PHASES:Record<Phase,Pair>={departure:['Выход из системы','Departure'],accelerating:['Ускорение','Acceleration'],cruise:['Крейсерский полёт','Cruise'],coast:['Дрейф','Coasting'],correction:['Коррекция курса','Course correction'],braking:['Перелёт','Transit'],approach:['Перелёт','Transit'],orbit:['На орбите','In orbit']};
export const PAUSE_LABELS:Record<PauseKind,Pair>={accident:['Аварии и события','Accidents and events'],message:['Важные сообщения','Priority messages'],survey:['Завершение разведки','Survey completion'],death:['Смерть капитана','Captain death'],shortage:['Дефицит запасов','Supply shortages'],arrival:['Прибытие и победа','Arrival and victory'],politics:['Политические кризисы','Political crises']};
export const WARNINGS:Record<string,Pair>={shortage:['Нехватка энергии или еды','Energy or food shortage'],food:['Мало еды','Low food reserve'],energy:['Мало энергии','Low energy reserve'],hull:['Критический износ корпуса','Critical hull wear'],politics:['Низкое доверие к капитану','Low confidence in the captain']};
export const CHANNELS:Record<string,Pair>={command:['Командование','Command'],engineering:['Корпус','Hull incidents'],medical:['Болезни и травмы','Illness and injury'],civil:['Жизнь экипажа','Crew life'],politics:['Политика','Politics'],space:['Космос','Space'],knowledge:['Знания','Knowledge'],stores:['Запасы','Supplies'],earth:['Земля','Earth'],colony:['Поселения','Settlements'],navigation:['Навигация','Navigation'],system:['Система','System']};
export const ERRORS:Record<string,Pair>={unavailable:['Приказ недоступен при текущих условиях.','Current conditions prevent this order.'],unsafe:['Энергии недостаточно для планируемого перелёта.','There is not enough energy for the planned voyage.'],resources:['Не хватает энергии или еды для этого приказа.','There is not enough energy or food for this order.'],ended:['Экспедиция завершена.','The expedition has ended.'],save:['Сохранение повреждено или несовместимо.','Save is damaged or incompatible.'],storage:['Не удалось обратиться к локальному хранилищу.','Local storage could not be accessed.'],setup:['Проверьте данные капитана и параметры экспедиции.','Review the captain and expedition details.']};
export const ACHIEVEMENTS=achievementData as unknown as {id:string;name:Pair;description:Pair;retired?:boolean}[];
export const REGIONS:Pair[]=[['Долина','Valley'],['Равнина','Plain'],['Горы','Mountains'],['Ледник','Glacier'],['Океан','Ocean'],['Пустыня','Desert'],['Плато','Plateau'],['Разлом','Rift']];
export const WORLD_TYPES:Pair[]=[['Каменистый мир','Rocky world'],['Океанический мир','Ocean world'],['Ледяной мир','Ice world'],['Пустынная планета','Desert planet'],['Газовый гигант','Gas giant'],['Безатмосферный мир','Airless world'],['Плотная атмосфера','Dense atmosphere'],['Раскалённый мир','Scorched world'],['Суперземля','Super-Earth']];
