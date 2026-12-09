import type { CaptainProfile } from './captains';
import type { Pair } from './catalog';
import type { EventDefinition, EventOption } from './content';
import type { Game } from './state';

const text=(ru:string,en:string):Pair=>[ru,en];
export const PRESETS = [
  {id:'mira', profile:{first:'Mira',last:'Volkov',gender:'female',age:36,specialty:1,skills:['maintenance'],traits:['pragmatic']},
    hook:text('Когда-то Мира подписала приказ закрыть жилой отсек. В полёте её решение снова потребует свидетелей.','Mira once signed an order to seal a habitat. During the voyage that decision will need witnesses again.')},
  {id:'ren',profile:{first:'Ren',last:'Sato',gender:'male',age:42,specialty:6,skills:['scouting'],traits:['cautious']},
    hook:text('Рэн проигнорировал чужой сигнал бедствия. Теперь он узнаёт позывной пилота, которого считал погибшим.','Ren ignored another pilot’s distress call. Now he recognizes the call sign of someone he thought he had lost.')},
  {id:'amara',profile:{first:'Amara',last:'Okafor',gender:'female',age:39,specialty:3,skills:['mediation'],traits:['empathetic']},
    hook:text('Амара обещала место на борту людям, которых вычеркнули из списка. Одна из семей добилась посадки.','Amara promised berths to people struck from the manifest. One of those families made it aboard.')},
  {id:'ilya',profile:{first:'Ilya',last:'Petrov',gender:'male',age:46,specialty:0,skills:['firstAid'],traits:['hardline']},
    hook:text('Илья сохранил допуски своего прежнего командования. На борту знают, какие приказы он тогда выполнял.','Ilya retained his old command credentials. People aboard know the orders he once carried out.')},
] satisfies {id:string;profile:CaptainProfile;hook:Pair}[];

export const PAST = [
  {id:'rescue',name:text('Возглавил эвакуацию','Led an evacuation'),description:text('Вы спасли людей, но кто-то остался за шлюзом.','You saved lives, but someone stayed behind the hatch.'),specialty:5,skill:'firstAid',trait:'empathetic'},
  {id:'strike',name:text('Защитил бастующие вахты','Defended striking watches'),description:text('Вы нарушили приказ и заручились поддержкой рабочих.','You broke an order and won the workers’ support.'),specialty:3,skill:'mediation',trait:'resolute'},
  {id:'order',name:text('Удержал корабль в кризисе','Held the ship through a crisis'),description:text('Вы сохранили управление ценой недоверия части команды.','You kept command at the cost of part of the crew’s trust.'),specialty:0,skill:'maintenance',trait:'hardline'},
] as const;

export type CampaignState = {closed:boolean;recognized:string[];expansion:'none'|'accord'|'charter';staged:boolean;heir:{parent:number;first:string}|null};
export const newCampaign=():CampaignState=>({closed:false,recognized:[],expansion:'none',staged:false,heir:null});

