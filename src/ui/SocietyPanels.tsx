import { useState } from 'react';
import { captainName, GENDERS, SKILLS, SPECIALTIES, TRAITS } from '../engine/captains';
import { DAY, GOVERNMENTS, MANDATE_NAMES, STORES, SUPPLIES } from '../engine/catalog';
import type { Pair, Supply } from '../engine/catalog';
import { BUILDING_BY_ID, BUILDINGS, FACTION_BY_ID, LAWS, LAW_BY_ID } from '../engine/content';
import type { Building, Law, LawEffect } from '../engine/content';
import { canProposeGovernment, canProposeLaw, canRequestReview } from '../engine/politics';
import { canLand, landingQuote, loadQuote, settlementLimits, transferQuote } from '../engine/settlements';
import { assignedCrew, wakeCost } from '../engine/society';
import { awake, canPay, isAtTarget, population, shipOf, unlimitedSupplies } from '../engine/state';
import type { CaptainRecord, Game } from '../engine/state';
import { PerkEffects } from './Setup';
import { landingLaw, reformLaw } from '../engine/campaign';
import { REGIONS, WORLD_TYPES, date, number, percentage, signed } from './text';
import { Meter, Order, Panel, Spark, Stat, useText } from './widgets';

const mandateReasons:Record<CaptainRecord['reason'],Pair>={
  legacy:['Из прежнего журнала','From the legacy log'],launch:['Первоначальное назначение','Initial appointment'],term:['Окончание срока','End of term'],
  confidence:['Пересмотр доверия','Confidence review'],vacancy:['Вакансия капитана','Vacant command'],
};

export function CaptainPanel({game}:{game:Game}) {
  const {t,l,language}=useText();
  const c=game.captain;
  const specialty=SPECIALTIES[c.specialty];
  const perks=[specialty,...SKILLS.filter(x=>c.skills.includes(x.id)),...TRAITS.filter(x=>c.traits.includes(x.id))];
  return <>
    <Panel title={game.captainActive?captainName(c):t('Временная командная вахта','Acting command watch')}>
      <div className="panel-body setup-stack">
        {game.captainActive?<><div className="stats-grid">
          <Stat label={t('Возраст','Age')} value={number(c.age,1)+' y'}/>
          <Stat label={t('Пол','Gender')} value={l(GENDERS[c.gender])}/>
          <Stat label={t('Специализация','Specialty')} value={l(specialty.name)}/>
          <Stat label={t('Вступление в должность','In office since')} value={date(c.appointed*DAY,language)}/>
        </div><div className="perk-grid">{perks.map(perk=><div className="perk-choice" key={perk.id}><strong>{l(perk.name)}</strong><span>{l(perk.description)}</span><PerkEffects effects={perk.effects}/></div>)}</div></>:
          <p>{t('Временная вахта ведёт корабль, пока действует процедура преемственности. Её статус доступен в разделе «Политика».','An acting watch runs the vessel while succession is underway. The Politics panel shows its status.')}</p>}
      </div>
    </Panel>
    <Panel title={t('История капитанов','Captain history')}>
      {game.captains.map((entry,i)=><div className="list-row" key={entry.id+'-'+entry.day+'-'+i}>
        <div><strong>{entry.name}</strong><small>{l(mandateReasons[entry.reason])}{entry.method==='launch'||entry.method==='legacy'?'':' · '+l(MANDATE_NAMES[entry.method])}</small></div>
        <time>{date(entry.day*DAY,language)}</time>
      </div>)}
    </Panel>
  </>;
}

