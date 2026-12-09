import { seeded } from './catalog';
import type { Language, Pair } from './catalog';

export const GENDERS = {
  unspecified:['Не указан','Unspecified'],
  female:['Женский','Female'],
  male:['Мужской','Male'],
} satisfies Record<string,Pair>;
export type Gender = keyof typeof GENDERS;

export const BONUS_LABELS = {
  food: ['Расход еды','Food use'], upkeep: ['Расход энергии на борту','Onboard energy use'],
  wear: ['Износ корпуса','Hull wear'],
  thrust: ['Доступная тяга','Available thrust'], survey: ['Темп разведки','Survey speed'],
  casualties: ['Потери в медицинских событиях','Casualties in medical events'],
  idea: ['Идея','Ideology'], knowledge: ['Знание','Knowledge'], gene: ['Ген','Gene'],
  trust: ['Доверие','Trust'], vote: ['Поддержка предложений капитана','Support for captain’s proposals'],
} satisfies Record<string,Pair>;
export type Bonus = keyof typeof BONUS_LABELS;
export type Bonuses = Partial<Record<Bonus,number>>;
export const MONTHLY_BONUSES: readonly Bonus[] = ['idea','knowledge','gene','trust'];

type Perk = {id:string;name:Pair;description:Pair;effects:Bonuses};
export const SPECIALTIES: Perk[] = [
  {id:'officer',name:['Штабной офицер','Command officer'],description:['Доступен временный комендантский режим при заговоре и нейтральное наблюдение при споре о сменах.','A temporary command watch is available during a conspiracy, and neutral observation is available in a shift dispute.'],effects:{idea:.16,trust:-.15}},
  {id:'engineer',name:['Инженер','Engineer'],description:['Заранее разгружает уставшие конструкции.','Relieves fatigued structures before they fail.'],effects:{wear:-.16,upkeep:.08}},
  {id:'archivist',name:['Хранитель знаний','Archivist'],description:['Сверяет корабельные измерения с архивом и помогает экипажу сохранять навыки.','Cross-checks onboard observations with the archive and helps preserve skills.'],effects:{knowledge:.20,food:.07}},
  {id:'diplomat',name:['Дипломат','Diplomat'],description:['Может созвать переговоры с делегатами и найти компромисс по хартии.','Can convene negotiations with delegates and broker a charter compromise.'],effects:{trust:.18,idea:-.08,vote:7}},
  {id:'quartermaster',name:['Снабженец','Quartermaster'],description:['Может сверить манифест с цифровым журналом при недостаче.','Can reconcile cargo against the digital ledger when stock goes missing.'],effects:{food:-.12,vote:-5}},
  {id:'organizer',name:['Координатор общин','Community organizer'],description:['Может провести контролируемое пробуждение в кризисе криосна.','Can coordinate a controlled awakening in a cryogenic crisis.'],effects:{gene:-.07,trust:.09,upkeep:.06}},
  {id:'navigator',name:['Пилот-навигатор','Navigator'],description:['Доступен уточнённый манёвр при входе в пылевую дорожку.','Can run a refined approach to a dust crossing.'],effects:{thrust:.12,wear:.14}},
];

export const SKILLS: Perk[] = [
  {id:'maintenance',name:['Обслуживание','Maintenance'],description:['Отсрочивает износ обшивки.','Delays hull wear.'],effects:{wear:-.12}},
  {id:'rationing',name:['Управление пайками','Ration planning'],description:['Уменьшает потери еды при распределении запасов.','Cuts food losses when stores are distributed.'],effects:{food:-.08}},
  {id:'mediation',name:['Переговоры','Mediation'],description:['Открывает переговоры во время петиции экипажа или переворота.','Unlocks negotiations during a crew petition or mutiny.'],effects:{vote:6,trust:.06}},
  {id:'teaching',name:['Наставничество','Teaching'],description:['Удерживает знания во время смены поколений.','Preserves knowledge through generational turnover.'],effects:{knowledge:.17}},
  {id:'census',name:['Работа с переписью','Census keeping'],description:['Снижает рост риска близкородственных связей.','Slows the growth of close-kin risk.'],effects:{gene:-.055}},
  {id:'scouting',name:['Орбитальная разведка','Orbital scouting'],description:['Ускоряет этапы обследования планет.','Speeds up planetary survey stages.'],effects:{survey:.18}},
  {id:'firstAid',name:['Первая помощь','First response'],description:['Снижает потери при болезнях и травмах в событиях.','Reduces losses from illness and injuries in events.'],effects:{casualties:-.24}},
];