const pick=(ru:string,en:string,fact:Pair,effects:EventOption['effects']={}):EventOption=>({label:text(ru,en),note:fact,effects});
const chapter=(id:string,title:Pair,body:Pair,options:EventOption[]):EventDefinition=>({id,title,body,options,year:0,role:1,channel:'command'});
export const CHAPTERS = [
  chapter('colony-order',text('Земля оставляет за собой последнее слово','Earth reserves the final word'),
    text('Корабль принял земной пакет, отправленный вслед за стартом. Наземный совет предлагает признать будущую колонию только при сохранении его полномочий. Пассажиры требуют подписать устав до рождения первого поколения в полёте.','A package sent soon after departure has arrived. Earth will recognize the future settlement only if its authority survives. The passengers want a charter before the first shipborn generation.'),
    [pick('Признать мандат Земли','Recognize Earth’s mandate',text('Первый закон колонии рассмотрит земная комиссия.','Earth’s commission will review the first colonial law.')),
     pick('Передать будущей колонии право на свой устав','Let the settlement write its own charter',text('Совет Земли оспорит право мостика назначать местную власть.','Earth will contest the bridge’s right to appoint surface authorities.'))]),
  chapter('colony-audit',text('Чьи фамилии в первом списке','Names on the first list'),
    text('Земная комиссия включила семьи спонсоров в первую посадочную группу. Вахты собрали другой список и откажутся помогать, пока не увидят обоснование.','Earth put sponsor families on the first lander. The watches drew up a competing list and want an explanation before they cooperate.'),
    [pick('Сохранить список комиссии','Keep the commission’s list',text('Первая группа будет меньше. Делегаты смогут оспорить назначение.','The first landing group will be smaller. Delegates can contest the appointment.'),{trust:-11}),
     pick('Открыть список для пересмотра','Open the list for review',text('Первая высадка потребует голосования по гражданскому уставу.','The first landing requires a vote on the civil charter.'))]),
  chapter('colony-seal',text('Кто подписывает от имени колонии','Who can sign for the colony'),
    text('Земные чиновники отказались заверить отдельный устав. У экипажа есть право провести свой референдум, но без поддержки вахт высадка сорвётся.','Earth refuses to sign a separate charter. The crew can hold its own referendum, but without watch support the landing will stall.'),
    [pick('Потребовать референдум перед высадкой','Require a referendum before landing',text('Перед высадкой нужно принять «Свободу собраний».','Enact Freedom of Assembly before landing.')),
     pick('Признать временную власть мостика','Recognize interim bridge authority',text('Высадка остаётся открытой. Поселение сохранит право удерживать свой резерв.','Landing stays open. The settlement keeps the right to retain its own reserve.'),{idea:-7})]),
  chapter('ark-call',text('Ковчег без планеты','An ark without a world'),
    text('Земля погибла. В полосе помех появился позывной «Меридиана»: его жилой отсек разгерметизирован. Приютить пассажиров можно только вскрыв отсек запасов. Если разойтись, команда «Меридиана» передаст координаты проверенной площадки.','Earth is gone. Meridian breaks through the interference: its habitat has failed. Taking passengers aboard requires opening the reserve bay. If you part ways, Meridian can share the coordinates of a verified site.'),
    [pick('Принять людей «Меридиана»','Take Meridian’s people aboard',text('Часть еды уходит на приём. Выжившие останутся на корабле и потребуют места в колонии.','Reception uses food. Survivors stay aboard and will ask for land rights.'),{food:-43,hull:-4}),
     pick('Сохранить дистанцию и взять карту','Keep distance and take the map',text('На первой планете одна стадия разведки будет уже выполнена. При следующей встрече «Меридиан» попросит ответную помощь.','The first world already has one survey stage logged. Meridian will ask for help at the next encounter.'))]),
  chapter('ark-berths',text('Пассажиры второго ковчега','Passengers from the second ark'),
    text('Выжившие требуют равного права на землю. Ваши пассажиры готовы поделиться местами только при общем уставе. Временный статус даст кораблю время, но оставит часть людей без права голоса.','Survivors demand equal land rights. Your passengers will share berths only under a common charter. Temporary status buys time and leaves some people without a vote.'),
    [pick('Выдать гражданство условием высадки','Make citizenship a landing condition',text('Первую высадку откроет закон «Гражданство по рождению».','Birthright Citizenship will unlock the first landing.')),
     pick('Сохранить статус гостей','Keep them as guests',text('Высадка доступна. Часть выживших уйдёт с борта при первой высадке, даже если место ещё неустойчиво.','Landing stays open. Some survivors will depart on the first landing even if it is still unstable.'),{trust:-8})]),
  chapter('ark-debt',text('Ответ «Меридиану»','Meridian’s debt'),
    text('Ковчег, передавший карту, просит часть запасов. Мостик может оплатить помощь сразу или пообещать первую поставку с будущего поселения.','The ark that shared its map needs provisions. The bridge can pay now or promise the first shipment from the future settlement.'),
    [pick('Выделить пайки сейчас','Send rations now',text('Долг погашен. Первая колония сможет отправлять запасы кораблю.','The debt is settled. The first colony can export to the ship.'),{food:-69}),
     pick('Обещать помощь с поверхности','Promise aid from the surface',text('Первую партию еды получит «Меридиан». После выплаты откроется снабжение корабля.','Meridian receives the first food shipment. Exports to your ship open once the debt is paid.'))]),
  chapter('prison-log',text('Журнал конвоя','The escort’s ledger'),
    text('В журнале тюремного конвоя указано, кто продавал свободные места. Сжечь журнал значит защитить беглецов от поиска по именам. Сохранить его значит оставить доказательства для суда и список на борту.','The prison escort ledger names those who sold empty berths. Burning it protects fugitives from being traced by name. Keeping it preserves evidence and leaves a list aboard.'),
    [pick('Передать журнал независимым свидетелям','Give the ledger to independent witnesses',text('В следующей главе свидетели смогут потребовать открытый суд.','Witnesses can demand a public hearing in the next chapter.')),
     pick('Уничтожить список','Destroy the roster',text('Конвой потеряет имена. Вахты потребуют письменных гарантий от нового командования.','The escort loses the names. The watches will demand written guarantees from the new command.'))]),
  chapter('prison-trial',text('Последний караул','The last guard'),
    text('Люди из журнала узнали бывшего надзирателя в грузовой вахте. Свидетели хотят суда. Вахта согласится передать человека только гражданскому омбудсмену.','Witnesses recognize a former guard on cargo duty. They want a hearing. The watch will transfer him only to a civilian ombudsman.'),
    [pick('Созвать суд с гражданским надзором','Convene a hearing with civilian oversight',text('До принятия закона об омбудсмене мостик ограничен в изменении строя.','Government reform requires a civilian ombudsman first.')),
     pick('Оставить его под поручительством вахты','Leave him under his watch’s guarantee',text('Вахта сохраняет голос в политике. Перед первой высадкой потребуется открытый порядок распределения еды.','The watch keeps its political voice. The first landing requires a public ration ledger.'))]),
  chapter('prison-vow',text('Обещание вахт','The watches’ pledge'),
    text('Имена исчезли, но страх остался. Беглецы предлагают общий реестр пайков. Старшие вахты хотят вместо этого получить право назначать коменданта запасов.','The names are gone, but the fear remains. The fugitives want a public ration register. Senior watches instead want the right to appoint a quartermaster.'),
    [pick('Принять обязательство открыть ведомость','Commit to an open ration ledger',text('Первая высадка требует открытой ведомости пайков.','The first landing requires the Public Ration Ledger.')),
     pick('Отдать запасы старшим вахтам','Entrust reserves to senior watches',text('Мостик получит сокращённый паёк и потеряет часть поддержки.','Reduced rations take effect and the bridge loses support.'),{trust:-9})]),
  chapter('dynasty-oath',text('Присяга наследнику','The oath of succession'),
    text('Новая монархия требует назвать преемника. Старшие вахты готовы принять сына капитана, если за назначением останется запись, доступная домам и пассажирам.','The new monarchy must name a successor. Senior watches will accept the captain’s son if the appointment is entered in a public record.'),
    [pick('Назначить сына наследником','Name the captain’s son',text('При вакансии сын примет фамилию и мандат династии.','The son inherits the family name and mandate when the command becomes vacant.')),
     pick('Поручить назначение совету домов','Leave succession to the houses',text('Без названного наследника нового капитана подберёт совет.','Without a named heir, the council chooses the next captain.'))]),
  chapter('assembly-oath',text('Две урны','Two ballot boxes'),
    text('Впервые голосование проводят отдельно по жилым секциям. Один сектор требует открытых списков, другой опасается давления старших вахт.','The first votes are organized by habitat. One sector wants public rolls; another fears pressure from senior watches.'),
    [pick('Сделать голосование тайным','Use a secret ballot',text('В следующем голосовании поддержанные фракции не смогут добавить капитану голоса.','Endorsed factions lose their bonus in the next confidence review.')),
     pick('Сохранить открытые делегации','Keep the open delegations',text('Решение останется зависимым от влияния фракций.','Faction influence will still affect the review.'))]),
  chapter('council-oath',text('Места в совете','Seats on the council'),
    text('Совет спорит, получат ли места представители всех секций или только люди с подтверждёнными профессиями. Регламент определит, чей голос решает в спорном назначении.','The council is divided over whether every sector gets a seat or only certified specialists qualify. The rules will decide which voices matter in contested appointments.'),
    [pick('Закрепить места за секциями','Give seats to the habitats',text('При пересмотре мандата доверие секций получит больше веса.','Public trust weighs more in mandate reviews.')),
     pick('Доверить места специалистам','Give seats to specialists',text('Совет сохранит преимущество знания перед доверием.','Knowledge retains its advantage over popularity.'))]),
  chapter('command-oath',text('Преемственность вахты','Succession of the watch'),
    text('Старшая вахта хочет заранее готовить смену. Делегаты согласны, если учебный график не перекладывает нагрузку на пассажиров.','Senior watches want to train a successor. Delegates agree only if the schedule does not shift more work onto passengers.'),
    [pick('Сократить вахты для обучения','Shorten watches for training',text('Распорядок щадит корпус, но добавляет расход бортовой энергии.','The routine spares hull wear but increases onboard energy use.')),
     pick('Оставить прежнюю ротацию','Keep the existing watches',text('Строй сохраняет обычный график.','Command retains its existing schedule.'))]),
  chapter('earth-oath',text('Через доверенных представителей','By delegated authority'),
    text('В земной хартии найдено правило вакансии: до прихода нового распоряжения полномочия может подтвердить старшая вахта или совет представителей.','The Earth charter provides for a vacancy: senior watches or a representative panel can confirm a successor under delegated authority.'),
    [pick('Выбрать совет представителей','Choose a representative panel',text('Следующий пересмотр требует дополнительного месяца, но больше учитывает доверие.','The next review takes an extra month and weighs crew trust more heavily.')),
     pick('Оставить полномочия старшим вахтам','Keep authority with senior watches',text('Применяется ускоренная процедура мандата.','The expedited mandate procedure stays in force.'))]),
  chapter('hull-crossing',text('Граница усталости','The fatigue limit'),
    text('Инженеры обнаружили усталость силовой рамы. Они могут перераспределить работу на более щадящий режим или сохранить скорость ценой дальнейших повреждений.','Engineers detect fatigue in the load-bearing frame. They can adopt a gentler duty cycle or keep transit speed at the cost of further damage.'),
    [pick('Ввести щадящий режим','Adopt the gentle duty cycle',text('Износ замедляется. Крейсерская скорость уменьшается.','Wear slows and cruise speed falls.'),{speed:-.02}),
     pick('Сохранить скорость','Maintain speed',text('Рама теряет прочность. Следующие недели будут тяжелее для ремонтных вахт.','The frame takes permanent damage.'),{hull:-11,trust:-5})]),
  chapter('reserve-crisis',text('Чья очередь голодать','Whose rations go first'),
    text('Резерв близок к исчерпанию. Вахты предлагают растянуть его сокращённым пайком. Гражданские требуют оставить обычный паёк тем, кто работает и ухаживает за детьми.','Supplies are nearly gone. The watches want reduced rations to make the reserve last. Civilians demand regular meals for workers and caregivers.'),
    [pick('Перейти на сокращённый паёк','Adopt reduced rations',text('Политика пайков изменится сразу. Часть пассажиров отвернётся от мостика.','Rations change immediately. Some passengers turn against the bridge.'),{trust:-8}),
     pick('Держать обычный паёк','Keep regular rations',text('Доверие сохраняется ценой более быстрого истощения еды.','Public trust holds, at the cost of faster depletion.'),{food:-18})]),
  chapter('new-home',text('Дома и за горизонтом','A home and another horizon'),
    text('Поселение выдержало 730 дней и может жить само. Наземный совет готов проводить корабль дальше, но просит решить, кто получит право на местные запасы.','The settlement has sustained itself for 730 days. Its council will help the ship depart but wants agreement over control of local supplies.'),
    [pick('Закончить экспедицию здесь','End the expedition here',text('Победа зафиксирована. Ход этой партии завершится.','Victory is recorded and the campaign ends here.')),
     pick('Продолжить по соглашению с поселением','Continue with a settlement accord',text('Следующая глава определит, сколько избытка можно увозить.','The next chapter determines how much surplus can leave the surface.')),
     pick('Продолжить по уставу снабжения','Continue under a supply charter',text('Корабль получит приоритет при погрузке. На поверхности потребуют встречных гарантий.','The ship gains loading priority. Settlers will demand guarantees in return.'))]),
  chapter('outward-terms',text('Цена следующего старта','The cost of another departure'),
    text('Наземная команда может подготовить груз только после того, как установит собственный неприкосновенный остаток. Делегаты предлагают либо жёсткий резерв, либо больше груза ценой ответственности за перебои.','The ground team can prepare cargo only after setting a protected local reserve. Delegates offer a strict reserve or a larger shipment with liability for shortages.'),
    [pick('Признать неприкосновенный резерв','Protect the surface reserve',text('Погрузка сохраняет больший запас для колонии.','Loading preserves a larger reserve on the surface.')),
     pick('Принять ускоренную погрузку','Approve priority loading',text('Доступно больше излишков, но каждая крупная отправка подрывает местную стабильность.','More surplus is available, but large shipments strain local stability.'))]),
  chapter('outward-guarantee',text('Залог следующего рейса','A guarantee for the next voyage'),
    text('Поселение оспаривает право корабля забирать запасы первым. Делегаты готовы уступить, если тот же порядок будет обсуждаться публично на следующей планете.','The settlement disputes the ship’s first claim on supplies. Delegates will accept it if the next world can debate the same arrangement in public.'),
    [pick('Принять гарантию публичных слушаний','Guarantee public hearings',text('Действует приоритет погрузки. Для следующей высадки потребуются открытые слушания.','Priority loading takes effect. Public Hearings becomes a condition of the next landing.')),
     pick('Вернуть поселению право на резерв','Restore the settlement’s reserve rights',text('Действует увеличенный местный резерв. Условие о слушаниях снято.','A larger surface reserve is protected. The hearing requirement is dropped.'))]),
  chapter('outward-arrival',text('Связь между двумя берегами','A link between two shores'),
    text('Корабль достиг второй системы. Люди спорят, сохранить ли правила первого поселения или дать новому миру отдельный устав.','The vessel has reached a second system. The crew debates whether to keep the first settlement’s rules or offer the new world its own charter.'),
    [pick('Потребовать общего устава','Require a common charter',text('Следующая высадка требует свободы собраний.','The next landing requires Freedom of Assembly.')),
     pick('Оставить решение второму миру','Leave the decision to the second world',text('Поселение может начать работу сразу после разведки.','The next settlement can begin immediately after survey.'),{idea:-6})]),
];

