import { useState } from 'react';
import { PAUSES } from '../engine/simulation';
import { useGame } from '../store';
import { download, importSave, removeSave, renameSave, saveGame } from '../storage';
import type { Save } from '../storage';
import type { Game } from '../engine/state';
import { ACHIEVEMENTS, PAUSE_LABELS, date, number } from './text';
import { Panel, Range, Stat, useText } from './widgets';

export function SettingsPanel({resetTutorial}:{resetTutorial?:()=>void}) {
  const {t,l,language}=useText();
  const settings=useGame(s=>s.settings);
  const configure=useGame(s=>s.configure);
  return <>
    <Panel title={t('Интерфейс','Interface')}><div className="panel-body form-grid">
      <label>{t('Язык','Language')}<select value={language} onChange={e=>configure({language:e.target.value==='en'?'en':'ru'})}><option value="ru">Русский</option><option value="en">English</option></select></label>
      <label className="check"><input type="checkbox" checked={settings.animation} onChange={e=>configure({animation:e.target.checked})}/>{t('Анимации','Animations')}</label>
      <label className="check"><input type="checkbox" checked={settings.tutorial} onChange={e=>configure({tutorial:e.target.checked})}/>{t('Подсказки AURORA','AURORA tutorial')}</label>
      {resetTutorial&&<button onClick={resetTutorial}>{t('Повторить обучение','Restart tutorial')}</button>}
    </div></Panel>
    <Panel title={t('Автоматическая пауза','Automatic pause')}><div className="panel-body checks">{PAUSES.map(p=><label className="check" key={p}><input type="checkbox" checked={settings.pauses.includes(p)} onChange={e=>configure({pauses:e.target.checked?[...settings.pauses,p]:settings.pauses.filter(x=>x!==p)})}/>{l(PAUSE_LABELS[p])}</label>)}</div></Panel>
    <Panel title={t('Громкость','Volume')}><div className="panel-body">{(['music','interface','alerts','ambience'] as const).map((id,i)=><Range key={id} label={[t('Музыка','Music'),t('Интерфейс','Interface'),t('Предупреждения','Alerts'),t('Фоновый гул','Ambient hum')][i]} value={settings[id]} onChange={n=>configure({[id]:n})}/>)}</div></Panel>
  </>;
}

