const insights = (() => {
  const { sources, publications, snapshotDate } = demoData;
  const { defaults, filtersFrom } = researchDemo;
  const cities = {
    'Свердловская область': 'Екатеринбург',
    'Мурманская область': 'Мурманская область',
    'Омская область': 'Омск',
    'Республика Татарстан': 'Казань',
  };
  const metrics = {
    negative: { label: 'Число отрицательных реакций', read: row => row.counts.negative },
    share: { label: 'Доля отрицательных реакций', read: row => row.counts.negative / (row.counts.total || 1) },
    positive: { label: 'Число положительных реакций', read: row => row.counts.positive },
    reactions: { label: 'Число всех реакций', read: row => row.counts.total },
    forwards: { label: 'Число пересылок', read: row => row.forwards },
    comments: { label: 'Число комментариев', read: row => row.comments.length },
    views: { label: 'Число просмотров', read: row => row.views ?? 0 },
  };
  const archive = {
    query: 'Что обсуждали в Мурманской области по данным исследования для «Яблока»?',
    title: 'Что обсуждали в Мурманской области',
    total: 1685910,
    period: '1 января 2023 — 26 ноября 2026',
    source: 'Исследование для Мурманского регионального отделения партии «Яблоко», разделы «Объём архива и методика» и «Частота тем за весь архив».',
    rows: [
      ['Снег и гололёд', 7898],
      ['Аварийное жильё и капремонт домов', 3311],
      ['Ремонт и состояние дорог', 3199],
      ['ДТП и наезды на пешеходов', 2707],
      ['Перебои с электроэнергией', 2598],
      ['Тепло и горячая вода', 2403],
    ],
  };
  const number = new Intl.NumberFormat('ru-RU');
  const politicalCases = [
    {
      id: 'politicians',
      tab: 'Политики',
      region: 'Свердловская область',
      question: 'Кто из свердловских политиков вызвал самый положительный отклик?',
      scope: 'Сравнили реакции на публикации о пяти политиках, которых упоминали в региональных Telegram-каналах.',
      answer: 'Евгений Ройзман',
      result: '83% реакций на публикации о нём были положительными.',
      method: 'Для каждого политика посчитали долю положительных реакций на публикации, где его упоминали.',
      detail: 'Собрали публикации с упоминаниями пяти политиков. Для каждого сложили положительные реакции и разделили их на общее число реакций на публикации о нём. Получившиеся доли сравнили между собой.',
      note: 'Доля описывает отклик аудитории каналов на сами публикации.',
      source: 'Обзор исследования команды «Светильника» по Свердловской области.',
      table: {
        headers: ['Политик', 'Положительные реакции'],
        rows: [['Евгений Ройзман', '83%'], ['Евгений Куйвашев', '52%'], ['Артём Жога', '44%'], ['Алексей Орлов', '38%'], ['Денис Паслер', '36%']],
      },
    },
    {
      id: 'abortion',
      tab: 'Аборты',
      region: 'Свердловская область',
      question: 'Как отреагировали на отказы клиник проводить аборты?',
      scope: 'Изучили отклик на новости об отказах клиник в региональных Telegram-каналах.',
      answer: '85%',
      result: 'реакций на новости об отказах клиник были отрицательными.',
      method: 'Собрали публикации об отказах и посчитали долю отрицательных эмодзи от всех реакций.',
      detail: 'Взяли публикации о случаях, когда клиники Свердловской области отказывались проводить аборты. Разметили эмодзи по группам, сложили отрицательные реакции и разделили их на общее число реакций на отобранные новости.',
      note: 'Доступный срез охватывает Свердловскую область целиком и описывает отклик аудитории выбранных каналов.',
      source: 'Обзор исследования команды «Светильника» по Свердловской области.',
    },
    {
      id: 'murmansk',
      tab: 'Мурманск',
      region: 'Мурманская область',
      question: 'Что волнует жителей Мурманской области?',
      scope: 'Для мурманского отделения «Яблока» команда изучила открытые каналы и чаты за 2023–2026 годы.',
      answer: archive.rows[0][0],
      result: `${number.format(archive.rows[0][1])} записей об этой теме содержали упоминание региона.`,
      method: 'Сопоставили частоту тем в записях с региональным маркером.',
      detail: `Период наблюдения — ${archive.period}. В архиве было ${number.format(archive.total)} записей. Чтобы выделить местную повестку, сравнили число публикаций и сообщений с региональным маркером по каждой теме.`,
      note: 'Число упоминаний показывает, какие темы чаще встречались в исследуемых каналах и чатах.',
      source: archive.source,
      table: {
        headers: ['Тема', 'Записи с маркером региона'],
        rows: archive.rows.map(([topic, count]) => [topic, number.format(count)]),
      },
      archive: true,
    },
  ];
  const paslerStudy = {
    ...paslerArchive.summary,
    rows: paslerArchive.rows,
    largest: [
      ['E1.RU | Новости Екатеринбурга', 'e1_news', 'Новости и СМИ', 426159],
      ['Zloy_ekb 18+ | Злой Екатеринбург', 'Zloy_ekb', 'Новости и СМИ', 130855],
      ['Бандитский Центр +', 'center_ekat', 'Новости и СМИ', 100628],
      ['E1.RU | Афиша | Куда сходить в Екатеринбурге', 'e1_afisha', 'Путешествия', 94033],
      ['СВЕТ💡Екатеринбург', 'SvetEKB', 'Новости и СМИ', 88330],
      ['Инцидент Екатеринбург', 'incekb', '', null],
    ],
    serov: [
      ['Серов | Новости | serovglobus.ru | Газета «Глобус»', 'https://t.me/serovglobus'],
      ['Серов Новости', 'https://t.me/ser_news'],
    ],
    period: '16–17 сентября 2025 года',
    officialSource: 'https://egd.ru/about/news/31014/',
  };
  const quickPrompts = {
    archive: archive.query,
    negative: 'Какая вчера в Екатеринбурге была самая негативная новость?',
    audience: 'У меня бизнес. Как мне понять свою целевую аудиторию?',
    pasler: 'Как жители Свердловской области отнеслись к тому, что Денис Паслер стал губернатором Свердловской области?',
    abortion: 'Как жители Екатеринбурга отнеслись к запрету абортов?',
    ostrovok: 'Найди все упоминания бренда «Островок» в Telegram и скажи, в каком контексте его упоминают негативно, а в каком позитивно.',
  };
  const dateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Yekaterinburg', dateStyle: 'short' });

  function relativeDate(query, now = new Date()) {
    const offset = /позавчера/iu.test(query) ? 2 : /вчера/iu.test(query) ? 1 : /сегодня/iu.test(query) ? 0 : null;
    if (offset === null) return '';
    const day = new Date(`${dateFormat.format(now)}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() - offset);
    return day.toISOString().slice(0, 10);
  }

  function metricFrom(query) {
    if (/по доле|процент|доля.{0,25}(?:отриц|негатив)/iu.test(query)) return 'share';
    if (/негатив|отрицат/iu.test(query)) return 'negative';
    if (/позитив|положител/iu.test(query)) return 'positive';
    if (/пересыл/iu.test(query)) return 'forwards';
    if (/просмотр/iu.test(query)) return 'views';
    if (/комментар|обсужда/iu.test(query)) return 'comments';
    if (/реакц|популярн|резонанс/iu.test(query)) return 'reactions';
    return '';
  }

  function rankRequest(query, previous, now) {
    const parsed = filtersFrom(query);
    const day = relativeDate(query, now);
    const rank = /сам(?:ая|ые|ый|ую|ое|ых)|больше всего|наибольш|лидер|топ|максимум|что .*обсуждали|чаще всего/iu.test(query);
    const hasNews = /новост|публик|пост|сообщени|повестк|обсуждал/iu.test(query);
    const metric = metricFrom(query);
    const continuation = previous && /^(?:а\s|и\s|почему|покажи|топ|по\s|без\s|вчера|позавчера|сегодня|в\s)/iu.test(query)
      && (Boolean(metric || day || parsed.region || parsed.from || parsed.to) || /почему|топ|как (?:считал|считаешь)|друг\p{L}* (?:новост|результат)/iu.test(query));
    if (!continuation && !(rank && (hasNews || metric))) return null;
    if (continuation && /покажи только|фильтры|добавь (?:поля|столбцы)/iu.test(query) && !rank) return null;
    const count = query.match(/(?:топ[-–—‑\s]*|первые\s+)(\d+)/iu);
    const previousOptions = continuation ? previous.settings : {};
    const relevantDate = day || (parsed.from && !parsed.to && /именно|какая|за |на дату/iu.test(query) ? parsed.from : '');
    const unknownPlace = !parsed.region && query.match(/(?:в|из)\s+((?:москв|петербург|перм|краснодар|новосибирск|челябинск|тюмен|уф[аеы])[\p{L}-]*)/iu)?.[1];
    const settings = {
      ...defaults,
      ...previousOptions,
      ...(hasNews && /новост/iu.test(query) ? { type: 'Канал', category: 'Новости' } : {}),
      ...parsed,
      ...(relevantDate ? { from: relevantDate, to: relevantDate } : {}),
      ...(unknownPlace ? { region: unknownPlace } : {}),
      query,
      terms: [],
      related: [],
      browse: true,
      reactions: 'split',
    };
    return {
      settings,
      metric: metric || (continuation ? previous.metric : 'reactions'),
      limit: count ? Math.min(20, Math.max(1, Number(count[1]))) : continuation ? previous.limit : 1,
      explain: continuation && /почему|как (?:считал|считаешь)/iu.test(query),
    };
  }

  function rankedRows(request, rows) {
    const { read } = metrics[request.metric];
    return [...rows].sort((first, second) => read(second) - read(first) || second.counts.total - first.counts.total || second.date.localeCompare(first.date));
  }

  function latestDay(settings) {
    const validSources = new Set(sources.filter(source =>
      (!settings.region || settings.region === source.region) &&
      (!settings.type || settings.type === source.type) &&
      (!settings.category || settings.category === source.category)
    ).map(source => source.id));
    return publications.find(row => validSources.has(row.source.id))?.date || '';
  }

  function audienceRequest(query, previous) {
    const asks = /целев.{0,8} аудитори|(?:^|[^\p{L}])ца(?:$|[^\p{L}])|как (?:мне|нам|узнать|понять|можно).{0,65}(?:клиент|аудитори|воспользоват|применить)|как .{0,28}выбирают|у меня бизнес|помоги.{0,30}исследовани/iu.test(query);
    const answer = previous && !asks && !/^(?:найди|покажи|проанализируй|собери)|сам\p{L}* (?:негатив|позитив)/iu.test(query) && query.length <= 150;
    if (!asks && !answer) return null;
    const nichePattern = /стоматолог|клиник|детск\p{L}*\s+центр|робототехник|круж(?:ок|к)|кофейн|ресторан|фитнес|магазин|школ|салон|сервис|агентств|ремонт|бренд|курс/iu;
    const recognized = query.match(nichePattern);
    const business = query.match(/(?:у меня|у нас|наш бизнес|наш продукт)\s+(?!бизнес\b)([^,.!?]+?)(?=\s+в\s+[\p{L}-]+|[,!?\.]|$)/iu)?.[1]?.trim();
    const topic = recognized
      ? (business || query.match(/[^,.!?]*?(?:стоматологи(?:я|ю)|детск(?:ий|ие) центр(?:ы)?|кофейн[яи]|фитнес-клуб|ресторан|магазин)/iu)?.[0]?.trim() || recognized[0])
      : business && !/^бизнес$/iu.test(business) ? business : previous?.topic || '';
    const explicitRegion = filtersFrom(query).region;
    const otherCity = query.match(/(?:\sв|^в)\s+((?:Перм|Москв|Петербург|Краснодар|Новосибирск|Челябинск|Тюмен|Уф)\p{L}*)/iu)?.[1];
    const region = explicitRegion || previous?.region || '';
    const location = explicitRegion ? cities[explicitRegion] || explicitRegion : otherCity || previous?.location || '';
    return { topic, region, location, original: query };
  }

  function archiveRequest(query) {
    return /мурманск|заполяр/iu.test(query) && /яблок|архив|отч[её]т|исследовани/iu.test(query);
  }

  return { archive, politicalCases, paslerStudy, quickPrompts, metrics, cities, rankRequest, rankedRows, latestDay, audienceRequest, archiveRequest, relativeDate, snapshotDate };
})();