export const TRAITS: (Perk & {negative?:boolean})[] = [
  {id:'pragmatic',name:['Практичный','Pragmatic'],description:['Избегает потерь при распределении припасов.','Avoids waste when allocating provisions.'],effects:{food:-.04}},
  {id:'diligent',name:['Обстоятельный','Diligent'],description:['Придаёт значение регулярному осмотру корпуса.','Prioritizes routine hull checks.'],effects:{wear:-.13}},
  {id:'resolute',name:['Целеустремлённый','Resolute'],description:['Не даёт людям забыть, почему они отправились к звёздам.','Keeps the reason for the voyage in view.'],effects:{idea:.13}},
  {id:'empathetic',name:['Сочувствующий','Empathetic'],description:['Открывает примирительный вариант во время петиции экипажа.','Unlocks a conciliatory response during a crew petition.'],effects:{trust:.10,vote:3}},
  {id:'curious',name:['Любознательный','Curious'],description:['Поддерживает обмен знаниями и выделяет на это часть энергии.','Keeps knowledge circulating and devotes some energy to it.'],effects:{knowledge:.12,upkeep:.04}},
  {id:'cautious',name:['Осторожный','Cautious'],description:['Уменьшает нагрузки на корпус за счёт более медленных обследований.','Reduces hull strain at the cost of slower surveys.'],effects:{wear:-.12,survey:-.08}},
  {id:'hardline',name:['Жёсткий','Hardline'],description:['Открывает принудительное нормирование, изоляцию организаторов заговора и отстранение делегатов.','Unlocks mandatory rationing, isolating conspirators and removing delegates.'],effects:{idea:.10,trust:-.23},negative:true},
  {id:'impulsive',name:['Импульсивный','Impulsive'],description:['Торопит разведку и повышает нагрузку на корпус.','Rushes surveys and increases hull strain.'],effects:{survey:.10,wear:.22},negative:true},
  {id:'suspicious',name:['Подозрительный','Suspicious'],description:['Чаще вызывает сопротивление своим предложениям на голосованиях.','Faces greater opposition to proposals on the ballot.'],effects:{vote:-7,trust:-.08},negative:true},
  {id:'wasteful',name:['Расточительный','Wasteful'],description:['Чаще позволяет выдавать дополнительные пайки, быстро расходуя остатки.','Grants more surplus rations, using up reserves faster.'],effects:{food:.15,trust:.05},negative:true},
  {id:'dogmatic',name:['Догматичный','Dogmatic'],description:['Удерживает веру в миссию, но препятствует передаче новых знаний.','Keeps belief in the mission strong while hindering knowledge transfer.'],effects:{idea:.12,knowledge:-.17},negative:true},
  {id:'aloof',name:['Отстранённый','Aloof'],description:['Редко напрямую разговаривает с людьми и постепенно теряет доверие.','Seldom talks to people directly and gradually loses their trust.'],effects:{trust:-.16},negative:true},
];

export type CaptainProfile = {first:string;last:string;gender:Gender;age:number;specialty:number;skills:string[];traits:string[]};
export type Captain = CaptainProfile & {id:number;appointed:number};
export const TRAIT_LIMIT = 3;
export const SKILL_LIMIT = 2;

export function profileValid(p:CaptainProfile) {
  const validChoices=(choices:string[],pool:Perk[],max:number)=>Array.isArray(choices)&&choices.length<=max&&new Set(choices).size===choices.length&&choices.every(id=>pool.some(x=>x.id===id));
  return typeof p?.first==='string'&&p.first.trim().length>0&&p.first.length<=36&&typeof p.last==='string'&&p.last.trim().length>0&&p.last.length<=36&&
    Object.hasOwn(GENDERS,p.gender)&&Number.isFinite(p.age)&&p.age>=21&&p.age<=120&&Number.isInteger(p.specialty)&&!!SPECIALTIES[p.specialty]&&
    validChoices(p.skills,SKILLS,SKILL_LIMIT)&&validChoices(p.traits,TRAITS,TRAIT_LIMIT);
}
export const captainName = (profile:CaptainProfile) => [profile.first,profile.last].map(s=>s.trim()).join(' ');

export function captainBonuses(captain:CaptainProfile,acting=true):Bonuses {
  if(!acting) return {};
  const perks=[SPECIALTIES[captain.specialty],...SKILLS.filter(x=>captain.skills.includes(x.id)),...TRAITS.filter(x=>captain.traits.includes(x.id))];
  const result:Bonuses={};
  for(const entry of perks) {
    for(const [key,value] of Object.entries(entry.effects) as [Bonus,number][]) result[key]=(result[key]??0)+value;
  }
  return result;
}

const FIRST:Record<'female'|'male',Pair[]> = {
  female:[['Мира','Mira'],['Амара','Amara'],['Юки','Yuki'],['Лейла','Leyla'],['Надя','Nadia'],['Аника','Anika'],['Тания','Tania'],['Сальма','Salma'],['Элиза','Eliza'],['Линь','Linh'],['София','Sofia'],['Марта','Marta']],
  male:[['Илья','Ilya'],['Матео','Mateo'],['Рэн','Ren'],['Томаш','Tomasz'],['Малик','Malik'],['Ари','Ari'],['Халид','Khalid'],['Кофи','Kofi'],['Лукас','Lucas'],['Феликс','Felix'],['Антон','Anton'],['Хиро','Hiro']],
};
const LAST:Pair[]=[['Волков','Volkov'],['Окафор','Okafor'],['Танака','Tanaka'],['Кая','Kaya'],['Петров','Petrov'],['Рао','Rao'],['Йенсен','Jensen'],['Мансур','Mansour'],['Рохас','Rojas'],['Коста','Costa'],['Ковальски','Kowalski'],['Тран','Trần'],['Сато','Sato'],['Штайн','Stein'],['Менса','Mensah'],['Хаддад','Haddad']];

export function chooseName(gender:Gender,kind:'first'|'last',lang:Language,draw:number,current='') {
  const names=kind==='last'?LAST:gender==='unspecified'?[...FIRST.female,...FIRST.male]:FIRST[gender];
  const choices=names.filter(name=>!name.includes(current.trim())).map(name=>name[lang==='ru'?0:1]);
  return choices[draw%choices.length];
}

export function successor(seed:number,id:number,preferred?:number):CaptainProfile {
  const first=seeded(seed+id);
  const last=seeded(first);
  const talent=seeded(last);
  const gender:Gender=first%2===0?'female':'male';
  return {
    first:chooseName(gender,'first','en',first),last:chooseName(gender,'last','en',last),gender,
    age:31+talent%21,specialty:preferred??talent%SPECIALTIES.length,
    skills:[SKILLS[seeded(talent)%SKILLS.length].id],traits:[TRAITS[seeded(talent+id)%TRAITS.length].id],
  };
}