export function SavesPanel({saves,game,onRefresh,onLoad}:{saves:Save[];game:Game|null;onRefresh:()=>void;onLoad:(save:Save)=>void}) {
  const {t,language}=useText();
  const notice=useGame(s=>s.setNotice);
  const error=useGame(s=>s.setError);
  const [name,setName]=useState('');
  const [editing,setEditing]=useState('');
  const [deleting,setDeleting]=useState('');
  const [rename,setRename]=useState('');
  async function run(action:()=>Promise<unknown>,code='storage') {
    try { await action();onRefresh();notice('saved'); }
    catch { error(code); }
  }
  return <Panel title={t('Сохранения экспедиции','Expedition saves')} action={<label className="file-button">{t('Импорт JSON','Import JSON')}<input type="file" accept=".json,application/json" onChange={async e=>{
    const f=e.currentTarget.files?.[0];
    e.currentTarget.value='';
    if(!f) return;
    if(f.size>20_000_000) {error('save');return;}
    await run(async()=>importSave(await f.text()),'save');
  }}/></label>}>
    {game&&game.setup.difficulty!==4&&<div className="filter-bar"><input value={name} placeholder={t('Название сохранения','Save name')} aria-label={t('Название сохранения','Save name')} onChange={e=>setName(e.target.value)}/><button className="primary" onClick={()=>void run(()=>saveGame(game,'slot-'+crypto.randomUUID(),name.trim().slice(0,80)||game.setup.name))}>{t('Новый слот','New slot')}</button></div>}
    {!saves.length&&<p className="empty">{t('Сохранений пока нет.','There are no saved expeditions yet.')}</p>}
    {saves.map(s=><div key={s.id} className="list-row save-row"><div>
      {editing===s.id?<input value={rename} aria-label={t('Новое имя','New name')} onChange={e=>setRename(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){void run(()=>renameSave(s.id,rename));setEditing('');}}}/>:<strong>{s.name}</strong>}
      <small>{new Date(s.updated).toLocaleString(language==='ru'?'ru-RU':'en-GB')} · {date(s.game.flight.earth,language)} · {s.id==='auto'?t('Авто','Auto'):s.id==='quick'?t('Быстрое','Quick'):s.game.setup.difficulty===4?'Ironman':t('Слот','Slot')}</small>
    </div><div className="inline wrap">
      <button onClick={()=>onLoad(s)}>{t('Загрузить','Load')}</button>
      {s.game.setup.difficulty!==4&&<><button onClick={()=>download('exodus-save.json',JSON.stringify(s.game))}>JSON</button>
      <button onClick={()=>{if(editing===s.id){void run(()=>renameSave(s.id,rename));setEditing('');}else{setEditing(s.id);setRename(s.name);}}}>{editing===s.id?t('Сохранить имя','Save name'):t('Переименовать','Rename')}</button></>}
      <button className={deleting===s.id?'danger':''} onClick={()=>{if(deleting===s.id){void run(()=>removeSave(s.id));setDeleting('');}else setDeleting(s.id);}}>{deleting===s.id?t('Подтвердить удаление','Confirm delete'):t('Удалить','Delete')}</button>
      {deleting===s.id&&<button onClick={()=>setDeleting('')}>{t('Отмена','Cancel')}</button>}
    </div></div>)}
  </Panel>;
}