export function PopulationPanel({game}:{game:Game}) {
  const {t}=useText();
  const [quantity,setQuantity]=useState(25);
  const c=game.society;
  const dimensions=[
    {name:t('Идея','Ideology'),value:c.idea,help:t('Приверженность исходной цели экспедиции. Падает при затяжных кризисах и формирует отношение к Земле и автономии.','Belief in the original mission. Prolonged crises can erode it, changing views on Earth and autonomy.')},
    {name:t('Знание','Knowledge'),value:c.knowledge,help:t('Доля сохранённых навыков и архивных знаний. Утрата знаний замедляет разведку.','Share of skills and recorded knowledge still retained. Knowledge loss slows surveys.')},
    {name:t('Ген','Gene'),value:c.gene,help:t('Риск близкородственных связей. Высокое значение снижает рождаемость и влияет на формирование фракций. Пробуждение и учёт родства помогают его снизить.','Risk of close-kin relationships. A high score lowers birth rates and shapes factions. Waking sleepers and keeping kinship records can reduce it.'),inverse:true},
  ];
  return <>
    <Panel title={t('Общество на борту','Shipboard society')}>
      <div className="panel-body">
        <div className="society-grid">{dimensions.map(row=><article key={row.name} className="society-card">
          <div><h3>{row.name}</h3><b>{number(row.value,1)}%</b></div>
          <Meter value={row.value} kind={row.inverse?(row.value>55?'danger':row.value>29?'warn':''):undefined}/>
          <p>{row.help}</p>
          {row.name===t('Знание','Knowledge')&&<small>{t('Утрачено','Lost')} {number(100-c.knowledge,1)}%</small>}
        </article>)}</div>
        <div className="stats-grid"><Stat label={t('Всего в экспедиции','Total expedition population')} value={number(population(game))}/>
          <Stat label={t('Бодрствуют на борту','Awake aboard')} value={number(awake(game))}/>
          <Stat label={t('Дежурный экипаж','Duty crew')} value={number(assignedCrew(game))+' / '+number(shipOf(game).crew)} detail={t('Нехватка ослабляет тягу и обслуживание.','Short staffing reduces thrust and accelerates wear.')}/>
          <Stat label={t('Родились','Born')} value={number(game.births)}/><Stat label={t('Умерли','Died')} value={number(game.deaths)}/></div>
        <Spark label={t('История населения','Population history')} values={[...game.history.slice(-65).map(p=>p.population),population(game)]}/>
      </div>
    </Panel>
    <Panel title={t('Криосон','Cryosleep')}>
      <div className="panel-body">
        <div className="stats-grid"><Stat label={t('Занятые криокапсулы','Occupied cryopods')} value={game.cryo+' / '+game.cryoCapacity}/>
          <Stat label={t('Энергия на пробуждение','Energy needed to wake')} value={quantity>0?number(wakeCost(game,quantity)):'—'}/></div>
        <div className="inline wrap"><label>{t('Размер группы','Group size')}<input type="number" min={1} max={Math.max(1,game.cryo)} value={quantity||''} onChange={e=>setQuantity(Number(e.target.value))}/></label>
          <Order className="primary" command={{type:'wake',count:quantity}}
            disabled={game.hull<=0||!Number.isInteger(quantity)||quantity<1||quantity>game.cryo||!canPay(game,{energy:wakeCost(game,quantity)})}>{t('Пробудить группу','Wake the group')}</Order></div>
        <p className="minor">{t('Пробуждённые пополняют бодрствующее население, увеличивают расход еды и снижают риск близкородственных связей.','Waking sleepers increases the active population and food use while lowering close-kin risk.')}</p>
      </div>
    </Panel>
  </>;
}

const lawLabels:Record<LawEffect,Pair>={
  food:['Расход еды','Food use'],upkeep:['Расход энергии','Energy use'],wear:['Износ корпуса','Hull wear'],idea:['Идея за месяц','Monthly ideology'],
  knowledge:['Знание за месяц','Monthly knowledge'],gene:['Ген за месяц','Monthly gene'],births:['Рождаемость','Birth rate'],
  settle:['Темп развития поселения','Settlement development'],deliberation:['Поддержка на голосованиях','Ballot support'],
};

function LawDetails({law}:{law:Law}) {
  const {t,l}=useText();
  const effects=(Object.entries(law.effects) as [LawEffect,number][]).map(([key,v])=>{
    const percent=['food','upkeep','wear','births','settle'].includes(key);
    return l(lawLabels[key])+' '+signed(percent?v*100:v,percent?1:2)+(percent?'%':'');
  }).join(' · ');
  return <><small>{effects}</small>
    <small>{t('Доверие при принятии','Trust when enacted')} {signed(law.trust)}{law.minYear>0?' · '+t('Год полёта','Voyage year')+' '+law.minYear:''}{law.surface?' · '+t('Требуется поселение','Requires a settlement'):''}</small>
  </>;
}

