import { useState } from 'react';
import { BONUS_LABELS, MONTHLY_BONUSES, SKILLS, SPECIALTIES, TRAITS, chooseName } from '../engine/captains';
import type { Bonus, Bonuses } from '../engine/captains';
import { DIFFICULTIES, GOVERNMENTS, MANDATE_NAMES, MODIFIERS, SCENARIOS, SHIPS, SPONSORS, STARS } from '../engine/catalog';
import type { Scenario, Ship } from '../engine/catalog';
import { defaultSetup, manifest, setupValid } from '../engine/preparation';
import type { Setup } from '../engine/preparation';
import { ShipArt } from './ShipArt';
import { PAST, PRESETS } from '../engine/campaign';
import { number, percentage, signed } from './text';
import { Panel, Stat, useText } from './widgets';

const shipNames=['Asteria','Peregrine','Far Horizon','Meridian','Argo','Eventide','Polaris','Calypso','Long Dawn','Resolute','Kestrel','Vesper','North Star','Sundiver','Astra'];
const draw=()=>crypto.getRandomValues(new Uint32Array(1))[0];
function randomShip(current:string) {
  const available=shipNames.filter(x=>x!==current);
  return available[draw()%available.length];
}
function randomSeed(current:string) {
  const block=(n:number)=>n.toString(36).toUpperCase().padStart(7,'0');
  const generated='EXO-'+block(draw())+'-'+block(draw());
  return generated===current?generated+'-A':generated;
}

export function PerkEffects({effects}:{effects:Bonuses}) {
  const {t,l}=useText();
  const reversed:Bonus[]=['food','upkeep','wear','casualties','gene'];
  return <ul className="perk-effects">{(Object.entries(effects) as [Bonus,number][]).map(([key,value])=>{
    const point=key==='vote'||MONTHLY_BONUSES.includes(key);
    const delta=point?value:value*100;
    const gain=reversed.includes(key)?value<0:value>0;
    return <li className={gain?'positive':'warning'} key={key}>{l(BONUS_LABELS[key])} {signed(delta,point&&key!=='vote'?3:1)}{point?' '+t('п.','pts'):'%'}{MONTHLY_BONUSES.includes(key)?' / '+t('мес.','mo'):''}</li>;
  })}</ul>;
}

