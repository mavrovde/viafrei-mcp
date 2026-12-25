/**
 * The words for the lists cities publish of their own places and rules (taxi ranks, residents' zones, one-way streets):
 * a kind's name in the seven languages, and what is said where a list holds nothing. A kind not named here is said by the
 * name its source gives it (road-context.ts).
 */
import type { Language } from "../presentation.js";

type CityListKind =
  | "residents_parking" | "parking_zone" | "parking_ticket" | "motorhome_parking" | "bike_parking" | "bike_service" | "taxi_rank" | "mobility_station"
  | "one_way_street" | "traffic_sign" | "cycle_route" | "cycle_junction" | "cycle_path" | "ticket_machine" | "ticket_office";

export type CityListWords = {
  /** Each kind in the plural, as it begins a line. */
  names: Readonly<Record<CityListKind, string>>;
  /** A kind's line: its name, its radius and how many there are. */
  head: string;
  /** Where the place asked lies in the zone listed. */
  inside: string;
  residents: string;
  /** The publisher's own date of an entry. */
  stated: string;
  none: string;
  /** How far such a list is searched, once after every kind with none. */
  searched: string;
  /** The kinds the API had no room to read. */
  leftOut: string;
  failed: string; around: string; needsPlace: string;
  oneWay: string; notOneWay: string;
};