export function PoliticsPanel({game}:{game:Game}) {
  const {t,l,language}=useText();
  const [query,setQuery]=useState('');
  const [government,setGovernment]=useState(game.government);
  const charter=GOVERNMENTS[game.government];
  const mandate=game.mandate;
  const condition=reformLaw(game);
  const practices=[t('Командование готовит преемника. Распоряжения вступают через месяц.','Command prepares a successor. Orders take effect after one month.'),t('Назначение подтверждается по земной хартии.','Appointments are confirmed under the Earth charter.'),t('Экипаж голосует по законам и кандидатам. Закон обсуждается два месяца.','The crew votes on laws and candidates. Laws take two months.'),t('Совет специалистов учитывает сохранённые знания.','The specialist council weighs retained knowledge.'),t('Решение о преемнике зависит от совета и влиятельных фракций.','The council and influential factions determine succession.'),t('Вахты делегируют представителей в совет.','Watches delegate representatives to the council.'),t('Экипаж голосует за капитана и законы.','The crew votes on the captain and laws.'),t('Названный сын наследует мандат. При отсутствии наследника решает совет домов.','A named son inherits the mandate. The council of houses chooses if there is no heir.')];
  const demand=game.demand;
  const remaining=Math.max(0,game.factionActionAfter-game.day);
  return <>
    <Panel title={l(charter.name)} kicker={t('Управление кораблём','Ship governance')}>
      <div className="panel-body">
        <div className="stats-grid"><Stat label={t('Доверие к капитану','Trust in the captain')} value={number(game.society.trust,1)+'%'}/>
          <Stat label={t('Как меняется капитан','Succession process')} value={l(MANDATE_NAMES[charter.method])}/>
          <Stat label={t('Пересмотр мандата','Term review')} value={mandate?t('Уже начат','In progress'):date(game.termDay*DAY,language)}/></div>
        <Meter value={game.society.trust}/>
        <p className="minor">{practices[game.government]}</p>
        {game.campaign.heir?.parent===game.captain.id&&<p>{t('Наследник','Heir')} · {game.campaign.heir.first} {game.captain.last}</p>}
        {condition&&<p>{t('Для реформы требуется закон','Reform requires the law')} · {l(LAW_BY_ID.get(condition)!.name)}</p>}
        {mandate?<p className="minor warning">
          {l(MANDATE_NAMES[mandate.method])} · {l(mandateReasons[mandate.reason])}
          {mandate.due!==null?' · '+t('дней до решения','days to decision')+' '+Math.max(0,mandate.due-game.day):
            ' · '+t('Решение вступит в силу после получения ответа с Земли.','The decision takes effect when Earth’s reply reaches the ship.')}
        </p>:<p className="minor">{t('Пересмотр запускается по сроку мандата, при вакансии или по требованию экипажа. Вотум доступен, когда доверие опускается до 42% и прошёл срок между проверками.','Review begins at the end of term, when command is vacant, or when the crew demands it. A confidence vote is available at 42% trust or lower, after the review interval.')}</p>}
        {game.vote&&<p className="warning">{t('Голосование завершится через ','Vote closes in ')}{game.vote.day-game.day} d</p>}
        <div className="inline wrap">
          <Order command={{type:'confidence'}} disabled={!canRequestReview(game)}>{t('Пересмотреть доверие','Open a confidence review')}</Order>
          <select aria-label={t('Предлагаемый строй','Proposed government')} value={government} onChange={e=>setGovernment(Number(e.target.value))}>{GOVERNMENTS.map((g,i)=><option key={i} value={i}>{l(g.name)}</option>)}</select>
          <Order command={{type:'government',value:government}} disabled={!canProposeGovernment(game,government)}>{t('Предложить смену строя','Propose government reform')}</Order>
        </div>
      </div>
    </Panel>
    {demand&&<Panel title={t('Фракция предлагает закон','Faction proposes a law')} className="event-panel">
      <div className="panel-body">
        <div className="law-demand"><strong>{l(FACTION_BY_ID.get(demand.faction)!.name)} · {l(LAW_BY_ID.get(demand.law)!.name)}</strong><LawDetails law={LAW_BY_ID.get(demand.law)!}/></div>
        <p className="minor">{t('Срок ответа','Response deadline')} · {date(demand.expires*DAY,language)}</p>
        <div className="inline wrap"><Order className="primary" command={{type:'demand',accept:true}} disabled={!!game.vote||!canProposeLaw(game,demand.law)}>
          {charter.assembly?t('Вынести на голосование','Put to a vote'):t('Принять предложение','Accept the proposal')}
        </Order><Order command={{type:'demand',accept:false}}>{t('Отклонить','Decline')}</Order></div>
      </div>
    </Panel>}
    <Panel title={t('Фракции','Factions')}>
      <div className="panel-body">
        {!game.factions.length?<p>{t('Организованных фракций пока нет. Они сформируются в полёте по мере изменения Идеи, Знания и Гена.','No factions have organized yet. They form as ideology, knowledge and close-kin risk change in flight.')}</p>:
          <><p className="minor">{remaining?t('До следующего вмешательства в дела фракций ','Next faction intervention in ')+remaining+' d':
            t('Поддержка усиливает влияние фракции. Подавление ослабляет её и снижает доверие к капитану.','Support raises a faction’s influence. Suppression weakens the faction and costs public trust.')}</p>
          {game.factions.map(f=>{
            const def=FACTION_BY_ID.get(f.id)!;
            return <article className="faction-card" key={f.id}>
              <div><h3>{l(def.name)}</h3><small>{l(def.doctrine)}</small></div>
              <p>{l(def.description)}</p>
              <div className="label-meter"><span>{t('Влияние','Influence')} <b>{number(f.influence,1)}%</b></span><Meter value={f.influence} kind="faction"/></div>
              <div className="inline wrap"><small>{t('Сторонники','Supporters')} {number(f.support,1)}%</small>
                <Order command={{type:'stance',action:'support',faction:f.id}} disabled={remaining>0||!game.captainActive}>{t('Поддержать','Support')}</Order>
                <Order command={{type:'stance',action:'suppress',faction:f.id}} disabled={remaining>0||!game.captainActive}>{t('Подавить','Suppress')}</Order></div>
            </article>;
          })}</>}
      </div>
    </Panel>
    <Panel title={t('Законы','Laws')}>
      <div className="filter-bar"><input placeholder={t('Поиск закона','Search laws')} aria-label={t('Поиск закона','Search laws')} value={query} onChange={e=>setQuery(e.target.value)}/></div>
      {LAWS.filter(law=>l(law.name).toLowerCase().includes(query.toLowerCase())).map(law=>{
        const active=game.laws.includes(law.id);
        return <div className="list-row" key={law.id}><div><strong>{l(law.name)}</strong><LawDetails law={law}/></div>
          <Order disabled={!!game.vote||!active&&!canProposeLaw(game,law.id)} command={{type:active?'repeal':'law',id:law.id}}>
            {active?t('Отменить','Repeal'):game.vote?.id===law.id?t('На голосовании','On the ballot'):t('Предложить','Propose')}
          </Order>
        </div>;
      })}
    </Panel>
  </>;
}

