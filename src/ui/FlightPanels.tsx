import { useMemo, useState } from 'react';
import { captainName } from '../engine/captains';
import { C, DAY, LY, ROLES, SCENARIOS, STARS, YEAR, difference, norm } from '../engine/catalog';
import { EVENT_BY_ID } from '../engine/content';
import type { Effect } from '../engine/effects';
import { aboardEffect, optionAvailable, optionUnlocked } from '../engine/events';
import { forecastRoute } from '../engine/simulation';
import { awake, isAtTarget, shipOf, starOf, unlimitedSupplies } from '../engine/state';
import type { Game } from '../engine/state';
import { dailyFood, upkeep } from '../engine/vessel';
import { download } from '../storage';
import { StarMap } from './Space';
import { ShipArt } from './ShipArt';
import { CHANNELS, PHASES, date, number, percentage, signed } from './text';
import { Meter, Order, Panel, Range, Stat, useText } from './widgets';

function EffectSummary({game,effect,delayed}:{game:Game;effect:Effect;delayed?:number}) {
  const {t}=useText();
  const e=aboardEffect(game,effect);
  const items:string[]=[];
  if(!unlimitedSupplies(game)) {
    if((e.energy??0)<0) items.push(t('Энергия','Energy')+' '+signed(100*e.energy!/game.limits.energy,2)+'%');
    if((e.food??0)<0) items.push(t('Еда','Food')+' '+signed(100*e.food!/game.limits.food,2)+'%');
  }
  if((e.hull??0)<0) items.push(t('Корпус','Hull')+' '+signed(100*e.hull!/game.hullMax,2)+'%');
  if(e.trust) items.push(t('Доверие','Trust')+' '+signed(e.trust,1));
  if(e.idea) items.push(t('Идея','Ideology')+' '+signed(e.idea,1));
  if(e.knowledge) items.push(t('Знание','Knowledge')+' '+signed(e.knowledge,1));
  if(e.gene) items.push(t('Ген','Gene')+' '+signed(e.gene,1));
  if(e.casualties) items.push(t('Потери','Casualties')+' ≈'+number(awake(game)*e.casualties,1));
  if(e.wake) items.push(t('Пробуждение','Wake')+' '+Math.round(game.cryo*e.wake));
  if(e.review) items.push(t('Пересмотр мандата','Mandate review'));
  if(e.influence) items.push(t('Влияние фракции','Faction influence')+' '+signed(e.influence));
  if(e.colony) items.push(t('Стабильность поселения','Settlement stability')+' '+signed(e.colony));
  if(e.speed) items.push(t('Крейсерская скорость','Cruise velocity')+' '+signed(e.speed*100,1)+'% c');
  if(delayed) items.push(t('Последствия через ','Consequences in ')+delayed+' d');
  return items.length>0?<small>{items.join(' · ')}</small>:null;
}

export function DecisionPanel({game}:{game:Game}) {
  const {t,l}=useText();
  const event=game.event?EVENT_BY_ID.get(game.event):undefined;
  if(!event) return null;
  return <Panel title={l(event.title)} kicker={t('Необходимо решение','Decision required')} className="event-panel">
    <p>{l(event.body)}</p>
    <div className="stack decision">{event.options.map((option,i)=>optionUnlocked(game,option)&&
      <Order key={i} command={{type:'resolve',index:i}} className="decision-choice" disabled={!optionAvailable(game,option)}>
        <strong>{l(option.label)}</strong>{option.note&&<small>{l(option.note)}</small>}<EffectSummary game={game} effect={option.effects} delayed={option.delay?.[0]}/>
      </Order>)}
      {!event.options.some(o=>optionAvailable(game,o))&&<Order command={{type:'resolve',index:-1}}>{t('Отложить решение','Defer decision')}</Order>}
    </div>
  </Panel>;
}