export function Encyclopedia() {
  const {t}=useText();
  const [query,setQuery]=useState('');
  const entries=[
    [t('Управление временем','Time controls'),t('Игра идёт месяц за секунду. Сюжетная глава останавливает ход до решения и возобновляет его после ответа.','Time runs at a month per second. A story chapter holds the clock until you answer.')],
    [t('Навигация','Navigation'),t('Расстояние считается в трёх измерениях. Прогноз делит потребление энергии на двигатель и работу корабля в пути. По достижении цели корабль сразу прибывает.','Distances are three-dimensional. Forecasts separate propulsion from onboard energy use. The vessel arrives as soon as it reaches the destination.')],
    [t('Корпус, энергия и еда','Hull, energy, and food'),t('Энергия питает двигатель и системы корабля. Износ корпуса можно замедлить щадящей эксплуатацией. Бодрствующее население расходует еду быстрее спящих.','Energy powers the drive and ship systems. Gentler operation slows hull wear. Awake residents use more food than sleepers.')],
    [t('Звёзды и планеты','Stars and planets'),t('Цвет на карте отражает спектральный класс. Три этапа разведки раскрывают орбиту, атмосферу и местность. Состояние поверхности известных планет моделируется.','Map colors show spectral classes. Three survey stages reveal orbit, atmosphere, and terrain. Surface conditions of known planets are simulated.')],
    [t('Идея, Знание и Ген','Ideology, Knowledge, and Gene'),t('Идея отражает приверженность миссии. Знание показывает, сколько навыков сохранилось. Ген растёт с риском близкородственных связей и снижает рождаемость.','Ideology reflects commitment to the mission. Knowledge tracks skills that remain. Gene rises with close-kin risk and reduces birth rates.')],
    [t('Капитан и мандат','Captain and mandate'),t('Специализация, навыки и черты дают численные эффекты и особые решения. Смена капитана происходит по процедуре правления после окончания мандата, при вакансии или при кризисе доверия.','Specialties, skills and traits offer numerical effects and special choices. Succession follows the governing procedure after a term expires, upon vacancy, or in a confidence crisis.')],
    [t('Фракции и законы','Factions and laws'),t('Фракции возникают в полёте. Их поддержка зависит от состояния общества. Они предлагают законы и влияют на голосования. Подавление уменьшает влияние фракции и снижает доверие к капитану.','Factions form in flight. Their support depends on shipboard society. They propose laws and influence ballots. Suppression weakens a faction and reduces trust in command.')],
    [t('Болезни и конфликты','Illness and unrest'),t('Болезни, травмы и конфликты приходят как доклады с решениями. Часть последствий вступает в силу позднее.','Illness, injury and unrest appear as reports with choices. Some consequences take effect later.')],
    [t('Сценарии','Scenarios'),t('Колониальная экспедиция, Побег заключённых и Катастрофа различаются начальными условиями и собственными цепочками событий.','The colonial expedition, prison escape and catastrophe have different starting conditions and event chains.')],
    [t('Связь с Землёй','Earth communications'),t('Сигналы идут со скоростью света. Ответы могут поднять доверие, вернуть знания или изменить Идею. Решения Земли о мандате вступают в силу после приёма ответа.','Signals travel at light speed. Replies can raise trust, restore knowledge or change ideology. Earth’s mandate decisions take effect when the reply arrives.')],
    [t('Колонизация','Settlement'),t('После картирования выберите участок суши и отправьте поселенцев. Для победы 730 дней поддерживайте положительный баланс энергии и еды при достаточном населении и жилье.','After mapping, select a land site and send settlers. To win, sustain positive energy and food balances with enough residents and housing for 730 days.')],
  ];
  return <Panel title={t('Энциклопедия','Encyclopedia')}>
    <div className="filter-bar"><input placeholder={t('Поиск по статье','Search articles')} aria-label={t('Поиск по статье','Search articles')} value={query} onChange={e=>setQuery(e.target.value)}/></div>
    {entries.filter(x=>x.join(' ').toLowerCase().includes(query.toLowerCase())).map(([title,body])=><details key={title} className="article"><summary>{title}</summary><p>{body}</p></details>)}
  </Panel>;
}
export function Achievements({unlocked}:{unlocked:string[]}) {
  const {t,l}=useText();
  const current=ACHIEVEMENTS.filter(entry=>!entry.retired);
  const visible=ACHIEVEMENTS.filter(entry=>!entry.retired||unlocked.includes(entry.id));
  return <Panel title={t('Достижения','Achievements')} action={<span className="tag">{current.filter(entry=>unlocked.includes(entry.id)).length} / {current.length}</span>}>
    {visible.map(({id,name,description,retired})=><div key={id} className="list-row"><div><strong>{l(name)}</strong><small>{retired?t('Архивное · ','Archived · '):''}{l(description)}</small></div><span className={unlocked.includes(id)?'positive':'muted'}>{unlocked.includes(id)?t('Получено','Unlocked'):t('Закрыто','Locked')}</span></div>)}
  </Panel>;
}
export function Report({game}:{game:Game}) {
  const {t}=useText();
  return <Panel className="event-panel" title={game.outcome==='victory'?(game.outcomeReason==='orbit'?t('Орбитальная цивилизация','Orbital civilization'):game.outcomeReason==='independence'?t('Независимый мир','Independent world'):game.outcomeReason==='network'?t('Сеть устойчивых поселений','Network of stable settlements'):t('Поселение самодостаточно','Settlement self-sufficient')):t('Экспедиция потеряна','Expedition lost')}>
    <div className="panel-body stats-grid"><Stat label={t('Продолжительность','Duration')} value={number(game.day/365.25,1)+' y'}/><Stat label={t('Погибшие','Deaths')} value={number(game.deaths)}/><Stat label={t('Рождения','Births')} value={number(game.births)}/><Stat label={t('Капитаны','Captains')} value={game.captains.length}/><Stat label={t('Знание','Knowledge')} value={number(game.society.knowledge,1)+'%'}/><Stat label={t('Поселения','Settlements')} value={game.colonies.length}/></div>
  </Panel>;
}
