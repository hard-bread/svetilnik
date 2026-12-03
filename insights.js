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
      question: 'Кто из политиков Свердловской области получает наибольшее количество положительных реакций в Telegram?',
      scope: 'Сравнили реакции на публикации о пяти политиках в каналах и чатах Свердловской области.',
      answer: 'Евгений Ройзман*',
      result: '83% реакций на публикации о нём были положительными.',
      legalNote: '* признан Минюстом России иностранным агентом.',
      method: 'Наводите фонарик на имя политика, чтобы увидеть его долю и расчёт.',
      detail: 'Сначала нашли все каналы и чаты Свердловской области, затем выделили пять наиболее часто упоминаемых политиков. Для каждого отобрали новости, где он был главным действующим лицом, сложили положительные реакции и разделили их на общее число реакций на эти публикации.',
      note: '* Евгений Ройзман признан Минюстом России иностранным агентом. Доля описывает отклик аудитории конкретных публикаций, а не мнение всех жителей региона.',
      source: 'Региональная база каналов, чатов и публикаций Свердловской области.',
      catalog: true,
      mentions: {
        headers: ['Политик', 'Упоминания в каналах и чатах', 'Новости, где он главный герой'],
        rows: [['Денис Паслер', '15 149', '1 849'], ['Алексей Орлов', '12 848', '2 263'], ['Евгений Куйвашев', '11 661', '2 439'], ['Артём Жога', '2 008', '638'], ['Евгений Ройзман*', '1 683', '256']],
      },
      table: {
        headers: ['Политик', 'Положительные', 'Отрицательные', 'Доля положительных'],
        rows: [['Евгений Ройзман*', '50 462', '10 149', '83%'], ['Евгений Куйвашев', '90 189', '83 147', '52%'], ['Артём Жога', '29 384', '36 813', '44%'], ['Алексей Орлов', '88 512', '144 187', '38%'], ['Денис Паслер', '63 402', '111 723', '36%']],
      },
    },
    {
      id: 'kuivashev', tab: 'Куйвашев', region: 'Свердловская область',
      question: 'Какой отклик вызывают публикации о Евгении Куйвашеве?',
      scope: 'Сравнение с остальными наиболее часто упоминаемыми политиками региона.',
      answer: 'Евгений Куйвашев', result: '52% реакций на 2 439 публикаций были положительными.',
      method: '90 189 положительных реакций и 83 147 отрицательных.',
      detail: 'Для публикаций, где Евгений Куйвашев был главным действующим лицом, сложили реакции по группам и сравнили их доли.',
      note: 'Показатель относится к реакциям на отобранные публикации.', source: 'Региональная база публикаций Свердловской области.',
      table: { headers: ['Новости', 'Положительные', 'Отрицательные', 'Доля положительных'], rows: [['2 439', '90 189', '83 147', '52%']] },
    },
    {
      id: 'zhoga', tab: 'Жога', region: 'Свердловская область',
      question: 'Какой отклик вызывают публикации об Артёме Жоге?',
      scope: 'Сравнение с остальными наиболее часто упоминаемыми политиками региона.',
      answer: 'Артём Жога', result: '44% реакций на 638 публикаций были положительными.',
      method: '29 384 положительных реакции и 36 813 отрицательных.',
      detail: 'Для публикаций, где Артём Жога был главным действующим лицом, сложили реакции по группам и сравнили их доли.',
      note: 'Показатель относится к реакциям на отобранные публикации.', source: 'Региональная база публикаций Свердловской области.',
      table: { headers: ['Новости', 'Положительные', 'Отрицательные', 'Доля положительных'], rows: [['638', '29 384', '36 813', '44%']] },
    },
    {
      id: 'orlov', tab: 'Орлов', region: 'Свердловская область',
      question: 'Какой отклик вызывают публикации об Алексее Орлове?',
      scope: 'Сравнение с остальными наиболее часто упоминаемыми политиками региона.',
      answer: 'Алексей Орлов', result: '38% реакций на 2 263 публикаций были положительными.',
      method: '88 512 положительных реакции и 144 187 отрицательных.',
      detail: 'Для публикаций, где Алексей Орлов был главным действующим лицом, сложили реакции по группам и сравнили их доли.',
      note: 'Показатель относится к реакциям на отобранные публикации.', source: 'Региональная база публикаций Свердловской области.',
      table: { headers: ['Новости', 'Положительные', 'Отрицательные', 'Доля положительных'], rows: [['2 263', '88 512', '144 187', '38%']] },
    },
    {
      id: 'pasler', tab: 'Паслер', region: 'Свердловская область',
      question: 'Какой отклик вызывают публикации о Денисе Паслере?',
      scope: 'Сравнение с остальными наиболее часто упоминаемыми политиками региона.',
      answer: 'Денис Паслер', result: '36% реакций на 1 849 публикаций были положительными.',
      method: '63 402 положительных реакции и 111 723 отрицательных.',
      detail: 'Для публикаций, где Денис Паслер был главным действующим лицом, сложили реакции по группам и сравнили их доли.',
      note: 'Показатель относится к реакциям на отобранные публикации.', source: 'Региональная база публикаций Свердловской области.',
      table: { headers: ['Новости', 'Положительные', 'Отрицательные', 'Доля положительных'], rows: [['1 849', '63 402', '111 723', '36%']] },
    },
    {
      id: 'abortion',
      tab: 'Аборты',
      region: 'Свердловская область',
      question: 'Как читатели Telegram-каналов Свердловской области отреагировали на отказы частных клиник проводить аборты?',
      scope: 'Собрали публикации об отказах клиник и посчитали реакции на них в каналах и чатах Свердловской области.',
      answer: '9 400',
      result: 'отрицательных реакций против 1 460 положительных.',
      method: 'Сначала видим источники, затем новости по теме и разметку реакций.',
      detail: 'Сначала отобрали каналы и чаты Свердловской области. Затем нашли 408 новостей, связанных с абортами, и отдельно выделили 33 прямых сообщения об отказе клиник проводить аборты. Для отобранной выборки сложили реакции по группам.',
      note: 'Отрицательные реакции составили 86,5% от суммы положительных и отрицательных реакций. Показатель описывает реакцию аудитории на публикации.',
      source: 'Региональная база каналов, чатов и публикаций Свердловской области.',
      catalog: true,
      table: {
        headers: ['Этап', 'Результат'],
        rows: [['Новости, связанные с абортами', '408'], ['Прямые сообщения об отказе клиник', '33'], ['Положительные реакции', '1 460'], ['Отрицательные реакции', '9 400']],
      },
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
    negative: 'Какая вчера в Екатеринбурге была самая негативная новость?',
    audience: 'У меня бизнес. Как мне понять свою целевую аудиторию?',
    pasler: 'Как жители Свердловской области отнеслись к тому, что Денис Паслер стал губернатором Свердловской области?',
    ostrovok: 'В каком контексте упоминают бренд «Островок»?',
    parents: 'Как в свердловской новости родители выбирают детский центр для своего ребенка?',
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