export function LogPanel({game,archive=false}:{game:Game;archive?:boolean}) {
  const {t,l,language}=useText();
  const [channel,setChannel]=useState('');
  const [query,setQuery]=useState('');
  const [year,setYear]=useState('');
  const [page,setPage]=useState(0);
  const rows=useMemo(()=>game.journal.filter(e=>{
    const term=query.trim().toLowerCase();
    return (!channel||channel===e.channel) && (!year||String(2180+Math.floor(e.day/365.25))===year)
      && (!term||[l(e.text),e.body?l(e.body):'',e.actor??''].join(' ').toLowerCase().includes(term));
  }).reverse(),[game.journal,channel,query,year,l]);
  const pages=Math.max(1,Math.ceil(rows.length/24));
  const index=Math.min(page,pages-1);
  return <>
    <Panel title={archive?t('Журнал экспедиции','Expedition log'):t('Командный канал','Command channel')}
      action={archive?<button onClick={()=>download('exodus-history.json',JSON.stringify(game.journal,null,2))}>{t('Экспорт JSON','Export JSON')}</button>:<span className="tag"><i className="status-dot"/> {t('В сети','Online')}</span>}>
      <div className="filter-bar">
        <select aria-label={t('Канал','Channel')} value={channel} onChange={e=>{setChannel(e.target.value);setPage(0);}}><option value="">{t('Все каналы','All channels')}</option>{Object.entries(CHANNELS).map(([id,title])=><option key={id} value={id}>{l(title)}</option>)}</select>
        <input aria-label={t('Поиск сообщений','Search messages')} placeholder={t('Поиск по тексту и отправителю','Search text and sender')} value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/>
        {archive&&<input aria-label={t('Год','Year')} placeholder={t('Год','Year')} inputMode="numeric" value={year} onChange={e=>{setYear(e.target.value);setPage(0);}}/>}
      </div>
      <div className="messages">
        {rows.slice(index*24,index*24+24).map(e=><article className={'message '+(e.critical?'message-alert':'')} key={e.id}>
          <div className="avatar" style={{'--avatar-h':((e.role+2)*29+168)%360} as React.CSSProperties}>{e.actor?e.actor.split(' ').map(x=>x[0]).slice(0,2).join(''):e.role===-1?'AU':'∴'}</div>
          <div><div className="message-author"><b>{e.actor??(e.role===-1?'AURORA':l(ROLES[e.role]))}</b><span>{e.role>=0?l(ROLES[e.role]):l(CHANNELS[e.channel]??CHANNELS.system)}</span></div>
          <h3>{l(e.text)}</h3>{e.body&&<p>{l(e.body)}</p>}</div><time>{date(e.day*DAY,language)}</time>
        </article>)}
        {!rows.length&&<p className="empty">{t('Нет сообщений по заданным условиям.','No messages match the filters.')}</p>}
      </div>
      {pages>1&&<div className="pager"><button disabled={index===0} onClick={()=>setPage(index-1)}>←</button><span>{index+1} / {pages}</span><button disabled={index+1===pages} onClick={()=>setPage(index+1)}>→</button></div>}
    </Panel>
  </>;
}

export function RoutePanel({game,selected,setSelected,expanded=false,onExpand}:{game:Game;selected:string;setSelected:(id:string)=>void;expanded?:boolean;onExpand:()=>void}) {
  const {t,l,language}=useText();
  const [query,setQuery]=useState('');
  const [desired,setDesired]=useState<number|null>(null);
  const ship=shipOf(game);
  const star=STARS.find(s=>s.id===selected)??starOf(game);
  const speed=desired??game.flight.desired/C*100;
  const plan=forecastRoute(game,star,speed/100*C);
  const docked=isAtTarget(game)&&star.id===game.flight.target;
  return <Panel title={t('Межзвёздная навигация','Interstellar navigation')} kicker={l(PHASES[game.flight.phase])} action={<button onClick={onExpand}>{expanded?t('Закрыть','Close'):t('Во весь экран','Full screen')}</button>} className="navigation-panel">
    <StarMap game={game} language={language} selected={star.id} onSelect={setSelected}/>
    <div className="panel-body">
      <div className="form-grid">
        <label>{t('Поиск назначения','Search destination')}<input value={query} onChange={e=>setQuery(e.target.value)}/></label>
        <label>{t('Выбранная система','Selected system')}<select value={star.id} onChange={e=>setSelected(e.target.value)}>{STARS.filter(s=>s.id===star.id||s.name.join(' ').toLowerCase().includes(query.toLowerCase())).map(s=><option value={s.id} key={s.id}>{l(s.name)} · {number(s.ly,2)} ly</option>)}</select></label>
      </div>
      <div className="stats-grid">
        <Stat label={t('До цели','Range')} value={number(plan.range/LY,3)+' ly'}/>
        <Stat label={t('Время до прибытия','Estimated transit')} value={docked?'—':number(plan.seconds/YEAR,1)+' y'}/>
        <Stat label={t('Энергия на манёвры','Maneuver energy')} value={docked?'—':unlimitedSupplies(game)?'∞':percentage(plan.need,game.limits.energy)}/>
        <Stat label={t('Прогноз остатка при прибытии','Estimated arrival reserve')} value={docked?'—':unlimitedSupplies(game)?'∞':percentage(plan.arrivalReserve,game.limits.energy)}/>
        <Stat label={t('Тяга','Thrust')} value={number(game.flight.thrust/1e6,2)+' MN'}/>
      </div>
      {!docked&&!unlimitedSupplies(game)&&plan.arrivalReserve<0&&<p className="warning">{t('Текущего запаса может не хватить с учётом работы корабля в пути.','Current reserves may fall short once onboard energy use is included.')}</p>}
      <Range label={t('Планируемая скорость','Target velocity')} value={speed} min={2} max={ship.cruise*100} step={.1} digits={1} suffix="% c" onChange={setDesired}/>
      <div className="inline wrap">
        <Order command={{type:'speed',fraction:speed/100}} disabled={isAtTarget(game)}>{t('Утвердить скорость','Set velocity')}</Order>
        <Order className="primary" command={{type:'route',target:star.id}} disabled={star.id===game.flight.target||star.id==='sol'}>{t('Назначить курс','Set course')}</Order>
      </div>
      <div className="form-actions"><div className="inline wrap">{(['automatic','coast'] as const).map((mode,i)=><Order key={mode} command={{type:'drive',mode}} className={game.flight.mode===mode?'active':''} disabled={isAtTarget(game)}>{[t('Автопилот','Autopilot'),t('Отключить тягу','Coast')][i]}</Order>)}</div></div>
    </div>
  </Panel>;
}