const histories=[
  ['mira',text('Свидетели закрытого отсека','Witnesses at the sealed hatch'),text('Рабочий просит открыть журнал отсека, который Мира велела закрыть. Если сделать записи публичными, капсулу с показаниями сможет прочесть и делегация будущей колонии.','A worker asks Mira to open the record of the habitat she ordered sealed. Making it public also gives the future settlement access to the testimony.')],
  ['ren',text('Пропущенный позывной','The unanswered call sign'),text('Среди старых записей Рэн узнаёт голос пилота, которого оставил без помощи. Навигационная вахта требует объяснить, можно ли теперь отклоняться от курса ради других.','Ren recognizes a pilot he left without help. Navigation asks whether the ship should divert for others now.')],
  ['amara',text('Фамилия вне списка','The unlisted surname'),text('Одна семья напоминает Амаре, что получила место по её обещанию. Другие боятся, что старые обещания снова будут важнее общего порядка.','A family reminds Amara they boarded on her promise. Others fear old promises will again take priority over common rules.')],
  ['ilya',text('Старые ключи командования','The old command keys'),text('Вахта просит Илью уничтожить запасные допуски и передать архив свидетелям. С ними командование сможет сохранить привилегии, даже если люди потребуют смены строя.','The watch asks Ilya to destroy his old credentials and release the records. Keeping them lets command preserve its privileges even if people demand reform.')],
  ['custom',text('Чей приказ остался в прошлом','An order from your past'),text('Люди, летевшие рядом с капитаном до старта, приносят свидетельства о его прежнем решении. Они предлагают записать его в общий журнал или дать капитану самому решать, что увидят будущие поколения.','People who knew the captain before launch bring testimony about a past decision. They want it in the public record, or the captain can decide what future generations see.')],
] as const;
for(const [id,title,body] of histories) {
  CHAPTERS.push(chapter('personal-'+id,title,body,[
    pick('Дать свидетелям право на запись','Let the witnesses enter their account',text('Свидетели смогут потребовать открытого разбирательства в следующей главе.','Witnesses can demand an open hearing in the next chapter.')),
    pick('Оставить запись в закрытом архиве','Seal the record',text('Следующая глава начнётся с утечки, и вахта потребует ограничений власти.','A leak will open the next chapter and the watches will demand limits on command.'))]));
}
CHAPTERS.push(
  chapter('mira-testimony',text('Четыре незакрытых имени','Four names left off'),
    text('Запись Миры дошла до семей. Они нашли в ней имена людей, которым обещали помощь после закрытия отсека. Дайте делегатам право проверять каждый новый список или оставьте ответственность на мостике.','Mira’s record reached the families. They found people promised help after the hatch closed. Give delegates review of new manifests or keep responsibility on the bridge.'),
    [pick('Дать делегатам право проверки','Give delegates a right of review',text('Перед первой высадкой понадобится независимый аудит.','Independent Audit becomes a condition of the first landing.')),
     pick('Взять ответственность на себя','Take responsibility on the bridge',text('Высадка остаётся доступной. Часть семей перестанет доверять капитану.','Landing remains available. Some families withdraw their trust.'),{trust:-11})]),
  chapter('ren-rendezvous',text('Курс для второго пилота','A course for the second pilot'),
    text('Старая запись Рэна содержит проход между слоями помех. Путь длиннее, зато даёт карту первого мира. Быстрый проход оставляет экипаж без этой карты.','Ren’s old recording reveals a route through the interference. It is slower but yields a map of the first world. The fast passage leaves the crew without it.'),
    [pick('Пройти по маршруту пилота','Follow the pilot’s route',text('Скорость упадёт. Первая планета получит один этап разведки.','Cruise slows. The first world gains a survey stage.')),
     pick('Оставить прямой курс','Keep the direct course',text('Сохраняется скорость. Картировать придётся самостоятельно.','Keep the current speed and survey the site yourself.'))]),
  chapter('amara-names',text('Слова до посадки','Words before boarding'),
    text('Семья Амары боится, что при нехватке еды от неё откажутся первой. Общая норма защитит семью, но потребует от всех терпеть ограничения.','Amara’s family fears it will be the first abandoned when food runs short. A common ration protects the family but asks everyone to accept limits.'),
    [pick('Согласовать общий сокращённый паёк','Agree a reduced common ration',text('Будет действовать сокращённый паёк для всех.','Reduced rations apply to everyone.')),
     pick('Отдать списки гражданскому совету','Give the lists to the civic council',text('Понадобится жилищный закон перед высадкой.','Housing Allocation will be required for landing.'))]),
  chapter('ilya-file',text('Ключ перед свидетелями','A key in front of witnesses'),
    text('Совет требует проверить старый ключ Ильи. Сдать его можно вместе с журналом приказов либо сохранить за командованием до принятия нового порядка.','The council wants Ilya’s old key audited. He can surrender it with the orders log or keep it with command until a new constitution is in place.'),
    [pick('Передать ключ и журнал совету','Hand the key and log to the council',text('Мостик получит поддержку свидетелей.','Witnesses will back the bridge.')),
     pick('Сохранить ключ до реформы','Keep the key until reform',text('Для реформы сначала понадобится независимый аудит.','Independent Audit becomes a prerequisite for reform.'))]),
  chapter('personal-hearing',text('Показания перед экипажем','Testimony before the crew'),
    text('После открытия записи свидетели согласны передать решение гражданам. Они просят включить этот принцип в устав, прежде чем капитан сможет объявить политическую реформу.','After the record opened, witnesses ask for a civil hearing before the captain can call a constitutional reform.'),
    [pick('Признать право на слушания','Recognize the right to a hearing',text('Смена строя требует закона «Открытые слушания».','A government reform needs Public Hearings.')),
     pick('Вынести решение на мостике','Let the bridge rule on the case',text('Запрет на реформу снят. Недовольные смогут потребовать пересмотра мандата.','Reform is unrestricted. Opponents may demand a mandate review.'),{trust:-13})]),
  chapter('personal-leak',text('Запись ушла по секциям','The record is circulating'),
    text('Скопированные записи начали читать по всему кораблю. Делегаты хотят ограничить запросы мостика к личной переписке.','Copies are circulating throughout the ship. Delegates want limits on the bridge’s access to private correspondence.'),
    [pick('Защитить переписку законом','Protect correspondence by law',text('Для смены строя сначала потребуется «Тайна переписки».','Government reform requires Communications Privacy.')),
     pick('Объявить записи частным делом','Treat the record as a private matter',text('Вахта теряет доверие, но сохраняет право предложить реорганизацию.','Trust drops, but the watch can still propose reorganization.'),{trust:-17})])
);

