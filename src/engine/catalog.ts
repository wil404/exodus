import stars from '../data/stars.json';
import ships from '../data/ships.json';

export type Language = 'ru' | 'en';
export type Pair = readonly [string, string];
export type Vector = [number, number, number];
export const DAY = 86400;
export const YEAR = 365.25 * DAY;
export const C = 299792458;
export const LY = C * YEAR;
export const AU = 149597870700;
export const EXHAUST = 0.195 * C;
export const MASS_PER_CHARGE = 1000;
export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));
export const norm = (v: Vector) => Math.hypot(...v);
export const difference = (a: Vector, b: Vector): Vector => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
export const plus = (a: Vector, b: Vector, scale = 1): Vector => [a[0]+b[0]*scale, a[1]+b[1]*scale, a[2]+b[2]*scale];
export const unit = (v: Vector): Vector => {
  const size = norm(v);
  return size ? [v[0]/size,v[1]/size,v[2]/size] : [0,0,0];
};
export const STARS = (stars as [string,string,string,number,number,number,string][]).map(([id,ru,en,ra,dec,ly,spectral]) => {
  const a = ra * Math.PI / 12;
  const d = dec * Math.PI / 180;
  const r = ly * LY;
  const position: Vector = [r*Math.cos(d)*Math.cos(a),r*Math.cos(d)*Math.sin(a),r*Math.sin(d)];
  return {id,name:[ru,en] as Pair,ly,spectral,position};
});

export type Ship = Omit<typeof ships[number], 'description'> & {description: Pair};
export const SHIPS:Ship[] = ships.map(ship=>({...ship,description:[ship.description[0],ship.description[1]]}));
export const STORES = {energy: ['Энергия','Energy'], food: ['Еда','Food']} satisfies Record<string, Pair>;
export type Supply = keyof typeof STORES;
export type Stores = Record<Supply, number>;
export const SUPPLIES: Supply[] = ['energy','food'];

export const SPONSORS = [
  {name:['Правительство Земли','Earth government'],budget:10,trust:5,idea:6,knowledge:0,energy:.94,food:.89,government:1},
  {name:['Архивный консорциум','Archive consortium'],budget:6,trust:2,idea:0,knowledge:9,energy:.91,food:.87,government:3},
  {name:['Мегакорпорация','Megacorporation'],budget:23,trust:-7,idea:-3,knowledge:1,energy:.99,food:.86,government:4},
  {name:['Коалиция государств','Coalition of states'],budget:14,trust:1,idea:3,knowledge:2,energy:.93,food:.95,government:5},
  {name:['Движение колонистов','Colonist movement'],budget:3,trust:10,idea:5,knowledge:-4,energy:.90,food:.92,government:2},
] satisfies {name:Pair;budget:number;trust:number;idea:number;knowledge:number;energy:number;food:number;government:number}[];

export const DIFFICULTIES = [
  {name:['Сюжетный','Story'] as Pair,risk:.55,trust:10,consumption:.78},
  {name:['Стандартный','Standard'] as Pair,risk:1,trust:0,consumption:1},
  {name:['Реалистичный','Realistic'] as Pair,risk:1.15,trust:-4,consumption:1.33},
  {name:['Суровый','Harsh'] as Pair,risk:1.39,trust:-9,consumption:1.70},
  {name:['Без права на ошибку','Ironman'] as Pair,risk:1.70,trust:-13,consumption:2.16},
];

export const SCENARIOS = {
  colony: {name:['Колониальная экспедиция','Colonial expedition'],description:['Земля снарядила корабль основать постоянное поселение. Людей объединяет цель, но со временем они начнут по-разному понимать своё обязательство.','Earth sent a ship to establish a permanent settlement. The crew starts united, but its understanding of the mission will diverge.'],idea:79,knowledge:75,gene:5,trust:70,hull:1,food:1,energy:1},
  exodus: {name:['Побег заключённых','Prison escape'],description:['Беглецы захватили корабль конвоя и стартовали до завершения погрузки. В трюме 68% еды, а запас энергии заполнен на 91%.','Fugitives took a convoy ship and launched before loading was complete. The hold has 68% food and the energy reserve is 91% full.'],idea:65,knowledge:66,gene:8,trust:63,hull:.93,food:.68,energy:.91},
  archive: {name:['Катастрофа','Catastrophe'],description:['Земля уничтожена. Уцелевшие ковчеги разошлись в разные стороны, и ваш корабль может встретить один из них.','Earth has been destroyed. The surviving arks scattered, and your ship may meet one of them.'],idea:74,knowledge:88,gene:6,trust:67,hull:.88,food:1,energy:1},
} satisfies Record<string,{name:Pair;description:Pair;idea:number;knowledge:number;gene:number;trust:number;hull:number;food:number;energy:number}>;
export type Scenario = keyof typeof SCENARIOS;

