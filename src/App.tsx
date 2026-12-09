import { useCallback, useEffect, useRef, useState } from 'react';
import { audio } from './audio';
import { C, LY, YEAR } from './engine/catalog';
import type { Pair } from './engine/catalog';
import { forecastRoute } from './engine/simulation';
import { captainName } from './engine/captains';
import { population, shipOf, starOf } from './engine/state';

import { listSaves, saveGame } from './storage';
import type { Save } from './storage';
import { useGame } from './store';
import { Vista, StarMap } from './ui/Space';
import { Preparation } from './ui/Setup';
import { DecisionPanel, LogPanel, Overview, RoutePanel, VesselGauges, VesselPanel } from './ui/FlightPanels';
import { CaptainPanel, ColonyPanel, PoliticsPanel, PopulationPanel } from './ui/SocietyPanels';
import { Achievements, Encyclopedia, Report, SavesPanel, SettingsPanel } from './ui/UtilityPanels';
import { ERRORS, PHASES, WARNINGS, date, number } from './ui/text';
import { Panel, useText } from './ui/widgets';

const sections:[string,Pair,string][]=[
  ['command',['Командный центр','Command center'],'⌘'],['navigation',['Навигация','Navigation'],'⌖'],['ship',['Корабль','Vessel'],'◇'],
  ['captain',['Капитан','Captain'],'♙'],['population',['Население','Population'],'▦'],['politics',['Политика','Politics'],'▥'],
  ['colony',['Колонизация','Settlement'],'△'],['log',['Журнал','Log'],'≡'],
  ['encyclopedia',['Энциклопедия','Encyclopedia'],'▧'],['settings',['Настройки','Settings'],'☷'],
];
type Screen='menu'|'welcome'|'setup'|'game'|'saves'|'settings'|'encyclopedia'|'achievements'|'credits';
const notices:Record<string,Pair>={saved:['Сохранено локально','Saved locally'],ordered:['Приказ принят','Order acknowledged']};
function Mark() {
  return <svg className="brand-mark" viewBox="0 0 42 42" aria-hidden="true"><path d="M21 2.5 38 12v18l-17 9.5L4 30V12Z" stroke="currentColor" fill="none" strokeWidth="1.15"/><path d="m11 28 10-16 10 16m-15-5h10M21 6v3m-10 21h20" stroke="currentColor" fill="none" strokeWidth="1.25"/><circle cx="21" cy="21" r="2" fill="currentColor"/></svg>;
}
function LanguageSwitch() {
  const language=useGame(s=>s.settings.language);
  const configure=useGame(s=>s.configure);
  return <div className="language" aria-label="Language">
    <button className={language==='ru'?'active':''} onClick={()=>configure({language:'ru'})}>RU</button>
    <button className={language==='en'?'active':''} onClick={()=>configure({language:'en'})}>EN</button>
  </div>;
}
function Tutorial({stage,onNext,onSkip}:{stage:number;onNext:()=>void;onSkip:()=>void}) {
  const {t}=useText();
  const text=[
    t('Командный канал собирает доклады и решения. Здесь появятся болезни, аварии, заговоры и другие события.','The command channel gathers reports and decisions, including illness, accidents and conspiracies.'),
    t('В навигации выберите звезду и проверьте прогноз энергии на перелёт.','Select a star in Navigation and check energy estimates for the voyage.'),
    t('У корабля три основных показателя: корпус, энергия и еда. Энергия расходуется на тягу и работу корабля.','The vessel tracks hull, energy and food. Energy powers propulsion and onboard systems.'),
    t('Идея отражает веру в миссию, Знание учитывает сохранённые навыки, а Ген показывает риск близкородственных связей. Пробуждение меняет состав населения и расход еды.','Ideology tracks mission commitment, Knowledge tracks retained skills, and Gene tracks close-kin risk. Awakening changes population and food use.'),
    t('Фракции образуются по ходу полёта и предлагают законы. Капитан меняется только через процедуру правления или в результате кризиса.','Factions emerge during flight and propose laws. Command changes through the government’s succession procedure or a crisis.'),
    t('После прибытия обследуйте планету, выберите участок и обеспечьте поселение едой и энергией.','After arrival, survey a planet, pick a site, and secure food and energy for the settlement.'),
  ];
  return <section className="tutorial"><div className="avatar">AU</div><div><div className="eyebrow">AURORA · {stage+1}/{text.length}</div><p>{text[stage]}</p><div className="inline wrap"><button onClick={onNext}>{stage===text.length-1?t('Завершить','Finish'):t('Далее','Next')} →</button><button className="ghost" onClick={onSkip}>{t('Пропустить','Skip')}</button></div></div></section>;
}
const tutorialTabs=['command','navigation','ship','population','politics','colony'];