export function VesselGauges({game}:{game:Game}) {
  const {t}=useText();
  const rows=[
    {id:'hull',name:t('Прочность корпуса','Hull integrity'),value:game.hull,max:game.hullMax,unit:'',unlimited:false},
    {id:'energy',name:t('Энергия','Energy'),value:game.stores.energy,max:game.limits.energy,unit:'',unlimited:unlimitedSupplies(game)},
    {id:'food',name:t('Еда','Food'),value:game.stores.food,max:game.limits.food,unit:' t',unlimited:unlimitedSupplies(game)},
  ];
  return <div className="vessel-gauges" aria-label={t('Показатели корабля','Vessel gauges')}>{rows.map(row=>
    <div key={row.id} className="label-meter" data-gauge={row.id}>
      <span>{row.name}<b>{row.unlimited?'∞':percentage(row.value,row.max)}</b></span>
      <Meter value={row.unlimited?100:row.value/row.max*100}/>
    </div>)}</div>;
}

export function VesselPanel({game}:{game:Game}) {
  const {t,l}=useText();
  const ship=shipOf(game);
  const reduction=game.rations==='normal';
  return <>
    <Panel title={ship.name}>
      <ShipArt ship={ship} label={t('Схема класса ','Blueprint for ')+ship.name}/>
      <div className="panel-body"><p>{l(ship.description)}</p><VesselGauges game={game}/>
        <div className="stats-grid">
          <Stat label={t('Бортовой расход энергии','Onboard energy use')} value={unlimitedSupplies(game)?'0':percentage(upkeep(game)*30,game.limits.energy)+' / '+t('мес.','mo')}/>
          <Stat label={t('Расход еды','Food use')} value={unlimitedSupplies(game)?'0':percentage(dailyFood(game)*30,game.limits.food)+' / '+t('мес.','mo')}/>
          <Stat label={t('Энергия на следующий манёвр','Energy for current flight plan')} value={isAtTarget(game)?'—':unlimitedSupplies(game)?'∞':percentage(forecastRoute(game).need,game.limits.energy)}/>
        </div>
        <div className="inline wrap">
          <Order command={{type:'rations',value:reduction?'reduced':'normal'}} disabled={game.hull<=0}>{reduction?t('Сократить паёк','Reduce rations'):t('Вернуть обычный паёк','Restore regular rations')}</Order>
        </div>
        <p className="minor">{reduction?t('Сокращённый паёк экономит 23% еды. Длительное ограничение усиливает сторонников общего распределения.','Reduced rations save 23% of food and strengthen support for shared distribution over time.'):t('Действует сокращённый паёк.','Reduced rations are active.')}</p>
      </div>
    </Panel>
  </>;
}

export function Overview({game}:{game:Game}) {
  const {t,l}=useText();
  const target=starOf(game);
  const done=game.flight.travelled/Math.max(1,game.flight.travelled+norm(difference(target.position,game.flight.position)));
  return <section className="mission-banner"><div className="mission-copy"><div className="eyebrow"><i className="status-dot"/> {l(PHASES[game.flight.phase])}</div><h2>{game.setup.name}</h2><p>{t('Капитан','Captain')} {(game.captainActive?captainName(game.captain):t('Временная вахта','Acting watch'))} <span>·</span> {shipOf(game).name} <span>·</span> {l(SCENARIOS[game.setup.scenario].name)}</p></div><div className="mission-route"><div><span>{t('КУРС','COURSE')}</span><strong>{l(target.name)}</strong></div><div className="route-progress"><i style={{width:done*100+'%'}}/><b/></div><div><span>{number(game.flight.travelled/LY,2)} ly</span><strong>{number(done*100,1)}%</strong></div></div></section>;
}