export const MODIFIERS = [
  {id:'unlimitedSupplies',name:['Бесконечные запасы','Unlimited supplies'],description:['Энергия и еда корабля и поселений остаются на максимуме. Корпус по-прежнему получает повреждения.','Ship and settlement energy and food stay full. The hull can still take damage.']},
  {id:'quietTransit',name:['Щадящая эксплуатация','Conservative operation'],description:['Ежедневный износ корпуса уменьшается на 17%. Сюжетные повреждения сохраняются.','Daily hull wear drops by 17%. Story damage still applies.']},
] as const;
export type Modifier = typeof MODIFIERS[number]['id'];

export const CARGO = [
  {id:'charge',name:['Энергоячейки','Energy cells'],cost:12,slots:2,max:4},
  {id:'food',name:['Сухие пайки','Shelf-stable rations'],cost:8,slots:1,max:4},
  {id:'reinforcement',name:['Усиление корпуса','Hull plating'],cost:15,slots:2,max:3},
  {id:'probes',name:['Разведывательные зонды','Survey probes'],cost:6,slots:1,max:3},
  {id:'landers',name:['Посадочный аппарат','Lander'],cost:14,slots:2,max:3},
  {id:'habitatKit',name:['Комплект высадки','Settlement kit'],cost:9,slots:2,max:3},
  {id:'archive',name:['Учебный архив','Teaching archive'],cost:9,slots:1,max:3},
] as const satisfies readonly {id:string;name:readonly [string,string];cost:number;slots:number;max:number}[];
export type CargoId = typeof CARGO[number]['id'];

export const ROLES: Pair[] = [
  ['Капитан','Captain'],['Вахта мостика','Bridge watch'],['Инженерная вахта','Engineering watch'],['Лазарет','Infirmary'],
  ['Хранители архива','Archive stewards'],['Дежурная вахта','Duty watch'],['Навигационная вахта','Navigation watch'],
  ['Грузовая вахта','Cargo watch'],['Жилая вахта','Habitat watch'],['Группа высадки','Landing group'],
  ['Гражданские делегаты','Civil delegates'],['Наставники','Instructors'],
];

export const GOVERNMENTS = [
  {name:['Военное командование','Military command'],method:'command',term:15,assembly:false},
  {name:['Земной мандат','Earth mandate'],method:'earth',term:12,assembly:false},
  {name:['Представительная демократия','Representative democracy'],method:'crew',term:8,assembly:true},
  {name:['Совет специалистов','Council of specialists'],method:'council',term:10,assembly:true},
  {name:['Корпоративная олигархия','Corporate oligarchy'],method:'council',term:10,assembly:false},
  {name:['Коллегиальное управление','Collective governance'],method:'council',term:8,assembly:true},
  {name:['Конституционная республика','Constitutional republic'],method:'crew',term:7,assembly:true},
  {name:['Наследственная монархия','Hereditary monarchy'],method:'dynasty',term:100,assembly:false},
] as const satisfies readonly {name:readonly [string,string];method:string;term:number;assembly:boolean}[];
export type MandateMethod = typeof GOVERNMENTS[number]['method'];
export const MANDATE_NAMES: Record<MandateMethod,Pair> = {
  dynasty:['Наследование или совет домов','Inheritance or council of houses'],
  command:['Решение командных вахт','Command watch decision'],
  earth:['Назначение с Земли','Appointment from Earth'],
  crew:['Голосование экипажа','Crew election'],
  council:['Голосование совета','Council election'],
};

export const seeded = (state: number) => {
  let x = state >>> 0 || 0x997a593f;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  return (x >>> 0);
};
export const hash = (value: string) => {
  let seed = 2166136261;
  for (const char of value) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  return seed >>> 0;
};
