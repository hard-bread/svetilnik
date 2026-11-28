function createResearchChat(view) {
  const { el, list, button, replyActions, begin, assistantMessage, showNewReply, evidenceTable, downloads, runProgress, number, periodFor } = view;
  const { filtersFrom } = researchDemo;
  const { platforms, cosmeticPrompt, vandalPrompt, vandalTerms, platformEdit, cosmeticSelection, vandalSelection, publicationSheet } = workflows;
  const approve = /^(?:да|давай|давайте|окей|ок|хорошо|соглас\p{L}*|поехали|начни\p{L}*|запуст\p{L}*|собер\p{L}*|подтвержд\p{L}*)(?:[\s!?.;,]|$)/iu;
  let active = null;

  function actions(items) {
    return replyActions(...items.map(([label, text, style]) => button(label, () => begin(text), style)));
  }

  function notes(parameters) {
    return { name: 'Параметры исследования', rows: [
      ['Параметр', 'Значение'], ['Данные', 'Иллюстративная выборка прототипа'], ...parameters,
    ] };
  }

  function regionScope(scope) {
    return [scope.region || 'Все регионы выборки', scope.type || 'Каналы и чаты', scope.category, periodFor(scope)].filter(Boolean).join(' · ');
  }

  function showHelp() {
    const content = assistantMessage();
    content.append(
      el('h4', '', 'Что можно исследовать'),
      el('p', '', 'Напишите задачу обычными словами. Я помогу выбрать площадки, источники, период и признаки, по которым стоит отбирать публикации. Затем покажу результат и подготовлю Excel.'),
      list([
        'Общественная реакция. Сравним отклик на конкретное событие по выбранным публикациям.',
        'Контент и спрос. Сравним, что обсуждают, пересылают и как реагируют в тематических сообществах Telegram, ВКонтакте и MAX.',
        'Научная выборка. Согласуем ключевые слова, проверим контекст и сохраним публикации для анализа.',
      ]),
      actions([['Подобрать темы для курса', cosmeticPrompt], ['Собрать выборку о вандализме', vandalPrompt]]),
    );
    showNewReply();
  }

  function showCosmeticPlan() {
    const { chosen, scope } = active;
    const content = assistantMessage();
    content.append(
      el('h4', '', 'Как подобрать темы для курса по косметологии'),
      el('p', '', 'Я бы начал с вопросов, которые люди уже задают в тематических сообществах. Так мы увидим, что стоит включить в курс и какие форматы попробовать в контенте.'),
      list([
        'Подобрать сообщества в категориях «Косметология», «Красота и здоровье» и «Медицина».',
        'Собрать публикации за выбранный период с просмотрами, комментариями, пересылками и реакциями.',
        'Сравнить темы по числу обсуждений, пересылок и отклику. Выделить вопросы о цене и формате обучения.',
      ], true),
      el('p', 'result-scope', `${chosen.join(' и ') || 'Выберите площадку'} · ${periodFor(scope)}`),
      el('p', '', 'Запустить с этими условиями или изменить площадки и период?'),
      actions([
        ...(chosen.length ? [['Запустить исследование ↗', 'Да, запускай', 'button primary']] : []),
        ['Только Telegram', 'Только Telegram'],
        ['Добавить MAX', 'Добавь MAX'],
      ]),
    );
    showNewReply();
  }

  function runCosmeticStudy() {
    const { chosen, scope } = active;
    const result = cosmeticSelection(chosen, scope);
    active = { ...active, phase: 'report', ...result };
    return runProgress('Изучаю обсуждения косметологии', [
      ['Подбираю тематические источники', `Источники в каталоге · ${result.sources.length}`],
      ['Собираю публикации и показатели', `Публикации за выбранный период · ${result.rows.length}`],
      ['Сравниваю темы и реакции', `Темы с публикациями · ${result.themes.length}`],
    ], showCosmeticReport);
  }

  function showCosmeticReport() {
    const { chosen, scope, sources, rows, themes } = active;
    const content = assistantMessage();
    content.append(el('h4', '', 'Что обсудить в курсе и контенте'), el('p', 'result-scope', `${chosen.join(' и ')} · ${periodFor(scope)} · Иллюстративная выборка`));
    if (!rows.length) {
      content.append(el('p', '', 'За этот период в выборке нет публикаций. Можно взять весь доступный период или выбрать другие площадки.'),
        actions([['Весь период', 'За весь период']]));
      showNewReply();
      return;
    }

    const categories = [...new Set(sources.map(source => source.category))].map(category =>
      `${category} — ${sources.filter(source => source.category === category).length}`).join(' · ');
    const byForwards = [...themes].sort((a, b) => b.forwards - a.forwards)[0];
    content.append(
      el('p', '', `В выборке из ${rows.length} публикаций чаще всего обсуждали «${themes[0].title.toLowerCase()}» (${themes[0].entries.length}). Больше всего пересылок у темы «${byForwards.title.toLowerCase()}» (${byForwards.forwards}).`),
      evidenceTable(['Тема', 'Публикации', 'Пересылки', 'Положительные', 'Отрицательные'], themes.map(theme =>
        [theme.title, theme.entries.length, theme.forwards, theme.positive, theme.negative])),
      el('p', 'result-scope', categories),
    );
    const prices = rows.filter(entry => entry.price && entry.price < 25000).map(entry => entry.price);
    const pricey = rows.some(entry => entry.price === 25000);
    const ageCount = rows.filter(entry => entry.age === '45+').length;
    if (prices.length) {
      const range = Math.min(...prices) === Math.max(...prices) ? number.format(prices[0]) : `${number.format(Math.min(...prices))}–${number.format(Math.max(...prices))}`;
      content.append(el('p', '', `В ${prices.length} сообщениях называли бюджет за курс в пределах ${range} ₽.${pricey ? ' В одном сообщении 25 000 ₽ за короткий модуль назвали высокой ценой.' : ''}${ageCount ? ` В ${ageCount} сообщениях авторы сами указали возраст 45+.` : ''}`));
    } else if (pricey) {
      content.append(el('p', '', 'В одном сообщении 25 000 ₽ за короткий вводный модуль назвали высокой ценой.'));
    }
    content.append(el('h4', '', 'Что проверить перед запуском'), list(themes.slice(0, 3).map(theme => theme.action)));
    const scopeSheet = notes([['Площадки', chosen.join(', ')], ['Период', periodFor(scope)]]);
    content.append(downloads([
      { title: 'Каталог тематических источников', count: `${sources.length} источников`, filename: 'cosmetology-sources.xlsx',
        sheets: [{ name: 'Источники', rows: [
          ['Платформа', 'Источник', 'Категория', 'Тип', 'Аудитория', 'Адрес (демо)'],
          ...sources.map(source => [source.platform, source.name, source.category, source.type, source.audience, source.url]),
        ] }, scopeSheet] },
      { title: 'Все публикации выборки', count: `${rows.length} публикаций с показателями`, filename: 'cosmetology-publications.xlsx',
        sheets: [publicationSheet(rows), { name: 'Темы', rows: [
          ['Тема', 'Публикации', 'Пересылки', 'Положительные', 'Отрицательные'],
          ...themes.map(theme => [theme.title, theme.entries.length, theme.forwards, theme.positive, theme.negative]),
        ] }, scopeSheet] },
    ]), actions([['Составить темы для контента', 'Составь темы для контента'], ['Оставить Telegram', 'Только Telegram']]));
    showNewReply();
  }

  function showCosmeticFollowUp() {
    const content = assistantMessage();
    const themes = active.themes || [];
    content.append(el('h4', '', 'Темы для первых публикаций'));
    content.append(themes.length ? list(themes.map(theme => `${theme.title}. ${theme.action}`), true) : el('p', '', 'Сначала изменим период, чтобы получить публикации для анализа.'));
    showNewReply();
  }

  function showVandalMode() {
    const content = assistantMessage();
    content.append(
      el('h4', '', 'Уточним, что включать в научную выборку'),
      el('p', '', 'Нужны только сообщения со словом «вандализм» и его формами? Или вандализм как явление, включая описания случаев, в которых это слово могло вовсе не встретиться?'),
      el('p', 'result-scope', `Telegram · ${regionScope(active.scope)}`),
      actions([['Только слово', 'Только слово вандализм'], ['Вандализм как явление', 'Как явление', 'button primary']]),
    );
    showNewReply();
  }

  function showVandalTerms() {
    active.phase = 'terms';
    const content = assistantMessage();
    content.append(
      el('h4', '', 'Согласуем список ключевых слов'),
      el('p', '', active.terms.map(term => `«${term}»`).join(', ')),
      el('p', '', 'По этим словам соберу кандидатов, затем оставлю сообщения о вандализме по контексту. Список можно подтвердить или написать, какие слова добавить или убрать.'),
      el('p', 'result-scope', `Telegram · ${regionScope(active.scope)}`),
      actions([['Подтвердить и собрать ↗', 'Подтверждаю список', 'button primary'], ['Искать только слово', 'Только слово вандализм']]),
    );
    showNewReply();
  }

  function runVandalStudy() {
    const result = vandalSelection(active.terms, active.scope);
    active = { ...active, phase: 'report', ...result };
    return runProgress('Собираю корпус публикаций', [
      ['Настраиваю источники и период', `Источники в выборке · ${result.sources.length}`],
      ['Ищу по согласованным словам', `Кандидаты по словам · ${result.candidates.length}`],
      ['Проверяю контекст совпадений', `Публикации в итоговом корпусе · ${result.rows.length}`],
    ], showVandalReport);
  }

  function showVandalReport() {
    const { rows, terms, scope, candidates } = active;
    const content = assistantMessage();
    const matchedSources = new Set(rows.map(entry => entry.source.id)).size;
    content.append(el('h4', '', 'Выборка о вандализме'), el('p', 'result-scope', `Telegram · ${regionScope(scope)} · Иллюстративная выборка`));
    if (!rows.length) {
      content.append(el('p', '', 'По этим словам и фильтрам публикации о вандализме в выборку не попали. Можно расширить период, сменить регион или добавить термины.'),
        actions([['Вернуться к словам', 'Как явление'], ['Снять фильтры', 'Все регионы, все источники, за весь период']]));
      showNewReply();
      return;
    }
    content.append(
      el('p', '', `По словам нашёл ${candidates.length} совпадений. В итоговой выборке ${rows.length} публикаций из ${matchedSources} источников. В Excel есть дата, текст, источник, число подписчиков, просмотры, комментарии, пересылки и реакции по группам.`),
      evidenceTable(['Дата', 'Регион', 'Фрагмент публикации'], rows.slice(0, 3).map(entry => [entry.date, entry.source.region, entry.text])),
      downloads([{ title: 'Корпус публикаций о вандализме', count: `${rows.length} публикаций`, filename: 'vandalism-publications.xlsx',
        sheets: [publicationSheet(rows), notes([['Ключевые слова', terms.join(', ')], ['Выборка', regionScope(scope)], ['Совпадений по словам', candidates.length]])] }]),
      el('p', '', 'Что хотите узнать по этой выборке?'),
      actions([['Сравнить регионы и реакции', 'В каком регионе чаще упоминают вандализм и на что реагируют положительно или отрицательно?']]),
    );
    showNewReply();
  }

  function showVandalAnalysis() {
    const { groups, rows, scope } = active;
    const content = assistantMessage();
    content.append(el('h4', '', 'Где чаще упоминают вандализм и на что реагируют'));
    if (groups.length) {
      const first = groups.filter(group => group.count === groups[0].count);
      const positive = rows.filter(row => row.counts.positive > row.counts.negative).sort((a, b) => b.counts.positive - a.counts.positive)[0];
      const negative = [...rows].filter(row => row.counts.negative > row.counts.positive).sort((a, b) => b.counts.negative - a.counts.negative)[0];
      content.append(
        el('p', 'result-scope', regionScope(scope)),
        el('p', '', first.length === 1 ? `Больше всего упоминаний в источниках региона «${first[0].region}» (${first[0].count}).` : `Чаще всего тему упоминают в источниках следующих регионов: ${first.map(group => group.region).join(', ')} (по ${first[0].count}).`),
        evidenceTable(['Регион источника', 'Публикации', 'Положительные', 'Отрицательные'], groups.map(group => [group.region, group.count, group.positive, group.negative])),
      );
      if (positive) content.append(el('p', '', `Положительный отклик заметнее у публикации «${positive.text}» (${positive.counts.positive} положительных реакций).`));
      if (negative) content.append(el('p', '', `Отрицательный отклик заметнее у публикации «${negative.text}» (${negative.counts.negative} отрицательных реакций).`));
      content.append(el('p', 'result-scope', 'Реакции относятся к публикации. Контекст помогает понять, отвечают ли люди на само происшествие, устранение ущерба или предложение решить проблему.'));
    } else content.append(el('p', '', 'В текущих границах нет публикаций для сопоставления.'));
    showNewReply();
  }

  function handleCosmetic(text) {
    const edited = platformEdit(text, active.chosen);
    const platformChanged = edited.join() !== active.chosen.join();
    const dates = filtersFrom(text);
    const periodChanged = 'from' in dates || 'to' in dates;
    if (platformChanged || periodChanged) {
      const scope = { ...active.scope };
      if (periodChanged) Object.assign(scope, { from: dates.from || '', to: dates.to || '' });
      active = { kind: 'cosmetology', phase: 'plan', chosen: edited, scope };
      if (edited.length && approve.test(text)) runCosmeticStudy();
      else showCosmeticPlan();
      return true;
    }
    if (active.phase === 'plan' && active.chosen.length && approve.test(text)) {
      runCosmeticStudy();
      return true;
    }
    if (active.phase === 'report' && /контент|программ|публикац\p{L}* для сайта|что.*дальше/iu.test(text)) {
      showCosmeticFollowUp();
      return true;
    }
    return false;
  }

  function handleVandal(text) {
    if (active.phase === 'report' && /по регионам|каком регионе|где чаще|реагир|что .*дальше/iu.test(text)) {
      showVandalAnalysis();
      return true;
    }
    if (/только (?:само )?слов|буквальн|слово и его форм/iu.test(text)) {
      Object.assign(active, { terms: ['вандализм'] });
      runVandalStudy();
      return true;
    }
    if (/как явлени|расшир\p{L}* поис|по смыслу/iu.test(text)) {
      active.terms = [...vandalTerms];
      showVandalTerms();
      return true;
    }
    const termEdit = text.match(/^(добав\p{L}*|убер\p{L}*|исключ\p{L}*)\s+(?:слова?\s+)?(.+)/iu);
    if (termEdit && active.phase !== 'mode') {
      const extra = termEdit[2].split(/[,;]|\s+и\s+/u).map(researchDemo.normalize).filter(Boolean).slice(0, 10);
      const next = /^добав/iu.test(termEdit[1]) ? [...new Set([...active.terms, ...extra])] : active.terms.filter(term => !extra.includes(term));
      if (next.length) active.terms = next;
      showVandalTerms();
      return true;
    }
    const filters = filtersFrom(text);
    if (['region', 'type', 'category', 'from', 'to'].some(key => key in filters)) {
      active.scope = { ...active.scope, ...filters };
      if (active.phase === 'report') runVandalStudy();
      else if (active.phase === 'terms') showVandalTerms();
      else showVandalMode();
      return true;
    }
    if (active.phase === 'terms' && approve.test(text)) {
      runVandalStudy();
      return true;
    }
    return false;
  }

  return {
    reset: () => { active = null; },
    handle(text, scenario) {
      if (!scenario && active?.kind === 'cosmetology' && handleCosmetic(text)) return true;
      if (!scenario && active?.kind === 'vandal' && handleVandal(text)) return true;
      if (scenario === 'cosmetology' || !scenario && /косметолог/iu.test(text)) {
        active = { kind: 'cosmetology', phase: 'plan', chosen: platformEdit(text, platforms.slice(0, 2)), scope: filtersFrom(text) };
        showCosmeticPlan();
        return true;
      }
      if (scenario === 'vandal' || !scenario && /вандал(?:изм|[а-яё]{0,3}(?:[^\p{L}]|$))/iu.test(text)) {
        active = { kind: 'vandal', phase: 'mode', terms: ['вандализм'], scope: filtersFrom(text) };
        if (!handleVandal(text)) showVandalMode();
        return true;
      }
      if (scenario === 'help' || !scenario && /что (?:ты |вы )?(?:можешь|умеешь)|как (?:пользоваться|работает сервис)|^привет[!. ]*$/iu.test(text)) {
        active = null;
        showHelp();
        return true;
      }
      active = null;
      return false;
    },
  };
}