function CaptainStep({s,onChange}:{s:Setup;onChange:(p:Partial<Setup>)=>void}) {
  const {t,l,language}=useText();
  const custom=s.captainStory==='custom';
  const profile=s.captain;
  const setName=(part:'first'|'last',name:string)=>onChange({captain:{...profile,[part]:name}});
  const past=PAST.find(p=>p.id===s.captainPast)??PAST[0];
  const choose=(selection:typeof PAST[number],vow:string)=>onChange({captainPast:selection.id,captainVow:vow,captain:{
    ...profile,specialty:selection.specialty,skills:[selection.skill,vow==='crew'?'teaching':'rationing'],traits:[selection.trait],
  }});
  return <div className="panel-body setup-stack">
    <div className="perk-grid">{PRESETS.map(p=><button type="button" className={'perk-choice '+(s.captainStory===p.id?'active':'')} aria-pressed={s.captainStory===p.id}
      key={p.id} onClick={()=>onChange({captainStory:p.id,captain:structuredClone(p.profile)})}>
      <strong>{p.profile.first} {p.profile.last}</strong><span>{l(SPECIALTIES[p.profile.specialty].name)}</span><span>{l(p.hook)}</span>
    </button>)}</div>
    <div><button type="button" aria-pressed={custom} className={custom?'active':''} onClick={()=>onChange({captainStory:'custom',captainPast:past.id,captainVow:'crew',
      captain:{...profile,specialty:past.specialty,skills:[past.skill,'teaching'],traits:[past.trait]}})}>{t('Создать своего капитана','Create a captain')}</button></div>
    {custom&&<>
      <div className="form-grid">{(['first','last'] as const).map((part,i)=><div className="roll-field" key={part}>
        <label>{i?t('Фамилия','Last name'):t('Имя','First name')}<input maxLength={36} value={profile[part]} onChange={e=>setName(part,e.target.value)}/></label>
        <button type="button" aria-label={i?t('Случайная фамилия','Random last name'):t('Случайное имя','Random first name')}
          onClick={()=>setName(part,chooseName(profile.gender,part,language,draw(),profile[part]))}>⚄</button>
      </div>)}</div>
      <fieldset className="setup-choices"><legend>{t('Что вы сделали до старта?','What did you do before launch?')}</legend>
        <div className="perk-grid">{PAST.map(p=><button type="button" key={p.id} aria-pressed={past.id===p.id} className={'perk-choice '+(past.id===p.id?'active':'')}
          onClick={()=>choose(p,s.captainVow??'crew')}><strong>{l(p.name)}</strong><span>{l(p.description)}</span></button>)}</div>
      </fieldset>
      <fieldset className="setup-choices"><legend>{t('Что вы пообещали перед стартом?','What did you promise before launch?')}</legend>
        <div className="inline wrap"><button type="button" aria-pressed={s.captainVow==='crew'} onClick={()=>choose(past,'crew')}>{t('Выслушать тех, кого не слышали','Hear those left out')}</button>
          <button type="button" aria-pressed={s.captainVow==='mission'} onClick={()=>choose(past,'mission')}>{t('Довести миссию до конца','See the mission through')}</button></div>
      </fieldset>
    </>}
    <div className="perk-grid">
      {[SPECIALTIES[profile.specialty],...SKILLS.filter(p=>profile.skills.includes(p.id)),...TRAITS.filter(p=>profile.traits.includes(p.id))].map(p=>
        <div className="setup-inset" key={p.id}><strong>{l(p.name)}</strong><PerkEffects effects={p.effects}/></div>)}
    </div>
  </div>;
}