CHAPTERS.push(chapter('earth-news',text('Земля после старта','Earth after launch'),
  text('Старая администрация проиграла выборы. Новый совет признаёт будущую колонию только при передаче полного списка её жителей. Люди на борту считают, что обещали Земле отчёт, а не список детей.','The old administration lost the election. Its successor will recognize the colony only if it receives a complete list of inhabitants. The crew believes it promised a report, not a list of its children.'),
  [pick('Согласиться на открытый реестр','Accept an open register',text('Земля потребует аудит перед высадкой.','Earth will require an audit before landing.')),
   pick('Защитить имена жителей','Protect the residents’ names',text('Колония сохранит больший собственный резерв после победы.','The settlement retains a larger reserve after victory.'),{trust:-5})]));

CHAPTERS.push(
  chapter('corporate-oath',text('Чей голос в реестре','Whose vote is on the register'),
    text('Держатели контрактов хотят сохранить голоса за пайщиками. Поселенцы требуют, чтобы каждый рабочий сектор получил представителя.','Contract holders want to keep votes with the shareholders. Settlers demand that every working section gain representation.'),
    [pick('Зарезервировать голоса для пайщиков','Reserve votes for shareholders',text('Совет будет сильнее учитывать поддержанные фракции.','The council will give more weight to endorsed factions.')),
     pick('Включить представителей вахт','Seat watch representatives',text('При назначении капитана доверие будет весить больше.','Public trust weighs more in captain appointments.'))]),
  chapter('collective-oath',text('Смена мест за столом','Changing seats'),
    text('Коллегии нужно решить, сможет ли временный делегат вести дела несколько лет или вахты будут обязаны сменяться.','The collective must decide whether delegates keep their places for several years or rotate.'),
    [pick('Ввести ротацию вахт','Rotate the watches',text('Свободное место заполнят быстрее, но доверие меняется при каждой смене.','A vacancy fills faster, with a trust cost when command changes.'),{trust:-5}),
     pick('Доверить места опытным','Keep the experienced delegates',text('Совет сохранит обычный срок назначения.','The council keeps its usual appointment period.'))]),
  chapter('republic-oath',text('Срок до объявления','Time before publication'),
    text('Гражданский суд просит дать срок на возражения к новым законам. Если экипаж согласится, постановления будут вступать в силу позднее.','The civic court asks for time to object to new laws. If the crew agrees, decrees will take effect later.'),
    [pick('Дать суду время на возражения','Allow judicial objections',text('Рассмотрение закона или отмены займёт ещё месяц.','Enacting or repealing a law takes an additional month.')),
     pick('Утвердить текущий регламент','Keep the existing rules',text('Сохраняется двухмесячное обсуждение.','The two-month debate remains.'))]),
);