const buildingEffects:Record<Building['effect'],Pair>={
  housing:['Места','Housing'],solar:['Энергия в сутки при базовой освещённости','Energy per day in standard light'],
  power:['Энергия в сутки','Energy per day'],food:['Еда в сутки при базовых условиях','Food per day in standard conditions'],
  stability:['Целевая стабильность','Target stability'],reserve:['Ёмкость по еде и энергии','Food and energy capacity'],
  logistics:['Грузоподъёмность рейса','Delivery capacity'],
};

export function ColonyPanel({game}:{game:Game}) {
  const {t,l}=useText();
  const [worldId,setWorld]=useState('');
  const [region,setRegion]=useState(0);
  const [site,setSite]=useState('');
  const [material,setMaterial]=useState<Supply>('food');
  const [qty,setQty]=useState(35);
  const world=game.worlds.find(w=>w.id===worldId)??game.worlds[1]??game.worlds[0];
  const level=world?(game.surveys[world.id]??0):0;
  const colony=game.colonies.find(c=>c.id===site)??game.colonies[0];
  const freight=colony?transferQuote(game,colony,material,qty):null;
  const quote=world?landingQuote(game,world.id):null;
  const required=landingLaw(game);
  const missingLaw=required&&!game.laws.includes(required)?LAW_BY_ID.get(required):null;
  return <>
    <Panel title={t('Планетарная разведка','Planetary survey')}>
      {!isAtTarget(game)||!world?<p className="empty">{t('Планетарная разведка откроется по прибытии.','Planetary surveys become available upon arrival.')}</p>:<div className="panel-body">
        <div className="form-grid"><label>{t('Небесное тело','Celestial body')}<select value={world.id} onChange={e=>{setWorld(e.target.value);setRegion(0);}}>{game.worlds.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
        <Stat label={t('Зонды / аппараты / комплекты высадки','Probes / landers / settlement kits')} value={game.probes+' / '+game.landers+' / '+game.kit}/></div>
        <p>{world.known?t('Подтверждённая экзопланета. Параметры поверхности смоделированы.','Confirmed exoplanet. Surface parameters are simulated.'):t('Процедурный объект','Procedural object')} · {t('Разведка','Survey')} {level}/3</p>
        <div className="stats-grid">
          <Stat label={t('Тип объекта','World type')} value={level?l(WORLD_TYPES[world.type]):'—'}/>
          <Stat label={t('Орбита','Orbit')} value={level?number(world.orbit,3)+' AU':'—'}/>
          <Stat label={t('Гравитация','Gravity')} value={level>=2?number(world.gravity,2)+' g':'—'}/>
          <Stat label={t('Температура','Temperature')} value={level>=2?number(world.temperature)+' K':'—'}/>
          <Stat label={t('Орбитальный период','Orbital period')} value={level>=2?number(world.period,1)+' d':'—'}/>
          <Stat label={t('Давление','Pressure')} value={level>=2?number(world.pressure,2)+' atm':'—'}/>
        </div>
        {game.surveying&&<p className="warning">{t('Работа зонда завершится через ','Probe operation completes in ')}{game.surveying.until-game.day} d</p>}
        <Order className="primary" command={{type:'survey',id:world.id}} disabled={level>=3||!!game.surveying||(level===0&&game.probes<1)}>
          {[t('Запустить зонд','Launch probe'),t('Изучить атмосферу','Survey atmosphere'),t('Картировать поверхность','Map surface'),t('Разведка завершена','Survey complete')][level]}
        </Order>
        {level===3&&quote&&<><div className="surface" aria-label={t('Регионы поверхности','Surface regions')}>{world.regions.map(r=><button key={r.id} data-terrain={r.type} className={region===r.id?'active':''} onClick={()=>setRegion(r.id)}>
          <b>{String(r.id+1).padStart(2,'0')}</b><span>{l(REGIONS[r.type])}</span><small>{t('Влага','Moisture')} {number(r.water*100)}%</small>
        </button>)}</div>
          <p className="minor">{t('Риск участка','Site hazard')} {number(world.regions[region].hazard*100)}% · {t('Поселенцы','Settlers')} {quote.settlers} · {t('Энергия','Energy')} {percentage(quote.energy,game.limits.energy)} · {t('Еда','Food')} {percentage(quote.food,game.limits.food)}</p>
          {missingLaw&&<p className="warning">{t('Для высадки требуется закон','Landing requires the law')} · {l(missingLaw.name)}</p>}
          <Order className="primary" command={{type:'land',id:world.id,region}} disabled={!canLand(game,world.id,region)||!canPay(game,{energy:quote.energy,food:quote.food})}>{t('Основать поселение','Found settlement')}</Order>
        </>}
      </div>}
    </Panel>
    {colony&&<>
      <Panel title={t('Управление поселением','Settlement operations')} action={<select aria-label={t('Поселение','Settlement')} value={colony.id} onChange={e=>setSite(e.target.value)}>{game.colonies.map(c=><option key={c.id} value={c.id}>{(game.colonyWorlds[c.world]?.name??c.world)+' / '+(c.region+1)}</option>)}</select>}>
        <div className="panel-body">
          <div className="stats-grid">
            <Stat label={t('Население / жильё','Population / housing')} value={colony.population+' / '+colony.habitat}/>
            <Stat label={t('Энергия','Energy')} value={unlimitedSupplies(game)?'∞':number(colony.stores.energy,1)+' / '+settlementLimits(colony).energy} detail={signed(colony.flow.energy,2)+' / d'}/>
            <Stat label={t('Еда','Food')} value={unlimitedSupplies(game)?'∞':number(colony.stores.food,1)+' t / '+settlementLimits(colony).food+' t'} detail={signed(colony.flow.food,2)+' t / d'}/>
            <Stat label={t('Стабильность','Stability')} value={number(colony.stability)+'%'}/>
            <Stat label={t('Самодостаточность','Self-sufficiency')} value={colony.sustained+' / 730 d'}/>
          </div>
          <div className="inline wrap"><select aria-label={t('Груз','Cargo')} value={material} onChange={e=>setMaterial(e.target.value as Supply)}>{SUPPLIES.map(k=><option key={k} value={k}>{l(STORES[k])}</option>)}</select>
            <input aria-label={t('Количество груза','Cargo quantity')} type="number" min={1} value={qty||''} onChange={e=>setQty(Number(e.target.value))}/>
            <Order command={{type:'transfer',colony:colony.id,key:material,quantity:qty}} disabled={!freight?.available}>{t('Отправить груз с орбиты','Send cargo from orbit')}</Order></div>
          {game.campaign.recognized.includes(colony.id)&&<div className="setup-inset">
            <strong>{t('Погрузка на корабль','Load onto the ship')}</strong>
            <p>{game.campaign.staged?t('Поселение отдаёт только излишек сверх своего резерва.','The settlement releases only surplus above its protected reserve.'):t('Завершите переговоры после победы, чтобы открыть погрузку.','Complete the post-victory negotiations to unlock loading.')}</p>
            <div className="inline wrap">{SUPPLIES.map(key=>{
              const quote=loadQuote(game,colony,key);
              return <Order key={key} command={{type:'loadSurface',colony:colony.id,key}} disabled={!quote.available}>
                {l(STORES[key])} · {percentage(quote.transfer,game.limits[key])}
              </Order>;
            })}</div>
          </div>}
          {freight&&<p className="minor">{t('Предел рейса','Delivery limit')} {freight.maximum} · {t('Энергия на рейс','Delivery energy')} {freight.delivery} · {t('Износ аппаратов','Lander wear')} {number(game.landingWear)}%</p>}
          {colony.queue.map((b,i)=><div className="label-meter" key={i}><span>{l(BUILDING_BY_ID.get(b.id)!.name)} <b>{number(b.remaining)} d</b></span><Meter value={(1-b.remaining/BUILDING_BY_ID.get(b.id)!.days)*100}/></div>)}
        </div>
      </Panel>
      <Panel title={t('Строительство','Construction')}>
        {BUILDINGS.map(b=><div className="list-row" key={b.id}><div><strong>{l(b.name)} · {colony.buildings[b.id]??0}</strong>
          <small>{t('Энергия на строительство','Construction energy')} {b.energy} · {b.days} d · {l(buildingEffects[b.effect])} +{number(b.gain,2)}</small></div>
          <Order command={{type:'build',colony:colony.id,id:b.id}} disabled={!colony.population||!unlimitedSupplies(game)&&colony.stores.energy<b.energy||colony.queue.length>=12}>{t('Построить','Build')}</Order></div>)}
      </Panel>
    </>}
  </>;
}