function RouteStep({s,ship,onChange}:{s:Setup;ship:Ship;onChange:(p:Partial<Setup>)=>void}) {
  const {t,l}=useText();
  const sponsor=SPONSORS[s.sponsor];
  const government=GOVERNMENTS[s.scenario==='archive'&&sponsor.government===1?5:sponsor.government];
  const scenario=SCENARIOS[s.scenario];
  return <div className="panel-body setup-stack">
    <div className="form-grid">
      <div className="roll-field"><label>{t('Название корабля','Ship name')}<input maxLength={40} value={s.name} onChange={e=>onChange({name:e.target.value})}/></label>
        <button type="button" aria-label={t('Случайное название корабля','Random ship name')} title={t('Случайное название корабля','Random ship name')} onClick={()=>onChange({name:randomShip(s.name)})}>⚄</button></div>
      <label>{t('Пункт назначения','Destination')}<select value={s.target} onChange={e=>onChange({target:e.target.value})}>{STARS.filter(x=>x.id!=='sol').map(x=><option key={x.id} value={x.id}>{l(x.name)} · {number(x.ly,2)} ly</option>)}</select></label>
    </div>
    <div className="ship-choices">{SHIPS.map(x=><button type="button" key={x.id} aria-pressed={s.ship===x.id} className={s.ship===x.id?'active':''} onClick={()=>onChange({ship:x.id})}><strong>{x.name}</strong><span>{number(x.capacity)} {t('чел.','people')}</span></button>)}</div>
    <div className="ship-showcase">
      <ShipArt ship={ship} label={t('Схема класса ','Blueprint for ')+ship.name}/>
      <div className="ship-showcase-info"><h3>{ship.name}</h3><p>{l(ship.description)}</p>
        <div className="stats-grid">
          <Stat label={t('Стойкость обшивки','Hull rating')} value={number(ship.hull)}/>
          <Stat label={t('Энергия на старте','Starting energy')} value={percentage(manifest(s,ship).stores.energy,manifest(s,ship).limits.energy)}/>
          <Stat label={t('Грузовые места','Cargo slots')} value={ship.cargo}/>
          <Stat label={t('Криокапсулы','Cryopods')} value={number(ship.cryo)}/>
          <Stat label={t('Еда на старте','Starting food')} value={percentage(manifest(s,ship).stores.food,manifest(s,ship).limits.food)}/>
          <Stat label={t('Крейсерская скорость','Cruise velocity')} value={number(ship.cruise*100,1)+'% c'}/>
        </div>
      </div>
    </div>
    <div className="form-grid">
      <div className="setup-inset"><label>{t('Организатор','Sponsor')}<select value={s.sponsor} onChange={e=>onChange({sponsor:Number(e.target.value)})}>{SPONSORS.map((x,i)=><option key={i} value={i}>{l(x.name)}</option>)}</select></label>
        <ul className="perk-effects">
          <li>{t('Стартовое доверие','Starting trust')} {signed(sponsor.trust)} · {t('Идея','Ideology')} {signed(sponsor.idea)} · {t('Знание','Knowledge')} {signed(sponsor.knowledge)}</li>
        </ul>
        <p>{l(government.name)} · {l(MANDATE_NAMES[government.method])}</p>
      </div>
      <div className="setup-inset"><label>{t('Сценарий экспедиции','Expedition scenario')}<select value={s.scenario} onChange={e=>onChange({scenario:e.target.value as Scenario})}>{Object.entries(SCENARIOS).map(([id,value])=><option key={id} value={id}>{l(value.name)}</option>)}</select></label>
        <p>{l(scenario.description)}</p>
        <ul className="perk-effects">
          <li>{t('До поправок организатора','Before sponsor adjustments')} · {t('Идея','Ideology')} {scenario.idea} · {t('Знание','Knowledge')} {scenario.knowledge} · {t('Ген','Gene')} {scenario.gene}</li>
          {(scenario.food!==1||scenario.hull!==1||scenario.energy!==1)&&<li>{t('Энергия','Energy')} {number(scenario.energy*100)}% · {t('Еда','Food')} {number(scenario.food*100)}% · {t('Корпус','Hull')} {number(scenario.hull*100)}%</li>}
        </ul>
      </div>
      <label>{t('Сложность','Difficulty')}<select value={s.difficulty} onChange={e=>onChange({difficulty:Number(e.target.value)})}>{DIFFICULTIES.map((x,i)=><option key={i} value={i}>{l(x.name)}</option>)}</select><small>{t('Расход еды и энергии','Food and energy use')} ×{DIFFICULTIES[s.difficulty].consumption} · {t('Износ','Wear')} ×{DIFFICULTIES[s.difficulty].risk}</small></label>
    </div>
    <fieldset className="setup-choices">
      <legend>{t('Модификаторы экспедиции','Expedition modifiers')}</legend>
      <div className="modifier-grid">{MODIFIERS.map(modifier=><label key={modifier.id} className="modifier">
        <input type="checkbox" checked={s.modifiers.includes(modifier.id)} onChange={e=>onChange({modifiers:e.target.checked?
          [...s.modifiers,modifier.id]:s.modifiers.filter(id=>id!==modifier.id)})}/>
        <span><strong>{l(modifier.name)}</strong><small>{l(modifier.description)}</small></span>
      </label>)}</div>
    </fieldset>
    <div className="roll-field"><label>{t('Код экспедиции','Expedition seed')}<input maxLength={80} value={s.seed} onChange={e=>onChange({seed:e.target.value})}/></label>
      <button type="button" aria-label={t('Случайный код экспедиции','Random expedition seed')} title={t('Случайный код экспедиции','Random expedition seed')} onClick={()=>onChange({seed:randomSeed(s.seed)})}>⚄</button>
    </div>
  </div>;
}