CHAPTERS.push(
  chapter('colony-delegates',text('Первая смена на поверхности','The first surface watch'),
    text('Дети, родившиеся после старта, требуют места в первой посадочной группе. У Земли и будущих поселенцев разные критерии. Список можно утвердить сейчас или дать будущим жителям право его пересмотреть.','People born after departure demand places on the first lander. Earth and the settlers use different criteria. Publish the list now, or give future residents a right to review it.'),
    [pick('Утвердить международный список','Ratify the international list',text('Первая посадочная группа ограничена 85 местами.','The first landing party is capped at 85.')),
     pick('Поручить список секциям корабля','Give the list to the ship’s habitats',text('Высадка остаётся доступной. Поселенцы потребуют оставить на поверхности увеличенный резерв.','Landing stays open. Settlers will insist on a larger protected surface reserve.'))]),
  chapter('ark-witness',text('Последние имена Земли','The last names of Earth'),
    text('В записи «Меридиана» уцелели имена людей из последнего наземного убежища. Потомки спорят, оставлять ли архив только свидетелям гибели Земли или передать его тем, кто заселит следующий мир.','Meridian’s recording contains names from the last shelter on Earth. The survivors dispute whether custody belongs to those who saw Earth fall or to those who will settle the new world.'),
    [pick('Учредить открытый архив','Found an open archive',text('Перед первой высадкой понадобится закон об открытых слушаниях.','The first landing requires Public Hearings.')),
     pick('Оставить архив выжившим','Leave the archive with the survivors',text('Уцелевшие передадут карты, заменяющие один этап разведки.','The survivors’ records complete one survey stage.'))]),
  chapter('prison-generation',text('Дети без приговора','Children without sentences'),
    text('Поколение, родившееся после побега, требует собственных документов. Некоторые вахты предлагают сохранить разницу между беглецами и их детьми, чтобы защитить последних от старых приговоров.','The generation born after the escape wants documents of its own. Some watch leaders want to distinguish fugitives from their children, hoping to shield the children from old sentences.'),
    [pick('Установить одинаковое гражданство','Establish equal citizenship',text('Перед первой высадкой нужно принять «Гражданство по рождению».','Birthright Citizenship is required before the first landing.')),
     pick('Поручить гражданство местному совету','Let the settlement grant citizenship',text('Поселенцы оставят больший резерв еды и энергии для тех, кого ещё не зарегистрировали.','Settlers will keep a larger supply reserve for people awaiting registration.'))]),
);

