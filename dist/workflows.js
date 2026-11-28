const workflows = (() => {
  const platforms = ['Telegram', 'ВКонтакте', 'MAX'];
  const cosmeticPrompt = 'Хочу запустить курсы по косметологии для женщин и понять, с чего начать и какой контент делать.';
  const vandalPrompt = 'Пишу научную статью про вандализм. Найди все упоминания вандализма в Telegram.';
  const vandalTerms = ['вандализм', 'вандалы', 'разрушили', 'разгромили', 'сломали', 'испортили', 'повредили', 'разбили'];
  const themeNames = {
    lift: 'Лифтинг и выбор процедуры',
    care: 'Уход после процедуры',
    practice: 'Разборы случаев и практика',
    trust: 'Преподаватель и программа',
  };
  const themeActions = {
    lift: 'Показать, какие вопросы стоит разобрать на первом занятии, и выпустить короткое видео с разбором терминов.',
    care: 'Проверить интерес к отдельному блоку об уходе после процедуры и его формату.',
    practice: 'Дать пробный разбор учебного случая, чтобы ученицы могли оценить формат курса.',
    trust: 'Заранее показать программу, профиль преподавателя и пример материалов.',
  };
  const cosmeticSources = [
    ['tg-skin', 'Telegram', 'Школа и практика ухода', 'Косметология', 'Канал', 11860],
    ['tg-derma', 'Telegram', 'Косметология в вопросах', 'Косметология', 'Чат', 2840],
    ['tg-beauty', 'Telegram', 'Уход каждый день', 'Красота и здоровье', 'Канал', 6350],
    ['tg-clinic', 'Telegram', 'Дерматология и обучение', 'Медицина', 'Канал', 5160],
    ['vk-skin', 'ВКонтакте', 'Без спешки об уходе', 'Красота и здоровье', 'Сообщество', 9450],
    ['vk-courses', 'ВКонтакте', 'Школы косметологии', 'Косметология', 'Сообщество', 4380],
    ['vk-practice', 'ВКонтакте', 'Практика дерматологии', 'Медицина', 'Сообщество', 3280],
    ['max-courses', 'MAX', 'Занятия по косметологии', 'Косметология', 'Канал', 890],
    ['max-care', 'MAX', 'Дневник ухода', 'Красота и здоровье', 'Чат', 420],
  ].map(([id, platform, name, category, type, audience]) => ({
    id, platform, name, category, type, audience, region: 'Россия',
    description: 'Обсуждения ухода, образовательных материалов и выбора занятий.',
    url: `https://example.invalid/${id}`,
  }));
  const sourceIndex = new Map(cosmeticSources.map(source => [source.id, source]));
  const cosmeticPosts = [
    ['tg-skin', '27', 'lift', 'Что вы хотели бы разобрать на занятии по лифтингу лица? Чаще всего спрашивают, как сравнить подходы и что означают названия процедур.', 48, 5, 13],
    ['tg-derma', '25', 'lift', 'Мне 47. Ищу вводный курс, чтобы понимать, какие вопросы задать косметологу. На такой курс готова выделить 10 000 рублей.', 38, 4, 8, 10000, '45+'],
    ['tg-beauty', '24', 'care', 'Сохранила памятку о том, какие вопросы про восстановление полезно задать на консультации. Был бы интересен отдельный короткий урок.', 45, 3, 16],
    ['tg-clinic', '23', 'care', 'В комментариях просят объяснить, почему рекомендации по восстановлению различаются и где смотреть источники.', 32, 6, 9],
    ['tg-skin', '22', 'lift', 'Я 45+. Хочу сначала посмотреть программу по лифтингу и пример урока. Для курса рассматриваю бюджет 15 000 рублей.', 34, 6, 7, 15000, '45+'],
    ['tg-clinic', '21', 'practice', 'На разборе учебного случая стало понятно, как задавать вопросы специалисту. Такой формат был бы интересен на курсе.', 32, 4, 6],
    ['tg-beauty', '19', 'care', 'Как выбирать обучающие материалы об уходе после процедур? Особенно полезны примеры, которые можно переслать знакомым.', 29, 3, 13],
    ['tg-derma', '18', 'trust', 'Программа звучит интересно, но по объявлению непонятно, кто преподаёт и есть ли обратная связь.', 17, 18, 4],
    ['tg-skin', '17', 'lift', 'Мне 52. За курс с несколькими уроками, разборами и консультацией готова заплатить до 20 000 рублей.', 30, 7, 8, 20000, '45+'],
    ['tg-derma', '15', 'lift', '25 000 рублей за короткий вводный модуль кажется дорого. Хотелось бы раньше увидеть полную программу.', 12, 26, 3, 25000],
    ['tg-clinic', '13', 'practice', 'Мини-разбор с вопросами в конце понравился больше длинной лекции. Удобно посмотреть за один вечер.', 28, 4, 11],
    ['tg-beauty', '11', 'trust', 'Смотрю курсы и ищу, где есть понятная программа, открытый урок и сведения о преподавателе.', 20, 7, 6],
    ['vk-skin', '27', 'care', 'В обсуждении чаще всего просили примеры вопросов про восстановление и конспект к занятию.', 31, 3, 13],
    ['vk-courses', '24', 'practice', 'Решили сравнить лекцию и разбор учебной ситуации. В обсуждении разбор чаще сохраняли и пересылали.', 39, 4, 15],
    ['vk-practice', '22', 'care', 'Подборку материалов про восстановление после процедуры просят дополнить ссылками на первоисточники.', 26, 4, 13],
    ['vk-courses', '18', 'lift', 'Подбираю вводный курс по лифтингу. Устроил бы модуль за 12 000 рублей, если можно увидеть пробный урок.', 28, 5, 6, 12000],
    ['vk-skin', '11', 'trust', 'Выбираю между двумя программами. Хочу заранее посмотреть, кто преподаёт и есть ли записи занятий.', 14, 9, 4],
    ['max-courses', '26', 'practice', 'В коротком видео с разбором темы было проще разобраться, чем в длинном анонсе курса.', 17, 2, 8],
    ['max-care', '20', 'care', 'Обсуждаем, стоит ли делать отдельный урок про вопросы, которые возникают после процедур.', 14, 3, 6],
    ['max-courses', '15', 'trust', 'Хочется посмотреть конспект пробного занятия, прежде чем выбирать программу.', 11, 3, 4],
  ].map(([id, day, theme, text, positive, negative, forwards, price, age], index) => ({
    id: `cos-${index}`, date: `2026-11-${day}`, source: sourceIndex.get(id), text, theme, price, age,
    views: 270 + positive * 19, forwards,
    comments: Math.round((positive + negative) / 6),
    counts: { positive, negative, neutral: 4, other: 1, total: positive + negative + 5 },
  }));

  function platformEdit(text, chosen) {
    const found = platforms.filter((_, index) => [
      /телеграм|telegram|только\s+тг(?:\s|$)|(?:^|\s)тг(?:\s|$)/iu,
      /вконтакте|(?:^|[^\p{L}])вк(?:$|[^\p{L}])/iu,
      /(?:^|[^\p{L}])(?:max|макс)(?:$|[^\p{L}])/iu,
    ][index].test(text));
    if (!found.length) return chosen;
    if (/без |убер|исключ/iu.test(text)) return chosen.filter(name => !found.includes(name));
    if (/добав/iu.test(text)) return platforms.filter(name => chosen.includes(name) || found.includes(name));
    return found;
  }

  function cosmeticSelection(chosen, dateRange) {
    const sources = cosmeticSources.filter(source => chosen.includes(source.platform));
    const rows = cosmeticPosts.filter(entry => chosen.includes(entry.source.platform) && withinDates(entry, dateRange));
    const themes = Object.entries(themeNames).map(([key, title]) => {
      const entries = rows.filter(entry => entry.theme === key);
      return { title, entries, action: themeActions[key], forwards: entries.reduce((sum, entry) => sum + entry.forwards, 0),
        positive: entries.reduce((sum, entry) => sum + entry.counts.positive, 0),
        negative: entries.reduce((sum, entry) => sum + entry.counts.negative, 0) };
    }).filter(theme => theme.entries.length).sort((a, b) => b.entries.length - a.entries.length || b.forwards - a.forwards);
    return { sources, rows, themes };
  }

  function withinDates(entry, scope) {
    return (!scope.from || entry.date >= scope.from) && (!scope.to || entry.date <= scope.to);
  }

  const patterns = {
    'вандализм': /вандализм\p{L}*/iu, 'вандалы': /вандал(?:ы|ов|ам|ами|а|ом|у)?(?:[^\p{L}]|$)/iu,
    'разрушили': /разруш\p{L}*/iu, 'разгромили': /разгром\p{L}*/iu, 'сломали': /слома\p{L}*/iu,
    'испортили': /испорт\p{L}*/iu, 'повредили': /поврежд\p{L}*|повред\p{L}*/iu, 'разбили': /разби\p{L}*/iu,
  };
  function vandalSelection(terms, scope) {
    const sources = demoData.sources.filter(source =>
      (!scope.region || source.region === scope.region) &&
      (!scope.type || source.type === scope.type) &&
      (!scope.category || source.category === scope.category));
    const ids = new Set(sources.map(source => source.id));
    const candidates = demoData.publications.filter(entry => ids.has(entry.source.id) && withinDates(entry, scope) &&
      terms.some(term => patterns[term]?.test(entry.text) ?? researchDemo.normalize(entry.text).includes(researchDemo.normalize(term))));
    const rows = candidates.filter(entry => entry.tags.includes('vandal') || entry.tags.includes('vandal-related'));
    const groups = Object.entries(Object.groupBy(rows, entry => entry.source.region))
      .map(([region, items]) => ({ region, count: items.length,
        positive: items.reduce((sum, entry) => sum + entry.counts.positive, 0),
        negative: items.reduce((sum, entry) => sum + entry.counts.negative, 0) }))
      .sort((a, b) => b.count - a.count || a.region.localeCompare(b.region, 'ru'));
    return { sources, candidates, rows, groups };
  }

  const publicationHeaders = ['Дата', 'Платформа', 'Источник', 'Регион источника', 'Категория', 'Подписчики', 'Текст', 'Просмотры', 'Пересылки', 'Комментарии', 'Реакции всего', 'Положительные', 'Отрицательные', 'Нейтральные', 'Неоднозначные'];
  function publicationSheet(rows) {
    return { name: 'Публикации', rows: [
      publicationHeaders,
      ...rows.map(entry => [
        entry.date, entry.source.platform || 'Telegram', entry.source.name, entry.source.region, entry.source.category,
        entry.source.audience, entry.text, entry.views, entry.forwards, entry.comments.length ?? entry.comments,
        entry.counts.total, entry.counts.positive, entry.counts.negative, entry.counts.neutral, entry.counts.other,
      ]),
    ] };
  }

  return { platforms, cosmeticPrompt, vandalPrompt, vandalTerms, platformEdit, cosmeticSelection, vandalSelection, publicationSheet };
})();
