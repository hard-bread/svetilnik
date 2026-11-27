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
  const quickPrompts = {
    archive: archive.query,
    negative: 'Какая вчера была самая негативная новость в Екатеринбурге?',
    audience: 'У меня бизнес. Как мне понять свою целевую аудиторию?',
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

  return { archive, quickPrompts, metrics, cities, rankRequest, rankedRows, latestDay, audienceRequest, archiveRequest, relativeDate, snapshotDate };
})();