CHAPTERS.push(
  {...chapter('ward-closure',text('Закрыть жилой отсек','Close the habitat'),
    text('Лазарет переполнен. Люди из двух вахт заболели, и часть команды просит закрыть их жилой отсек. Переброска дежурных в отсек сохранит уход за больными, но придётся пожертвовать общими пайками.','The infirmary is full. Crew from two watches are ill, and some want to close their habitat. Reassigning staff would keep care available, but it would draw on shared rations.'),
    [pick('Перевести дежурных и выделить пайки','Reassign crew and allocate rations',text('Лазарет получит помощь. Выжившие смогут дать показания о причинах вспышки.','The infirmary gets help. Survivors will be able to testify about the outbreak.'),{food:-56,casualties:.008}),
     pick('Изолировать отсек','Isolate the habitat',text('Паёк останется на борту. Потери выше, семьи потребуют закрепить право на уход.','Rations stay aboard. Casualties are higher and families will demand a right to care.'),{casualties:.038,trust:-5})]),channel:'medical'},
  {...chapter('ward-inquiry',text('Кого допустят к разбирательству','Who can attend the inquiry'),
    text('Семьи и уцелевшие из закрытого отсека собрали показания. Они требуют, чтобы прежние решения разбирал гражданский омбудсмен. Вахты боятся, что дело станет поводом для смены строя.','Families and survivors have assembled testimony. They want a civilian ombudsman to investigate. The watches fear the inquiry could trigger a constitutional fight.'),
    [pick('Передать разбирательство омбудсмену','Refer the inquiry to an ombudsman',text('До принятия закона об омбудсмене смена строя заблокирована.','An ombudsman law is required before constitutional reform.')),
     pick('Оставить разбирательство у вахт','Leave the inquiry to the watches',text('Доверие падает. Начинается пересмотр мандата капитана.','Trust drops. A review of the captain’s mandate begins.'),{trust:-9,review:1})]),channel:'medical'},
);