export default function App() {
  const {t,l,language}=useText();
  const game=useGame(s=>s.game),settings=useGame(s=>s.settings),rate=useGame(s=>s.rate);
  const start=useGame(s=>s.start),load=useGame(s=>s.load),setRate=useGame(s=>s.setRate),step=useGame(s=>s.step);
  const notice=useGame(s=>s.notice),error=useGame(s=>s.error);
  const setNotice=useGame(s=>s.setNotice),setError=useGame(s=>s.setError);
  const [screen,setScreen]=useState<Screen>('menu');
  const [tab,setTab]=useState('command');
  const [selected,setSelected]=useState('');
  const [expanded,setExpanded]=useState(false);
  const [left,setLeft]=useState(false);
  const [right,setRight]=useState(false);
  const [saves,setSaves]=useState<Save[]>([]);
  const [tutorial,setTutorial]=useState(0);
  const lastId=useRef(0);
  const [unlocked,setUnlocked]=useState<string[]>(()=>{
    try {const values:unknown=JSON.parse(localStorage.getItem('exodus-achievements')??'[]');return Array.isArray(values)?values.filter((x):x is string=>typeof x==='string'):[];}
    catch {return [];}
  });
  const refresh=useCallback(()=>{void listSaves().then(setSaves).catch(()=>setError('storage'));},[setError]);
  const open=(dest:Screen)=>{
    if(dest!=='game') setRate(0);
    setError('');setNotice('');
    setExpanded(false);
    if(dest==='saves'||dest==='menu') refresh();
    setScreen(dest);
    window.scrollTo(0,0);
  };
  const loadSlot=(s:Save)=>{
    load(s.game);
    if(useGame.getState().error) return;
    setSelected(s.game.flight.target);setTab('command');setTutorial(s.game.day>0?tutorialTabs.length:0);
    lastId.current=s.game.journal.at(-1)?.id??0;
    setScreen('game');
  };
  useEffect(refresh,[refresh]);
  useEffect(()=>{document.documentElement.lang=language;},[language]);
  useEffect(()=>audio.update(settings),[settings]);
  useEffect(()=>{
    if(!rate||screen!=='game'||game?.event||game?.campaign.closed)return;
    const timer=setInterval(()=>step(rate),1000);
    return ()=>clearInterval(timer);
  },[rate,screen,step,game?.event,game?.campaign.closed]);
  useEffect(()=>{
    const entry=game?.journal.at(-1);
    if(entry&&entry.id>lastId.current) {
      lastId.current=entry.id;
      audio.cue(entry.critical?'critical':entry.channel==='navigation'||entry.channel==='colony'?'success':'message');
    }
    const awards=game?.achievements??[];
    if(awards.some(id=>!unlocked.includes(id))) {
      const updated=[...new Set([...unlocked,...awards])];
      setUnlocked(updated);
      try {localStorage.setItem('exodus-achievements',JSON.stringify(updated));} catch {setError('storage');}
    }
  },[game,unlocked,setError]);
  useEffect(()=>{
    if(screen!=='game')return;
    const key=(e:KeyboardEvent)=>{
      if(e.target instanceof HTMLElement&&['INPUT','TEXTAREA','SELECT','BUTTON'].includes(e.target.tagName)&&e.code==='Space')return;
      if(e.code==='Escape'){setExpanded(false);return;}
      if(e.code==='Space') {
        e.preventDefault();
        const {game,rate}=useGame.getState();
        if(game&&!game.event&&!game.campaign.closed&&game.outcome!=='defeat') setRate(rate?0:30);
      }
      const current=useGame.getState().game;
      if(e.code==='F5'&&current&&current.setup.difficulty!==4) {e.preventDefault();void saveGame(current,'quick').then(()=>setNotice('saved')).catch(()=>setError('storage'));}
      if(e.code==='F9'&&current&&current.setup.difficulty!==4) {e.preventDefault();void listSaves().then(items=>{const quick=items.find(s=>s.id==='quick');if(quick)load(quick.game);}).catch(()=>setError('storage'));}
    };
    addEventListener('keydown',key);
    return ()=>removeEventListener('keydown',key);
  },[screen,load,setRate,setNotice,setError]);

  const quickSave=()=>{if(game) void saveGame(game,'quick').then(()=>{setNotice('saved');refresh();}).catch(()=>setError('storage'));};
  const alert=error&&ERRORS[error]?l(ERRORS[error]):notice&&notices[notice]?l(notices[notice]):null;
  const toast=alert&&<div className={'toast '+(error?'toast-error':'')} role="status"><span>{alert}</span><button aria-label={t('Закрыть сообщение','Dismiss message')} onClick={()=>{setError('');setNotice('');}}>×</button></div>;
  const navigate=(id:string)=>{setTab(id);if(window.innerWidth<900)window.scrollTo(0,0);};
  const toggleTutorial=()=>{
    if(tutorial+1<tutorialTabs.length) navigate(tutorialTabs[tutorial+1]);
    setTutorial(v=>v+1);
  };

  if(screen==='menu'||screen==='welcome') return <div className={'landing '+(!settings.animation?'static':'')} onPointerDownCapture={()=>audio.enable(settings)} onClickCapture={e=>{if((e.target as HTMLElement).closest('button'))audio.cue('interface');}}>
    <Vista animation={settings.animation}/>
    <div className="landing-shade"/>
    <header className="landing-header"><div className="brand"><Mark/><span>EXODUS<small>BEYOND EARTH</small></span></div><LanguageSwitch/></header>
    <main className="hero"><div className="hero-copy"><div className="eyebrow hero-label"><i/>{t('МЕЖЗВЁЗДНАЯ КОЛОНИЗАЦИЯ','INTERSTELLAR COLONIZATION')}</div><h1>EXODUS<span>BEYOND EARTH</span></h1><p>{t('2180 год. Возглавьте экспедицию к другой звезде и заложите основы новой человеческой цивилизации.','The year is 2180. Lead an expedition to another star and lay the foundations of a new human civilization.')}</p>
    {screen==='welcome'?<button className="hero-action primary" onClick={()=>open('menu')}>{t('Открыть главное меню','Open main menu')} <span>→</span></button>:<nav className="hero-menu" aria-label={t('Главное меню','Main menu')}>
      <button className="hero-action primary" onClick={()=>open('setup')}>{t('Новая экспедиция','New expedition')} <span>→</span></button>
      <button className="hero-action" disabled={!game&&!saves.length} onClick={()=>game?open('game'):loadSlot(saves[0])}>{t('Продолжить игру','Continue expedition')} <span>›</span></button>
      <button className="hero-action" onClick={()=>open('saves')}>{t('Загрузить экспедицию','Load expedition')} <span>›</span></button>
    </nav>}</div>
    <div className="planet-annotation" aria-hidden="true"><span>⟡</span><div>PROXIMA CENTAURI<small>4.246 LY  /  M5.5 V</small></div></div>
    </main>
    <footer className="landing-footer">{screen==='menu'&&<nav aria-label={t('Дополнительные разделы','Additional sections')}>
      <button onClick={()=>open('settings')}>{t('Настройки','Settings')}</button><button onClick={()=>open('encyclopedia')}>{t('Энциклопедия','Encyclopedia')}</button><button onClick={()=>open('achievements')}>{t('Достижения','Achievements')}</button><button onClick={()=>open('credits')}>{t('Авторы','Credits')}</button><button onClick={()=>open('welcome')}>{t('Выход','Exit')}</button>
    </nav>}<span className="footer-coordinate">2180.01.01 <i/> SOL SYSTEM</span></footer>
    {toast}
  </div>;
  if(screen==='setup')return <><Preparation onBack={()=>open('menu')} onLaunch={s=>{start(s);if(useGame.getState().error)return;lastId.current=useGame.getState().game?.journal.at(-1)?.id??0;setTutorial(0);setSelected(s.target);setTab('command');setScreen('game');}}/>{toast}</>;
  if(screen!=='game'||!game) return <main className="page utility-page">
    <div className="page-title"><div className="brand"><Mark/><span>EXODUS<small>BEYOND EARTH</small></span></div><div className="inline wrap"><LanguageSwitch/><button onClick={()=>open(game&&screen==='saves'?'game':'menu')}>{game&&screen==='saves'?t('На мостик','Return to bridge'):t('Главное меню','Main menu')} ↗</button></div></div>
    {screen==='saves'&&<SavesPanel saves={saves} game={game} onRefresh={refresh} onLoad={loadSlot}/>}
    {screen==='settings'&&<SettingsPanel/>}{screen==='encyclopedia'&&<Encyclopedia/>}{screen==='achievements'&&<Achievements unlocked={unlocked}/>}
    {screen==='credits'&&<Panel title={t('Авторы','Credits')}><div className="panel-body"><p>{t('Концепция и техническое задание — автор проекта. Реализация игры, интерфейса и программного звука — Codex.','Concept and design brief by the project author. Game, interface and procedural audio implemented by Codex.')}</p><p>{t('Астрономическая основа','Astronomical data')} · RECONS / SIMBAD / NASA Exoplanet Archive</p></div></Panel>}
    {toast}
  </main>;

  const plan=forecastRoute(game);
  const terminal=game.outcome==='defeat'||game.campaign.closed;
  const visibleSelected=selected||game.flight.target;
  const currentTitle=sections.find(s=>s[0]===tab)?.[1]??sections[0][1];
  return <div className={'bridge '+(left?'left-hidden ':'')+(right?'right-hidden ':'')+(!settings.animation?'static':'')} onPointerDownCapture={()=>audio.enable(settings)} onClickCapture={e=>{if((e.target as HTMLElement).closest('button'))audio.cue('interface');}}>
    <header className="bridge-header">
      <div className="brand bridge-brand"><Mark/><span>{game.setup.name}<small>{shipOf(game).name.toUpperCase()} / {t('МОСТИК','BRIDGE')}</small></span></div>
      <div className="bridge-readouts"><div><span>{t('ДАТА ЗЕМЛИ','EARTH DATE')}</span><b>{date(game.flight.earth,language)}</b></div><div><span>{t('ДАТА БОРТА','SHIP DATE')}</span><b>{date(game.flight.proper,language)}</b></div><div><span>{t('СКОРОСТЬ','VELOCITY')}</span><b>{number(game.flight.speed/C*100,3)}% c</b></div><div><span>{t('ДО ЦЕЛИ','RANGE')}</span><b>{number(plan.range/LY,3)} ly</b></div><div><span>ETA</span><b>{game.flight.phase==='orbit'?'—':number(plan.seconds/YEAR,1)+' y'}</b></div></div>
      <div className="top-controls"><div className="rate-controls" aria-label={t('Скорость времени','Time controls')}><button aria-label={t('Пауза','Pause')} aria-pressed={!rate||!!game.event} className={!rate||game.event?'active':''} onClick={()=>setRate(0)}>Ⅱ</button>
        <button aria-pressed={rate===30&&!game.event} className={rate===30&&!game.event?'active':''} disabled={terminal||!!game.event} onClick={()=>setRate(30)}>{t('Месяц в секунду','Month per second')}</button></div><button className={game.warnings.length?'danger':''} onClick={()=>setRight(v=>!v)} aria-label={t('Свернуть или открыть мониторинг','Toggle monitoring')}>◈ {game.warnings.length}</button></div>
    </header>
    <div className="bridge-body">
      <aside className="sidebar">
        <div className="sidebar-heading"><span>{t('ОТСЕКИ','DEPARTMENTS')}</span><button onClick={()=>setLeft(v=>!v)} aria-label={t('Свернуть или открыть меню','Toggle navigation')}>{left?'›':'‹'}</button></div>
        <nav aria-label={t('Отсеки корабля','Ship departments')}>{sections.map(([key,title,icon])=><button type="button" className={tab===key?'active':''} aria-current={tab===key?'page':undefined} title={l(title)} onClick={()=>navigate(key)} key={key}><i aria-hidden="true">{icon}</i><span>{l(title)}</span>{key==='command'&&game.event&&<b className="status-dot critical"/>}</button>)}</nav>
        <div className="sidebar-exit"><button onClick={()=>open('saves')} title={t('Сохранения','Saves')}>▣ <span>{t('Сохранения','Saves')}</span></button><button onClick={()=>open('menu')} title={t('Главное меню','Main menu')}>↗ <span>{t('Главное меню','Main menu')}</span></button></div>
      </aside>
      <main className="bridge-main">
        <div className="bridge-page-title"><div><div className="eyebrow">{l(PHASES[game.flight.phase])} · {number(game.day/365.25,1)} y</div><h1>{l(currentTitle)}</h1></div><button onClick={quickSave} disabled={game.setup.difficulty===4}>{t('Быстрое сохранение','Quick save')}</button></div>
        {game.outcome!=='active'&&<Report game={game}/>}
        {!!game.event&&<DecisionPanel game={game}/>}
        {tab==='command'&&<Overview game={game}/>}
        {settings.tutorial&&tutorial<tutorialTabs.length&&tab===tutorialTabs[tutorial]&&<Tutorial stage={tutorial} onNext={toggleTutorial} onSkip={()=>setTutorial(tutorialTabs.length)}/>}
        {tab==='command'&&<LogPanel game={game}/>}
        {tab==='navigation'&&<RoutePanel game={game} selected={visibleSelected} setSelected={setSelected} onExpand={()=>setExpanded(true)}/>}
        {tab==='ship'&&<VesselPanel game={game}/>}
        {tab==='captain'&&<CaptainPanel game={game}/>}
        {tab==='population'&&<PopulationPanel game={game}/>}
        {tab==='politics'&&<PoliticsPanel game={game}/>}
        {tab==='colony'&&<ColonyPanel game={game}/>}
        {tab==='log'&&<LogPanel key="archive" game={game} archive/>}
        {tab==='encyclopedia'&&<Encyclopedia/>}
        {tab==='settings'&&<SettingsPanel resetTutorial={()=>{setTutorial(0);navigate('command');}}/>}
      </main>
      {!right&&<aside className="telemetry">
        <Panel title={t('Маршрут','Flight path')} action={<button className="icon-button" aria-label={t('Открыть карту','Open map')} onClick={()=>setExpanded(true)}>↗</button>}>
          <StarMap game={game} language={language} selected={visibleSelected} onSelect={setSelected} compact/><div className="map-footer"><span>{t('Пункт назначения','Destination')}</span><b>{l(starOf(game).name)}</b></div>
        </Panel>
        <Panel title={t('Корабль','Vessel status')}><div className="panel-body"><VesselGauges game={game}/></div></Panel>
        <Panel title={t('Статус миссии','Mission status')}><div className="panel-body telemetry-status"><div><span>{t('Капитан','Captain')}</span><b>{game.captainActive?captainName(game.captain):t('Временная вахта','Acting watch')}</b></div><div><span>{t('Население','Population')}</span><b>{number(population(game))}</b></div><div><span>{t('Доверие','Trust')}</span><b>{number(game.society.trust)}%</b></div></div></Panel>
        {game.warnings.length>0&&<Panel title={t('Предупреждения','Warnings')}><div className="panel-body warnings">{game.warnings.map(x=><div key={x}>△ {l(WARNINGS[x])}</div>)}</div></Panel>}
      </aside>}
    </div>
    <footer className="bridge-footer"><span><i className={'status-dot '+(rate?'':'off')}/> {game.event?t('Ожидается решение','Awaiting a decision'):rate?t('Симуляция активна','Simulation active'):t('Часы на паузе','Clock paused')}</span><span>{game.journal.at(-1)?l(game.journal.at(-1)!.text):''}</span><span>AURORA</span></footer>
    {expanded&&<div className="map-overlay" role="dialog" aria-modal="true" aria-label={t('Карта навигации','Navigation map')}><RoutePanel game={game} selected={visibleSelected} setSelected={setSelected} expanded onExpand={()=>setExpanded(false)}/></div>}
    {toast}
  </div>;
}