/** Built per call, so its words are no module-level table. */
export function cityListWords(language: Language): CityListWords {
  const words: Readonly<Record<Language, CityListWords>> = {
    de: {
      names: {
        residents_parking: "Bewohnerparkzonen", parking_zone: "Bewirtschaftete Parkzonen", parking_ticket: "Parkscheinautomaten", motorhome_parking: "Wohnmobilstellplätze",
        bike_parking: "Fahrradabstellplätze", bike_service: "Fahrradservice (Reparatur, Luft, E-Bike-Laden, Trinkwasser)", taxi_rank: "Taxistände", mobility_station: "Mobilitätsstationen",
        one_way_street: "Einbahnstraßen", traffic_sign: "Verkehrszeichen", cycle_route: "Radrouten", cycle_junction: "Knotenpunkte im Radnetz", cycle_path: "Radwege",
        ticket_machine: "Fahrkartenautomaten", ticket_office: "Fahrkartenverkaufsstellen",
      },
      head: "{kind} im Umkreis von {d} ({n})",
      inside: "der Ort liegt darin",
      residents: "Ob man dort auch ohne Bewohnerausweis parken darf, sagen die Schilder vor Ort",
      stated: "Stand laut Herausgeber",
      none: "{kind}: In den Listen der Städte, die uns vorliegen, ist hier in der Nähe keiner dieser Einträge. Nur einzelne Städte veröffentlichen solche Listen; es kann dort trotzdem welche geben.",
      searched: "In diesen Listen wird nur in kleinem Umkreis gesucht (meist 500 m, bei einzelnen Arten mehr); radius_km vergrößert ihn nicht. Bitte noch einmal mit einem Ort näher am Ziel fragen.",
      leftOut: "Für diese Antwort nicht gelesen: {kinds}. Ob es sie hier gibt, wissen wir nicht.",
      failed: "{kind}: gerade nicht abrufbar.",
      around: "In der Nähe von {place}:",
      needsPlace: "Diese Plätze liegen in Orten, nicht an einer Autobahn: bitte place oder lat/lon statt road angeben.",
      oneWay: "Einbahnstraße laut Stadt",
      notOneWay: "„{street}“ ist nicht unter den {read} von {total} Einbahnstraßen, die hier gelesen wurden. Ob sie eine ist, wissen wir nicht.",
    },
    en: {
      names: {
        residents_parking: "Residents' parking zones (Bewohnerparken)", parking_zone: "Managed parking zones", parking_ticket: "Parking ticket machines", motorhome_parking: "Motorhome places",
        bike_parking: "Bicycle parking", bike_service: "Bicycle services (repair, air, e-bike charging, drinking water)", taxi_rank: "Taxi ranks", mobility_station: "Mobility stations",
        one_way_street: "One-way streets", traffic_sign: "Traffic signs", cycle_route: "Cycle routes", cycle_junction: "Numbered cycle junctions", cycle_path: "Cycle paths",
        ticket_machine: "Ticket machines", ticket_office: "Ticket offices",
      },
      head: "{kind} within {d} ({n})",
      inside: "the place lies inside it",
      residents: "Whether you may park there without a resident's permit is on the signs on site",
      stated: "publisher's date",
      none: "{kind}: the city lists we hold have no such entry near here. Only some cities publish such lists; there may still be some.",
      searched: "These lists are searched only within a short distance (usually 500 m, more for some kinds); radius_km does not widen it. Ask again with a place nearer to where you are looking.",
      leftOut: "Not read for this answer: {kinds}. Whether there are any here, we do not know.",
      failed: "{kind}: not available right now.",
      around: "Near {place}:",
      needsPlace: "These places are in towns, not along a motorway: pass place or lat/lon instead of road.",
      oneWay: "One-way street according to the city",
      notOneWay: "\"{street}\" is not among the {read} of {total} one-way streets read here. Whether it is one, we do not know.",
    },
    ru: {
      names: {
        residents_parking: "Зоны парковки для жителей (Bewohnerparken)", parking_zone: "Зоны регулируемой парковки", parking_ticket: "Паркоматы", motorhome_parking: "Места для автодомов",
        bike_parking: "Велопарковки", bike_service: "Услуги для велосипедистов (ремонт, насос, зарядка, питьевая вода)", taxi_rank: "Стоянки такси", mobility_station: "Станции мобильности",
        one_way_street: "Улицы с односторонним движением", traffic_sign: "Дорожные знаки", cycle_route: "Веломаршруты", cycle_junction: "Нумерованные узлы велосети", cycle_path: "Велодорожки",
        ticket_machine: "Билетные автоматы", ticket_office: "Билетные кассы",
      },
      head: "{kind} в радиусе {d} ({n})",
      inside: "место находится внутри неё",
      residents: "Можно ли парковаться там без разрешения жителя, указано на знаках на месте",
      stated: "дата издателя:",
      none: "{kind}: в имеющихся у нас городских списках рядом таких записей нет. Такие списки публикуют лишь отдельные города; эти места там всё же могут быть.",
      searched: "В этих списках поиск идёт только на небольшом расстоянии (обычно 500 м, для отдельных видов больше); radius_km его не увеличивает. Спросите ещё раз, указав место ближе к нужному.",
      leftOut: "Для этого ответа не прочитано: {kinds}. Есть ли они здесь, мы не знаем.",
      failed: "{kind}: сейчас недоступно.",
      around: "Рядом с {place}:",
      needsPlace: "Эти места находятся в населённых пунктах, а не на автомагистрали: укажите place или lat/lon вместо road.",
      oneWay: "Улица с односторонним движением по данным города",
      notOneWay: "«{street}» нет среди прочитанных здесь улиц с односторонним движением ({read} из {total}). Является ли она такой, мы не знаем.",
    },
    bg: {
      names: {
        residents_parking: "Зони за паркиране на живущите (Bewohnerparken)", parking_zone: "Зони с регулирано паркиране", parking_ticket: "Паркомати", motorhome_parking: "Места за кемпери",
        bike_parking: "Велопаркинги", bike_service: "Услуги за велосипедисти (ремонт, помпа, зареждане, питейна вода)", taxi_rank: "Стоянки за таксита", mobility_station: "Станции за мобилност",
        one_way_street: "Еднопосочни улици", traffic_sign: "Пътни знаци", cycle_route: "Веломаршрути", cycle_junction: "Номерирани възли на веломрежата", cycle_path: "Велоалеи",
        ticket_machine: "Автомати за билети", ticket_office: "Каси за билети",
      },
      head: "{kind} в радиус от {d} ({n})",
      inside: "мястото е вътре в нея",
      residents: "Дали там може да се паркира без карта за живущи, показват знаците на място",
      stated: "дата на издателя:",
      none: "{kind}: в градските списъци, с които разполагаме, няма такъв запис наблизо. Само отделни градове публикуват такива списъци; там все пак може да има.",
      searched: "В тези списъци се търси само на малко разстояние (обикновено 500 м, за някои видове повече); radius_km не го увеличава. Попитайте отново с място, по-близо до търсеното.",
      leftOut: "Не е прочетено за този отговор: {kinds}. Дали има такива тук, не знаем.",
      failed: "{kind}: в момента не е налично.",
      around: "Близо до {place}:",
      needsPlace: "Тези места са в населени места, а не на автомагистрала: посочете place или lat/lon вместо road.",
      oneWay: "Еднопосочна улица според града",
      notOneWay: "„{street}“ не е сред прочетените тук еднопосочни улици ({read} от {total}). Дали е такава, не знаем.",
    },
    uk: {
      names: {
        residents_parking: "Зони паркування для мешканців (Bewohnerparken)", parking_zone: "Зони регульованого паркування", parking_ticket: "Паркомати", motorhome_parking: "Місця для автобудинків",
        bike_parking: "Велопарковки", bike_service: "Послуги для велосипедистів (ремонт, насос, зарядка, питна вода)", taxi_rank: "Стоянки таксі", mobility_station: "Станції мобільності",
        one_way_street: "Вулиці з одностороннім рухом", traffic_sign: "Дорожні знаки", cycle_route: "Веломаршрути", cycle_junction: "Нумеровані вузли веломережі", cycle_path: "Велодоріжки",
        ticket_machine: "Квиткові автомати", ticket_office: "Квиткові каси",
      },
      head: "{kind} у радіусі {d} ({n})",
      inside: "місце розташоване всередині неї",
      residents: "Чи можна паркуватися там без дозволу мешканця, вказано на знаках на місці",
      stated: "дата видавця:",
      none: "{kind}: у наявних у нас міських списках поруч таких записів немає. Такі списки публікують лише окремі міста; ці місця там усе ж можуть бути.",
      searched: "У цих списках пошук ведеться лише на невеликій відстані (зазвичай 500 м, для окремих видів більше); radius_km її не збільшує. Запитайте ще раз, указавши місце ближче до потрібного.",
      leftOut: "Для цієї відповіді не прочитано: {kinds}. Чи є вони тут, ми не знаємо.",
      failed: "{kind}: зараз недоступно.",
      around: "Поблизу {place}:",
      needsPlace: "Ці місця розташовані в населених пунктах, а не на автомагістралі: вкажіть place або lat/lon замість road.",
      oneWay: "Вулиця з одностороннім рухом за даними міста",
      notOneWay: "«{street}» немає серед прочитаних тут вулиць з одностороннім рухом ({read} із {total}). Чи є вона такою, ми не знаємо.",
    },
    ro: {
      names: {
        residents_parking: "Zone de parcare pentru riverani (Bewohnerparken)", parking_zone: "Zone de parcare reglementată", parking_ticket: "Automate de tichete de parcare", motorhome_parking: "Locuri pentru autorulote",
        bike_parking: "Parcări pentru biciclete", bike_service: "Servicii pentru biciclete (reparații, aer, încărcare e-bike, apă potabilă)", taxi_rank: "Stații de taxi", mobility_station: "Stații de mobilitate",
        one_way_street: "Străzi cu sens unic", traffic_sign: "Indicatoare rutiere", cycle_route: "Trasee pentru biciclete", cycle_junction: "Noduri numerotate ale rețelei de biciclete", cycle_path: "Piste pentru biciclete",
        ticket_machine: "Automate de bilete", ticket_office: "Case de bilete",
      },
      head: "{kind} pe o rază de {d} ({n})",
      inside: "locul se află în interiorul ei",
      residents: "Dacă se poate parca acolo fără permis de riveran arată indicatoarele de la fața locului",
      stated: "data editorului:",
      none: "{kind}: listele orașelor pe care le avem nu conțin o astfel de înregistrare în apropiere. Doar unele orașe publică asemenea liste; acolo pot exista totuși.",
      searched: "În aceste liste se caută doar pe o distanță mică (de obicei 500 m, mai mult pentru unele tipuri); radius_km nu o mărește. Întrebați din nou cu un loc mai apropiat de cel căutat.",
      leftOut: "Necitite pentru acest răspuns: {kinds}. Nu știm dacă există aici.",
      failed: "{kind}: indisponibil momentan.",
      around: "Lângă {place}:",
      needsPlace: "Aceste locuri se află în localități, nu pe o autostradă: indicați place sau lat/lon în loc de road.",
      oneWay: "Stradă cu sens unic conform orașului",
      notOneWay: "„{street}” nu este printre străzile cu sens unic citite aici ({read} din {total}). Nu știm dacă este una.",
    },
    tr: {
      names: {
        residents_parking: "Sakinlere özel park bölgeleri (Bewohnerparken)", parking_zone: "Denetimli park bölgeleri", parking_ticket: "Park bileti otomatları", motorhome_parking: "Karavan yerleri",
        bike_parking: "Bisiklet park yerleri", bike_service: "Bisiklet hizmetleri (tamir, hava, e-bisiklet şarjı, içme suyu)", taxi_rank: "Taksi durakları", mobility_station: "Mobilite istasyonları",
        one_way_street: "Tek yönlü sokaklar", traffic_sign: "Trafik işaretleri", cycle_route: "Bisiklet rotaları", cycle_junction: "Bisiklet ağının numaralı kavşakları", cycle_path: "Bisiklet yolları",
        ticket_machine: "Bilet otomatları", ticket_office: "Bilet gişeleri",
      },
      head: "{d} içinde {kind} ({n})",
      inside: "yer bunun içinde",
      residents: "Orada sakin izni olmadan park edilip edilemeyeceği yerindeki işaretlerde yazar",
      stated: "yayıncının tarihi:",
      none: "{kind}: elimizdeki şehir listelerinde yakında böyle bir kayıt yok. Bu listeleri yalnızca bazı şehirler yayımlar; yine de orada bulunabilir.",
      searched: "Bu listelerde yalnızca kısa bir mesafede arama yapılır (genellikle 500 m, bazı türlerde daha fazla); radius_km bunu genişletmez. Aradığınız yere daha yakın bir yerle yeniden sorun.",
      leftOut: "Bu yanıt için okunmadı: {kinds}. Burada olup olmadıklarını bilmiyoruz.",
      failed: "{kind}: şu anda kullanılamıyor.",
      around: "{place} yakınında:",
      needsPlace: "Bu yerler otoyol boyunca değil, yerleşim yerlerindedir: road yerine place veya lat/lon verin.",
      oneWay: "Şehre göre tek yönlü sokak",
      notOneWay: "\"{street}\", burada okunan tek yönlü sokaklar arasında değil ({total} sokaktan {read} tanesi). Tek yönlü olup olmadığını bilmiyoruz.",
    },
  };
  return words[language];
}

/** A kind's name in the answer's language; undefined for a kind this list does not know. */
export function cityListName(kind: string, language: Language): string | undefined {
  const { names } = cityListWords(language);
  return Object.hasOwn(names, kind) ? names[kind as CityListKind] : undefined;
}