export const decision=(g:Game,id:string)=>g.eventDecisions[id]?.option;
export function landingLaw(g:Game) {
  if(g.arrivals>=2&&decision(g,'outward-arrival')===0&&!g.laws.includes('assembly')) return 'assembly';
  if(g.campaign.recognized.length&&decision(g,'outward-guarantee')===0&&!g.laws.includes('deliberation')) return 'deliberation';
  if(g.colonies.length) return undefined;
  if(decision(g,'earth-news')===0&&!g.laws.includes('audit')) return 'audit';
  if(decision(g,'mira-testimony')===0&&!g.laws.includes('audit')) return 'audit';
  if(decision(g,'amara-names')===1&&!g.laws.includes('housing')) return 'housing';
  if((decision(g,'colony-audit')===1||decision(g,'colony-seal')===0)&&!g.laws.includes('assembly')) return 'assembly';
  if((decision(g,'ark-berths')===0||decision(g,'prison-generation')===0)&&!g.laws.includes('citizens')) return 'citizens';
  if((decision(g,'prison-trial')===1||decision(g,'prison-vow')===0)&&!g.laws.includes('trade')) return 'trade';
  if(decision(g,'ark-witness')===0&&!g.laws.includes('deliberation')) return 'deliberation';
}
export function reformLaw(g:Game) {
  if(decision(g,'ilya-file')===1&&!g.laws.includes('audit')) return 'audit';
  if((decision(g,'prison-trial')===0||decision(g,'ward-inquiry')===0)&&!g.laws.includes('ombudsman')) return 'ombudsman';
  if(decision(g,'personal-hearing')===0&&!g.laws.includes('deliberation')) return 'deliberation';
  if(decision(g,'personal-leak')===0&&!g.laws.includes('privacy')) return 'privacy';
}
export const originChapter={colony:'colony-order',archive:'ark-call',exodus:'prison-log'} as const;