function ManifestStep({s,ship}:{s:Setup;ship:Ship}) {
  const {t}=useText();
  const cargo=manifest(s,ship);
  return <div className="panel-body">
    <div className="stats-grid">
      <Stat label={t('Всего на борту','Total aboard')} value={number(ship.capacity)}/>
      <Stat label={t('Дежурный экипаж','Duty crew')} value={number(cargo.crew)}/>
      <Stat label={t('Бодрствующие пассажиры','Awake passengers')} value={number(cargo.passengers)}/>
      <Stat label={t('Пассажиры в криосне','Passengers in cryosleep')} value={number(cargo.cryo)}/>
      <Stat label={t('Зонды','Probes')} value={cargo.probes}/>
      <Stat label={t('Посадочные аппараты','Landers')} value={cargo.landers}/>
      <Stat label={t('Комплекты высадки','Settlement kits')} value={cargo.kit}/>
    </div>
    <p>{t('Состав определяет класс корабля. Заполнение энергии и еды зависит от обстоятельств старта.','The ship class determines the manifest. Departure circumstances determine the starting charge and food reserve.')}</p>
  </div>;
}

export function Preparation({onLaunch,onBack}:{onLaunch:(s:Setup)=>void;onBack:()=>void}) {
  const {t,l}=useText();
  const [s,set]=useState<Setup>(()=>structuredClone(defaultSetup));
  const [step,stage]=useState(0);
  const ship=SHIPS.find(x=>x.id===s.ship)!;
  const destination=STARS.find(x=>x.id===s.target)!;
  const cargo=manifest(s,ship);
  const stages=[t('Капитан','Captain'),t('Корабль и маршрут','Ship & route'),t('Манифест','Manifest')];
  const patch=(p:Partial<Setup>)=>set(prev=>({...prev,...p}));
  const changeStage=(index:number)=>{stage(index);window.scrollTo(0,0);};
  return <main className="page preparation">
    <div className="page-title"><div><div className="eyebrow">{t('Старт экспедиции','Expedition launch')}</div><h1>{t('Подготовка миссии','Mission preparation')}</h1></div><button onClick={onBack}>{t('Главное меню','Main menu')}</button></div>
    <div className="steps">{stages.map((name,i)=><button key={name} onClick={()=>changeStage(i)} className={i===step?'active':''} aria-current={i===step?'step':undefined}><span>0{i+1}</span> {name}</button>)}</div>
    <div className="prep-grid">
      <Panel title={stages[step]} className="prep-form">
        {step===0&&<CaptainStep s={s} onChange={patch}/>}
        {step===1&&<RouteStep s={s} onChange={patch} ship={ship}/>}
        {step===2&&<ManifestStep s={s} ship={ship}/>}
        <div className="form-actions"><button onClick={()=>step===0?onBack():changeStage(step-1)}>{t('Назад','Back')}</button>
          {step<2?<button className="primary" onClick={()=>changeStage(step+1)}>{t('Далее','Next')} →</button>:
            <button className="primary" disabled={!setupValid(s)} onClick={()=>onLaunch(s)}>{t('Запустить экспедицию','Launch expedition')} →</button>}</div>
        {step===2&&!setupValid(s)&&<p className="panel-body warning">{t('Для старта проверьте имя капитана и название корабля.','Before launch, review the captain and ship names.')}</p>}
      </Panel>
      <aside className="panel prep-summary">
        <div className="eyebrow">{t('Ведомость запуска','Launch manifest')}</div><h2>{s.name||ship.name}</h2>
        <Stat label={t('Класс','Class')} value={ship.name}/>
        <Stat label={t('Цель','Destination')} value={l(destination.name)}/>
        <Stat label={t('Сценарий','Scenario')} value={l(SCENARIOS[s.scenario].name)}/>
        <Stat label={t('Энергия на старте','Starting energy')} value={percentage(cargo.stores.energy,cargo.limits.energy)}/>
        <Stat label={t('Еда на старте','Starting food')} value={percentage(cargo.stores.food,cargo.limits.food)}/>
        <Stat label={t('Прочность корпуса','Hull integrity')} value={percentage(cargo.hull,cargo.hullMax)}/>
      </aside>
    </div>
  </main>;
}
