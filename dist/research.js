const researchDemo = (() => {
  const { publications, sources, snapshotDate } = demoData;
  const regions = [...new Set(sources.map(source => source.region))];
  const categories = [...new Set(sources.map(source => source.category))];
  const scenarios = {
    vandal: {
      prompt: 'Найди все упоминания вандализма в Telegram.',
      title: 'Вандализм',
      terms: ['вандализм'],
      related: ['разбили стекло', 'повредили урну', 'испортили арт-объект', 'сломали лавочку', 'разрушение ограждения'],
    },
    family: {
      prompt: 'У меня бизнес для детских центров в Екатеринбурге. Как мне воспользоваться сервисом?',
      title: 'Детские центры Екатеринбурга',
      terms: ['детский центр', 'кружок', 'кружки', 'кружки для детей', 'подготовка к школе', 'робототехника'],
      goal: 'Посмотрите, как родители в Екатеринбурге выбирают детские центры. Это поможет понять, что вызывает доверие и на какие занятия семьи готовы записать детей.',
      question: 'Что важно родителям при выборе детского центра и какие занятия они ищут?',
      plan: [
        'Подберём открытые источники Свердловской области о семье и детях.',
        'Соберём обсуждения детских центров, занятий и кружков в таблицу.',
        'Разберём факторы доверия, востребованные занятия и вопросы перед записью.',
      ],
    },
    dental: {
      prompt: 'У меня стоматология в Екатеринбурге. Как понять, что важно моей целевой аудитории?',
      title: 'Как выбирают стоматологию',
      terms: ['стоматолог', 'стоматология', 'консультация'],
      goal: 'Начнём с момента выбора клиники. Посмотрим, о чём люди спрашивают до записи и что вызывает доверие. Затем можно проверить, на какие из этих вопросов отвечает ваш сайт.',
      question: 'Что помогает человеку записаться на первый приём и что вызывает сомнения?',
      plan: [
        'Выберем открытые обсуждения медицинских услуг в подходящем регионе.',
        'Найдём вопросы о записи, цене, консультации и выборе врача.',
        'Сгруппируем вопросы по этапам выбора и предложим, что проверить у себя.',
      ],
    },
    marketing: {
      prompt: 'Разбери, какие рекламные публикации вызывают отклик у аудитории.',
      title: 'Отклик на рекламу',
      terms: ['реклам', 'маркетинг'],
      goal: 'Сравните форматы рекламных публикаций и вопросы, которые задают после просмотра.',
      question: 'Какие форматы и элементы рекламных публикаций вызывают отклик?',
      plan: [
        'Подберём открытые источники о бизнесе и маркетинге.',
        'Соберём публикации о рекламе с пересылками и реакциями.',
        'Разберём, что аудитория обсуждает в связи с каждым форматом.',
      ],
    },
    ostrovok: {
      title: 'В каком контексте упоминают «Островок»',
      terms: ['Островок'],
      directAnalysis: true,
    },
    civic: {
      prompt: 'Проанализируй открытые обсуждения городских инициатив и благоустройства.',
      title: 'Обсуждение городских инициатив',
      terms: ['инициатив', 'благоустройств', 'освещение дворов'],
      goal: 'Посмотрите, какие предложения жители обсуждают в связи с проектами благоустройства.',
      question: 'О каких условиях и доработках жители говорят при обсуждении городских инициатив?',
      plan: [
        'Подберём городские каналы и чаты в демокаталоге.',
        'Соберём обсуждения инициатив с указанием источника и даты.',
        'Выделим предложения жителей и покажем сообщения, в которых они встречаются.',
      ],
    },
  };
  const defaults = {
    region: '', category: '', type: '', from: '', to: '', sourceId: '',
    columns: 'standard', reactions: 'total', grouped: false, expanded: false,
  };
  const normalize = value => value.toLowerCase().replaceAll('ё', 'е').replaceAll(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const tokenize = value => normalize(value).split(/\s+/).filter(Boolean);
  const stems = token => token.length < 5 ? token : token.replace(/(?:иями|ями|ами|ого|его|ому|ему|ыми|ими|иях|ость|ости|ения|ением|ении|ение|ений|ий|ый|ая|ое|ые|ой|ую|юю|ев|ов|ей|ом|ем|ах|ях|ам|ям|ия|ие|ию|а|я|у|ю|о|е|ы|и)$/u, '');
  const regionalPatterns = [
    [/екатеринбург|свердловск|(?:^|\W)екб(?:$|[\s.,!?])|регион\s*со(?:\s|$)/iu, 'Свердловская область'],
    [/мурманск|заполяр/iu, 'Мурманская область'],
    [/омск/iu, 'Омская область'],
    [/казан|татарстан/iu, 'Республика Татарстан'],
  ];
  const hints = [
    [/вандал/iu, 'vandal'],
    [/остров(?:ок|к[аеуиом])|ostrovok/iu, 'ostrovok'],
    [/детск\p{L}*\s+(?:цент[роае]|круж)|кружк|кружок|робототехник|подготовк\p{L}* к школ|родител/iu, 'family'],
    [/стоматолог|зубн\p{L}*\s+(?:клиник|врач)/iu, 'dental'],
    [/реклам|маркетинг/iu, 'marketing'],
    [/городск\p{L}*\s+(?:инициатив|проект)|благоустройств/iu, 'civic'],
  ];
  const filterPattern = /регион|област|екатеринбург|мурманск|омск|казан|татарстан|канал|чат|реакци|таблиц|вкладк|столб|период|недел|месяц|дн(?:я|ей)|ноябр|октябр|только текст|расшир|явлени|связанн\p{L}* слов|ключев\p{L}* слов|\d{4}-\d{2}-\d{2}/iu;

  function isDate(value) {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(+date) && date.toISOString().slice(0, 10) === value;
  }

  function filtersFrom(text) {
    const patch = {};
    const region = regionalPatterns.find(([pattern]) => pattern.test(text));
    if (region) patch.region = region[1];
    if (/все регионы|по всем регионам|без региональн|любая географ/iu.test(text)) patch.region = '';
    if (/новостн\p{L}*\s+канал|категори\p{L}* «?новости/iu.test(text)) Object.assign(patch, { category: 'Новости', type: 'Канал' });
    if (/семейн\p{L}*\s+(?:источник|чат|канал)|(?:категори\p{L}* )?семья и дети/iu.test(text)) patch.category = 'Семья и дети';
    if (/все категор|без категор/iu.test(text)) patch.category = '';
    if (/канал\p{L}*\s+и\s+чат|чат\p{L}*\s+и\s+канал|все источники/iu.test(text)) patch.type = '';
    else if (/только (?:из )?(?:новостн\p{L}* )?канал|из каналов/iu.test(text)) patch.type = 'Канал';
    else if (/только (?:из )?(?:родительск\p{L}* )?чат|(?:из|в) чатах/iu.test(text)) patch.type = 'Чат';
    if (/по регионам|раздели\p{L}*.*регион|вкладк\p{L}*.*регион/iu.test(text)) patch.grouped = true;
    if (/без разбивки|одн\p{L}* (?:вкладк|таблиц)/iu.test(text)) patch.grouped = false;
    if (/без реакци/iu.test(text)) patch.reactions = 'none';
    else if (/положительн|отрицательн|раздели\p{L}* реакци|разбивк\p{L}* реакци/iu.test(text)) patch.reactions = 'split';
    else if (/все реакци|реакци\p{L}*.*(?:сумм|всего|количеств)/iu.test(text)) patch.reactions = 'total';
    if (/только текст/iu.test(text)) Object.assign(patch, { columns: 'text', reactions: 'none' });
    else if (/пересыл|коммент|просмотр|все поля|все столб/iu.test(text)) patch.columns = 'full';
    else if (/добав\p{L}* дат|добав\p{L}* источ|стандартн\p{L}* столб/iu.test(text)) patch.columns = 'standard';
    if (/расшир|как явлени|связанн\p{L}* слов|похож\p{L}* слов|ключев\p{L}* слов|синоним/iu.test(text)) patch.expanded = true;
    if (/точн\p{L}* поис|только слов|без расширени/iu.test(text)) patch.expanded = false;

    const dates = [...text.matchAll(/\d{4}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}\.\d{4}/g)].map(([value]) => {
      if (!value.includes('.')) return value;
      const [day, month, year] = value.split('.');
      return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }).filter(isDate);
    if (dates.length === 1) {
      if (/до\s*\d/iu.test(text)) patch.to = dates[0];
      else patch.from = dates[0];
    }
    if (dates.length > 1) [patch.from, patch.to] = dates.slice(0, 2).sort();
    const days = text.match(/(?:за|последн\p{L}*)\s+(\d{1,3})\s+(?:день|дня|дней)/iu);
    if (days || /последн\p{L}*\s+(?:недел|месяц)/iu.test(text)) {
      const count = days ? Math.max(1, Number(days[1])) : /недел/iu.test(text) ? 7 : 30;
      const start = new Date(`${snapshotDate}T00:00:00Z`);
      start.setUTCDate(start.getUTCDate() - count + 1);
      Object.assign(patch, { from: start.toISOString().slice(0, 10), to: snapshotDate });
    }
    if (/за (?:весь период|всё время|все время)|без дат|любой период/iu.test(text)) Object.assign(patch, { from: '', to: '' });
    return patch;
  }

  function parseRequest(text, explicitScenario) {
    const query = text.trim();
    const scenario = explicitScenario || hints.find(([pattern]) => pattern.test(query))?.[1];
    const scenarioData = scenarios[scenario];
    const quoted = [...query.matchAll(/[«“"]([^»”"]+)[»”"]/g)].map(match => match[1].trim()).filter(Boolean);
    const namedSearch = query.match(/(?:упоминани\p{L}*|сообщени\p{L}*\s+(?:про|о)|публикаци\p{L}*\s+(?:про|о))\s+(.+?)(?=\s+(?:в Telegram|в телеграме?|по регион|в чатах|в каналах|[вс]\s+(?:екатеринбург|мурманск|омск|казан|свердловск)|за последн|только)|[?!.,;]|$)/iu)?.[1];
    const specific = /найди|поиск|упоминани|покажи|выгруз|подбери|сообщени|публикаци/iu.test(query);
    const open = /как (?:мне|нам|понять|люди|пациенты|выбира|посоветуеш|использ)|у меня бизнес|проанализируй|изучи|разбери|исследу|что важно|есть ли спрос|какие.*(?:выбира|вызыва)/iu.test(query);
    const analysis = Boolean(
      scenarioData?.plan && (explicitScenario || open) && !namedSearch && !quoted.length ||
      scenarioData?.directAnalysis && (explicitScenario || /контекст|негатив|позитив|тональност|разбери/iu.test(query))
    );
    if (!scenario && !quoted.length && !namedSearch && !specific && tokenize(query).length > 5) return null;

    let terms = analysis && scenarioData?.directAnalysis ? scenarioData.terms
      : quoted.length ? quoted : namedSearch ? [namedSearch.trim()] : scenarioData?.terms;
    if (!terms) {
      const simple = query.replace(/^(?:найди(?:те)?|покажи(?:те)?|выгрузи(?:те)?|подбери(?:те)?|поиск)\s+(?:мне\s+)?/iu, '')
        .replace(/^(?:все\s+)?(?:сообщения|публикации|упоминания)\s*/iu, '')
        .replace(/\s+в\s+(?:telegram|телеграм\p{L}*)\s*[.?!]?$/iu, '').replace(/[.?!]+$/u, '').trim();
      terms = simple && !/^(?:все|поиск|привет|спасибо|помоги\p{L}*|что|как|у|я|[а-я]\s+в)$/iu.test(simple) ? [simple] : [];
    }
    if (!terms.length) return null;

    const selectedDefaults = analysis && scenario === 'family'
      ? { category: 'Семья и дети', region: 'Свердловская область', type: 'Чат' }
      : analysis && scenario === 'dental' ? { category: 'Здоровье', type: 'Чат' }
        : analysis && scenario === 'marketing' ? { category: 'Бизнес и маркетинг' } : {};
    const title = analysis || scenario === 'vandal' && !quoted.length ? scenarioData.title : terms[0];
    return {
      ...defaults, ...selectedDefaults, ...filtersFrom(query),
      scenario, query, title, terms, analysis, related: scenarioData?.related || [],
    };
  }

  function refinement(text, current) {
    if (!current) return null;
    const query = text.trim();
    const explicitNew = /^(?:найди|покажи|выгрузи|проанализируй|исследуй)\s+(?:мне\s+)?(?:все\s+)?(?:упоминани|сообщени\p{L}*\s+(?:про|о)|публикаци\p{L}*\s+(?:про|о)|[«“"])/iu;
    if (explicitNew.test(query) || !filterPattern.test(query)) return null;
    const patch = filtersFrom(query);
    if (!Object.keys(patch).length) return null;
    return { ...current, ...patch };
  }

  function matchesPhrase(content, phrase) {
    const haystack = tokenize(content);
    const needle = tokenize(phrase);
    if (!needle.length) return false;
    return haystack.some((_, start) => needle.every((word, offset) => {
      const candidate = haystack[start + offset];
      if (!candidate) return false;
      if (word === candidate || stems(word) === stems(candidate)) return true;
      return word.length >= 5 && (candidate.startsWith(word) || word.startsWith(candidate) && candidate.length >= 5);
    }));
  }

  function getResults(settings) {
    const sourceSet = sources.filter(source =>
      (!settings.sourceId || source.id === settings.sourceId) &&
      (!settings.region || source.region === settings.region) &&
      (!settings.category || source.category === settings.category) &&
      (!settings.type || source.type === settings.type));
    const sourceIds = new Set(sourceSet.map(source => source.id));
    const terms = [...settings.terms, ...(settings.expanded ? settings.related : [])];
    const rows = publications.filter(entry =>
      sourceIds.has(entry.source.id) &&
      (!settings.from || entry.date >= settings.from) &&
      (!settings.to || entry.date <= settings.to) &&
      (settings.browse || (settings.analysis && entry.tags.includes(settings.scenario)) || terms.some(term => matchesPhrase(entry.text, term))));
    return { rows, terms };
  }

  const findings = {
    ostrovok: [
      ['travel-search', 'Позитивный контекст · поиск отеля', 'Хвалят карту, фильтры и возможность сравнить расположение отелей.'],
      ['travel-booking', 'Позитивный контекст · бронирование', 'Отмечают быстрое подтверждение и понятную итоговую цену.'],
      ['travel-cancel', 'Негативный контекст · отмена и возврат', 'Хотят быстрее найти срок бесплатной отмены и понять, когда ждать возврат.'],
      ['travel-support', 'Негативный контекст · изменение дат', 'Возникает вопрос, кто отвечает за изменение брони: отель или сервис.'],
    ],
    dental: [
      ['trust', 'Выбор врача', 'В обсуждениях спрашивают об отзывах, знакомстве с врачом и понятном объяснении этапов лечения.'],
      ['price', 'Стоимость', 'Люди хотят до визита узнать цену и состав консультации.'],
      ['schedule', 'Запись', 'Встречается запрос на вечернее время и онлайн-запись.'],
      ['trial', 'Первый визит с ребёнком', 'В обсуждении спрашивают, можно ли познакомиться с врачом и кабинетом до лечения.'],
    ],
    family: [
      ['trust', 'Доверие', 'В обсуждениях важны квалификация преподавателя, отзывы знакомых и возможность увидеть, как проходит занятие.'],
      ['trial', 'Пробные занятия', 'Родители упоминают пробное занятие перед покупкой абонемента.'],
      ['school', 'Подготовка к школе', 'Встречаются вопросы о подготовке к школе рядом с домом.'],
      ['robotics', 'Робототехника', 'Родители ищут робототехнику или конструирование и спрашивают о времени занятий.'],
      ['schedule', 'Расписание', 'В обсуждениях встречаются запросы на занятия вечером в будни и по субботам.'],
      ['price', 'Цена', 'В обсуждениях хотят заранее видеть стоимость вместе с материалами.'],
    ],
    marketing: [
      ['video', 'Короткое видео', 'В примере ролик с демонстрацией процесса чаще пересылали.'],
      ['price', 'Цена и расписание', 'После публикации цены в обсуждении появились вопросы о времени занятий.'],
      ['trust', 'Отзывы и гарантии', 'Публикация с отзывом вызвала вопросы о гарантиях и условиях возврата.'],
    ],
    civic: [
      ['green', 'Зелёные насаждения', 'В обсуждениях ремонта жители предлагают сохранить деревья.'],
      ['lighting', 'Освещение', 'Участники предлагают уделить внимание дорожкам к школам и остановкам.'],
    ],
  };
  const actions = {
    dental: [
      ['trust', 'Проверить, помогают ли профили врачей понять их специализацию и как проходит приём.'],
      ['price', 'Опубликовать состав и цену первого визита на странице записи.'],
      ['schedule', 'Проверить спрос на вечерние слоты и возможность онлайн-записи.'],
    ],
    family: [
      ['trial', 'Предложить пробное занятие и заранее показать, как оно проходит.'],
      ['trust', 'Добавить профиль педагога и примеры обратной связи по занятиям.'],
      ['schedule', 'Проверить спрос на вечерние и субботние группы.'],
      ['price', 'Опубликовать полную стоимость с расходами на материалы.'],
    ],
    marketing: [
      ['video', 'Сравнить короткий ролик с карточкой по пересылкам и обращениям на одинаковом периоде.'],
      ['price', 'Проверить формат объявления с ценой и расписанием в первом абзаце.'],
    ],
    civic: [
      ['green', 'Вынести вопрос о сохранении деревьев в перечень условий проекта.'],
      ['lighting', 'Собрать упомянутые маршруты для дальнейшей проверки.'],
    ],
  };

  function analyse(scenario, rows) {
    const countTag = tag => rows.filter(row => row.tags.includes(tag)).length;
    return {
      findings: (findings[scenario] || []).map(([tag, title, description]) =>
        ({ title, description, count: countTag(tag) })).filter(item => item.count),
      actions: (actions[scenario] || []).filter(([tag]) => countTag(tag)).map(([, action]) => action),
    };
  }

  function columnsFor(settings) {
    const text = ['Текст сообщения', row => row.text, 'message-cell'];
    const details = [
      ['Дата', row => row.date], ['Источник', row => row.source.name, 'source-cell'],
      ['Регион', row => row.source.region, 'source-cell'],
    ];
    const full = [
      ['Категория', row => row.source.category], ['Тип источника', row => row.source.type],
      ['Просмотры', row => row.views], ['Пересылки', row => row.forwards],
      ['Комментарии', row => row.comments.length], ['Тексты комментариев', row => row.comments.join('\n'), 'message-cell'],
    ];
    const columns = settings.columns === 'text' ? [text] : [...details, text];
    if (settings.columns === 'full') columns.push(...full);
    if (settings.reactions !== 'none') columns.push(['Реакции всего', row => row.counts.total]);
    if (settings.reactions === 'split') {
      for (const [group, definition] of Object.entries(demoData.reactionGroups)) {
        columns.push([definition.label, row => row.counts[group]]);
      }
    }
    return columns;
  }

  return { scenarios, regions, categories, defaults, parseRequest, refinement, getResults, analyse, columnsFor, normalize, filtersFrom, matchesPhrase };
})();