export function nextChapter(g:Game) {
  const opening=originChapter[g.setup.scenario];
  const chosen=decision(g,opening);
  const due=(id:string,after:number)=>g.day>=(g.eventDecisions[id]?.day??Infinity)+after;
  const personal='personal-'+(g.setup.captainStory??'custom');
  const second=g.setup.scenario==='colony'?(chosen===0?'colony-audit':'colony-seal'):g.setup.scenario==='archive'?
    (chosen===0?'ark-berths':'ark-debt'):(chosen===0?'prison-trial':'prison-vow');
  const method=['command','earth','crew','council','council','council','crew','dynasty'][g.government];
  const oath=['command-oath','earth-oath','assembly-oath','council-oath','corporate-oath','collective-oath','republic-oath','dynasty-oath'][g.government];
  const previousHeirDecision=g.eventDecisions['dynasty-oath'];
  if(method==='dynasty'&&g.captainActive&&previousHeirDecision&&previousHeirDecision.day<g.captain.appointed) return 'dynasty-oath';
  const candidates=[
    g.campaign.expansion!=='none'&&!g.campaign.staged?(g.campaign.expansion==='accord'?'outward-terms':'outward-guarantee'):null,
    g.arrivals>=2&&g.flight.phase==='orbit'&&g.campaign.expansion!=='none'?'outward-arrival':null,
    g.day>=30?opening:null,
    chosen!==undefined&&due(opening,30)?second:null,
    g.day>=90&&g.captains.length===1?personal:null,
    due(personal,30)?decision(g,personal)===1?'personal-leak':personal==='personal-mira'?'mira-testimony':personal==='personal-ren'?'ren-rendezvous':personal==='personal-amara'?'amara-names':personal==='personal-ilya'?'ilya-file':'personal-hearing':null,
    g.day>=180&&g.captainActive?oath:null,
    g.setup.scenario==='colony'&&g.day>=720?'earth-news':null,
    !g.colonies.length&&g.day>=2520?{colony:'colony-delegates',archive:'ark-witness',exodus:'prison-generation'}[g.setup.scenario]:null,
    g.day>=3990&&g.stores.food/g.limits.food<.83?'ward-closure':null,
    due('ward-closure',30)?'ward-inquiry':null,
    g.hull/g.hullMax<.73?'hull-crossing':null,
    g.stores.food/g.limits.food<.29?'reserve-crisis':null,
  ];
  return candidates.find(id=>id&&decision(g,id)===undefined)??null;
}
