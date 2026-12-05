(() => {
  const { scenarios, regions, categories, defaults, parseRequest, refinement, getResults, analyse, columnsFor, normalize } = researchDemo;
  const { sources, snapshotDate } = demoData;
  const catalogSources = typeof sverdlovskCatalog !== 'undefined' && Array.isArray(sverdlovskCatalog) ? sverdlovskCatalog : [];
  const workspace = document.querySelector('#assistant');
  const chat = document.querySelector('#chat-scroll');
  const messages = document.querySelector('#messages');
  const welcome = document.querySelector('#welcome');
  const composer = document.querySelector('#composer');
  const prompt = document.querySelector('#prompt');
  const send = composer.querySelector('.send');
  const chatNote = document.querySelector('.chat-note');
  const dialog = document.querySelector('#dialog');
  const dialogTitle = document.querySelector('#dialog-title');
  const dialogBody = document.querySelector('#dialog-body');
  const number = new Intl.NumberFormat('ru-RU');
  const percent = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 1 });
  let current = null;
  let pending = null;
  let ranking = null;
  let audience = null;
  let paslerStage = '';
  let compareTyumen = false;
  let runVersion = 0;
  let running = false;
  let liveHistory = [];
  let liveController = null;
  let modelAvailable = false;
  let modalTrigger;

  function el(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text != null) element.textContent = text;
    return element;
  }

  function button(text, action, className = 'chip') {
    const element = el('button', className, text);
    element.type = 'button';
    element.addEventListener('click', action);
    return element;
  }

  function list(items, ordered = false) {
    const element = el(ordered ? 'ol' : 'ul');
    element.append(...items.map(item => el('li', '', item)));
    return element;
  }

  function evidenceTable(headers, rows) {
    const viewport = el('div', 'table-scroll');
    viewport.tabIndex = 0;
    viewport.setAttribute('role', 'region');
    viewport.setAttribute('aria-label', headers.join(' · '));
    const table = el('table');
    const header = table.createTHead().insertRow();
    for (const label of headers) {
      const cell = el('th', '', label);
      cell.scope = 'col';
      header.append(cell);
    }
    const body = table.createTBody();
    for (const values of rows) {
      const row = body.insertRow();
      for (const value of values) {
        const cell = row.insertCell();
        if (value instanceof Node) cell.append(value);
        else cell.textContent = value;
      }
    }
    viewport.append(table);
    return viewport;
  }

  function showMessages() {
    welcome.hidden = true;
    messages.hidden = false;
  }

  function showNewReply() {
    const last = messages.lastElementChild;
    if (!last) return;
    const distance = last.getBoundingClientRect().top - chat.getBoundingClientRect().top;
    chat.scrollTop += Math.min(distance - 10, Math.max(0, chat.scrollHeight - chat.clientHeight));
  }

  function userMessage(text) {
    showMessages();
    messages.append(el('p', 'user-message', text));
  }

  function assistantMessage() {
    showMessages();
    const message = el('article', 'assistant-message');
    message.setAttribute('aria-label', 'Ассистент');
    const mark = el('span', 'message-mark magnifier');
    mark.setAttribute('aria-hidden', 'true');
    const content = el('div', 'message-content');
    message.append(mark, content);
    messages.append(message);
    return content;
  }

  function liveText(content, value) {
    for (const paragraph of value.split(/\n{2,}/).map(item => item.trim()).filter(Boolean)) {
      content.append(el('p', '', paragraph));
    }
  }

  function liveTable(table) {
    if (!table?.headers?.length || !Array.isArray(table.rows)) return null;
    const preview = table.rows.slice(0, 8);
    const section = el('div', 'result');
    section.append(
      el('p', 'result-scope', table.source || 'Подборка публикаций'),
      evidenceTable(table.headers, preview),
    );
    if (table.rows.length > preview.length) section.append(el('p', '', `Показаны первые ${preview.length} из ${table.rows.length} публикаций.`));
    section.append(button('Скачать Excel ↓', () => saveWorkbook([
      { name: 'Публикации', rows: [table.headers, ...table.rows] },
    ], 'svetilnik-selection.xlsx'), 'button primary'));
    return section;
  }

  // Public GitHub Pages cannot hold secrets. The OpenAI key stays only in the
  // Cloudflare Worker; this page sends questions to that protected endpoint.
  const apiUrl = 'https://svetilnik-data-api.xyushareshalova.workers.dev/api/chat';
  const liveAiEnabled = false;

  async function askModel(text) {
    if (running) return;
    current = pending = ranking = audience = null;
    paslerStage = '';
    compareTyumen = false;
    userMessage(text);
    const version = ++runVersion;
    running = true;
    send.disabled = true;
    const content = assistantMessage();
    content.append(el('p', '', 'Изучаю запрос…'));
    showNewReply();
    liveHistory.push({ role: 'user', content: text });
    liveHistory = liveHistory.slice(-12);
    liveController = new AbortController();
    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        signal: liveController.signal,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: liveHistory }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.reply) throw new Error(data.error || 'Не удалось получить ответ.');
      if (version !== runVersion) return;
      content.replaceChildren();
      liveText(content, data.reply);
      for (const table of data.tables || []) {
        const rendered = liveTable(table);
        if (rendered) content.append(rendered);
      }
      liveHistory.push({ role: 'assistant', content: data.reply });
      liveHistory = liveHistory.slice(-12);
    } catch (error) {
      if (version !== runVersion || error.name === 'AbortError') return;
      content.replaceChildren(el('p', '', error.message || 'Модель сейчас не отвечает. Попробуйте ещё раз.'));
    } finally {
      if (version === runVersion) {
        running = false;
        send.disabled = false;
        liveController = null;
        showNewReply();
      }
    }
  }

  async function checkModel() {
    if (!liveAiEnabled) {
      modelAvailable = false;
      chatNote.textContent = 'Демо-ассистент · Telegram · Свердловская область';
      return;
    }
    try {
      const response = await fetch(apiUrl);
      const data = await response.json();
      modelAvailable = response.ok && data.enabled === true;
    } catch {
      modelAvailable = false;
    }
    chatNote.textContent = modelAvailable ? 'ИИ-ассистент · Telegram' : 'Telegram-ассистент';
  }

  const guided = createResearchChat({
    el, list, button, replyActions, begin, assistantMessage, showNewReply, evidenceTable, downloads, runProgress, number, periodFor,
  });

  function begin(text, scenario) {
    if (running) return;
    userMessage(text);
    const directRank = !scenario && insights.rankRequest(text, ranking);
    if (directRank) {
      current = pending = audience = null;
      showRank(directRank);
      return;
    }
    if (guided.handle(text, scenario)) {
      current = pending = ranking = audience = null;
      paslerStage = '';
      compareTyumen = false;
      return;
    }
    if (handlePasler(text, scenario)) return;
    paslerStage = '';
    compareTyumen = false;
    if (scenario === 'abortion' || !scenario && /аборт/iu.test(text) && /екатеринбург|свердловск/iu.test(text)) {
      current = pending = ranking = audience = null;
      showAbortion();
      return;
    }
    if (scenario === 'archive' || !scenario && insights.archiveRequest(text)) {
      current = pending = ranking = audience = null;
      showArchive();
      return;
    }
    const rank = insights.rankRequest(text, ranking);
    if (rank) {
      current = pending = audience = null;
      showRank(rank);
      return;
    }
    const active = pending || current;
    const updated = !scenario && refinement(text, active);
    const start = /^(?:да|запускай|запусти|начинай|начни|согласен|согласна|поехали)(?:[\s!.?]|$)/iu.test(text);
    if (pending && start) {
      runStudy(updated || pending);
      return;
    }
    if (updated) {
      if (pending) showPlan(updated);
      else showResults(updated);
      return;
    }
    const settings = parseRequest(text, scenario);
    const profile = (!scenario || ['audience', 'dental'].includes(scenario)) && insights.audienceRequest(text, audience);
    if (profile && !settings?.analysis) {
      current = pending = ranking = null;
      showAudience(profile);
      return;
    }
    pending = null;
    ranking = audience = null;
    if (!settings) {
      const content = assistantMessage();
      content.append(
        el('p', '', 'Какую тему или задачу хотите изучить? Могу подобрать публикации, сравнить отклик на новости или помочь собрать исследование под вашу задачу.'),
        replyActions(
          button('Упоминания вандализма ↗', () => begin(scenarios.vandal.prompt, 'vandal')),
          button('Как изучить свою аудиторию ↗', () => begin(insights.quickPrompts.audience, 'audience')),
        ),
      );
      showNewReply();
      return;
    }
    if (settings.analysis && !scenarios[settings.scenario].directAnalysis) showPlan(settings);
    else showResults(settings);
  }

  function replyActions(...buttons) {
    const container = el('div', 'reply-actions');
    container.append(...buttons);
    return container;
  }

  function scopeFor(settings) {
    const parts = [settings.region || 'Все регионы выборки', settings.category || 'Все категории', settings.type || 'Каналы и чаты'];
    if (settings.from || settings.to) parts.push(periodFor(settings));
    if (settings.sourceId) parts.push(sources.find(source => source.id === settings.sourceId).name);
    return parts.join(' · ');
  }

  function periodFor(settings) {
    if (settings.from && settings.to) return `${settings.from} — ${settings.to}`;
    if (settings.from) return `с ${settings.from}`;
    if (settings.to) return `до ${settings.to}`;
    return 'Весь доступный период';
  }

  function showPlan(settings) {
    pending = settings;
    const { goal, question, plan } = scenarios[settings.scenario];
    const content = assistantMessage();
    content.append(el('p', '', goal), el('p', '', question), list(plan, true), el('p', 'result-scope', scopeFor(settings)));
    const run = button('Запустить исследование ↗', () => {
      if (running) return;
      userMessage('Запустить исследование');
      runStudy(settings);
    }, 'button primary');
    content.append(replyActions(run, button('Уточнить выборку', event => openFilters(settings, event.currentTarget, showPlan))));
    showNewReply();
  }

  function runStudy(settings) {
    pending = null;
    return runProgress('Собираю выборку и анализирую обсуждения', scenarios[settings.scenario].plan.map(label => [label]), () => showResults(settings));
  }

  async function runProgress(title, steps, finish) {
    const version = ++runVersion;
    running = true;
    send.disabled = true;
    const stages = list(steps.map(([label]) => label), true);
    stages.className = 'run-plan';
    const content = assistantMessage();
    content.append(el('h4', '', title), stages);
    showNewReply();
    for (const [index, stage] of Array.from(stages.children).entries()) {
      stage.dataset.stage = 'active';
      await new Promise(resolve => setTimeout(resolve, 380));
      if (version !== runVersion) return;
      stage.dataset.stage = 'done';
      if (steps[index][1]) stage.append(el('span', 'stage-summary', steps[index][1]));
    }
    content.firstElementChild.textContent = 'Этапы исследования завершены';
    running = false;
    send.disabled = false;
    finish();
  }

  function applyAction(text, settings) {
    if (running) return;
    userMessage(text);
    showResults(settings);
  }

  function showResults(settings) {
    current = settings;
    pending = null;
    ranking = audience = null;
    const { rows, terms } = getResults(settings);
    const columns = columnsFor(settings);
    const sourceCount = new Set(rows.map(row => row.source.id)).size;
    const totalReactions = rows.reduce((sum, row) => sum + row.counts.total, 0);
    const content = assistantMessage();
    content.append(el('h4', '', settings.title));
    const matchSummary = settings.scenario === 'ostrovok' ? 'Разбор контекста упоминаний в иллюстративной выборке.'
      : settings.browse ? 'Публикации из выбранного источника.'
      : settings.analysis ? 'Собрал обсуждения по вашему вопросу.'
        : `Поиск по ${terms.length === 1 ? 'слову или фразе' : 'ключевым словам'}: ${terms.map(term => `«${term}»`).join(', ')}.`;
    content.append(el('p', '', matchSummary));
    const result = el('div', 'result');
    result.append(el('p', 'result-scope', scopeFor(settings)));

    if (rows.length) {
      const stats = el('div', 'stats');
      stats.append(
        el('span', '', `Сообщения · ${number.format(rows.length)}`),
        el('span', '', `Источники · ${number.format(sourceCount)}`),
      );
      if (settings.reactions !== 'none') stats.append(el('span', '', `Реакции · ${number.format(totalReactions)}`));
      result.append(stats);
      if (settings.scenario === 'ostrovok' && settings.analysis) result.append(analysisPanel(settings, rows));
      result.append(resultsTable(rows, settings, columns));
      if (settings.scenario !== 'ostrovok' && settings.analysis) result.append(analysisPanel(settings, rows));
    } else {
      result.append(el('p', '', 'В доступной выборке нет сообщений по этим условиям. Можно изменить период или расширить круг источников.'));
    }

    const tools = el('div', 'result-actions');
    if (rows.length) tools.append(button('Скачать Excel ↓', () => exportResults(settings, rows, terms, columns), 'button primary'));
    tools.append(button('Фильтры и поля', event => openFilters(settings, event.currentTarget, next => applyAction('Обновить параметры выборки', next)), 'button'));
    result.append(tools);
    content.append(result);
    const suggestions = [];
    if (settings.related.length && !settings.expanded) suggestions.push(
      button('Добавить связанные слова ↗', () => {
        if (running) return;
        userMessage('Предложи связанные слова');
        const proposal = assistantMessage();
        proposal.append(
          el('p', '', `Для поиска вандализма как явления можно добавить выражения: ${settings.related.join(', ')}. Они помогут найти описания похожих случаев. Совпадения стоит проверять по контексту.`),
          replyActions(button('Искать по этому списку ↗', () => applyAction('Добавь эти слова в поиск', { ...settings, expanded: true }))),
        );
        showNewReply();
      }),
    );
    if (rows.length && sourceCount > 1 && !settings.grouped) suggestions.push(
      button('Вкладки по регионам ↗', () => applyAction('Раздели результат по регионам', { ...settings, grouped: true })),
    );
    if (rows.length && settings.reactions !== 'split') suggestions.push(
      button('Разделить реакции ↗', () => applyAction('Раздели реакции по группам', { ...settings, reactions: 'split' })),
    );
    if (suggestions.length) content.append(replyActions(...suggestions));
    showNewReply();
  }

  function humanDate(iso) {
    return new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
  }

  function showRank(request) {
    ranking = request;
    const { settings, metric, limit, explain } = request;
    const { rows } = getResults(settings);
    const sorted = insights.rankedRows(request, rows);
    const targetDate = settings.from && settings.from === settings.to ? humanDate(settings.from) : periodFor(settings);
    const location = insights.cities[settings.region] || settings.region || 'Все регионы выборки';
    const content = assistantMessage();
    const filtersButton = button('Уточнить выборку', event => openFilters(settings, event.currentTarget, next => showRank({ ...request, settings: next })));
    if (!sorted.length) {
      content.append(el('p', '', `За этот период в доступной выборке нет публикаций по запросу. ${location} · ${targetDate}.`));
      const latest = insights.latestDay(settings);
      if (latest) {
        content.append(replyActions(button(`Показать данные за ${humanDate(latest)} ↗`, () => {
          userMessage(`Покажи данные за ${humanDate(latest)}`);
          showRank({ ...request, settings: { ...settings, from: latest, to: latest } });
        }), filtersButton));
      } else {
        content.append(replyActions(filtersButton));
      }
      showNewReply();
      return;
    }

    const first = sorted[0];
    const title = first.text.split(/(?<=\.)\s/u)[0].replace(/\.$/u, '');
    const { label, read } = insights.metrics[metric];
    const displayValue = metric === 'share' ? percent.format(read(first)) : number.format(read(first));
    content.append(
      el('h4', '', explain ? 'Как я выбрал публикацию' : title),
      el('p', 'result-scope', `${location} · ${targetDate} · ${settings.category || 'Каналы и чаты'} · Публикаций в выборке: ${rows.length}`),
      el('p', '', `Эта публикация на первом месте по выбранному критерию «${label.toLowerCase()}» — ${displayValue}. Всего под ней ${number.format(first.counts.total)} реакций, из них ${number.format(first.counts.negative)} отрицательных (${percent.format(first.counts.negative / first.counts.total)}).`),
      el('blockquote', 'source-quote', first.text),
      el('p', 'result-scope', `Источник в выборке — «${first.source.name}», ${humanDate(first.date)}. В рейтинге сравниваются реакции на публикации.`),
    );
    if (explain) {
      content.append(el('p', '', 'Я применил одинаковые фильтры ко всем публикациям и отсортировал их по одному показателю. Отрицательные эмодзи могут относиться к событию, решению или подаче публикации. Тексты комментариев помогают понять контекст.'));
    }
    const result = el('div', 'result');
    const columns = columnsFor(settings);
    if (limit > 1) result.append(resultsTable(sorted.slice(0, limit), settings, columns));
    const actions = [
      button('Открыть публикацию ↗', event => openEntry(first, event.currentTarget)),
      button('Скачать выборку Excel ↓', () => exportResults(settings, sorted, [], columns, label)),
      filtersButton,
    ];
    if (metric === 'negative') actions.unshift(button('Сравнить по доле негатива', () => begin('А по доле отрицательных реакций?')));
    if (limit < rows.length) actions.unshift(button('Показать топ-3', () => begin('Покажи топ-3')));
    result.append(replyActions(...actions));
    content.append(result);
    showNewReply();
  }

  function showAudience(profile) {
    audience = profile;
    const content = assistantMessage();
    if (!profile.topic) {
      content.append(
        el('p', '', 'Начните с обсуждений перед покупкой. В открытых тематических и городских чатах можно увидеть, как люди описывают проблему, какие альтернативы сравнивают и что заставляет сомневаться.'),
        el('p', '', 'Что вы предлагаете и в каком городе работаете? Например, «детские центры в Екатеринбурге» или «стоматология в Екатеринбурге».'),
        replyActions(
          button('Детские центры в Екатеринбурге ↗', () => begin(scenarios.family.prompt, 'family')),
          button('Стоматология в Екатеринбурге ↗', () => begin(scenarios.dental.prompt, 'dental')),
        ),
      );
      showNewReply();
      return;
    }
    const query = [profile.topic, profile.region, profile.location].filter(Boolean).join(' ');
    const fitted = profile.region && parseRequest(`Разбери, как люди выбирают: ${query}`);
    if (fitted?.analysis) {
      content.append(el('p', '', `Для этой задачи подойдёт исследование открытых обсуждений в регионе «${profile.region}». Сначала я покажу план.`));
      showPlan({ ...fitted, query: profile.original, region: profile.region });
      return;
    }
    content.append(
      el('h4', '', `Как изучить аудиторию · ${profile.topic}`),
      el('p', '', `Я бы начал со спроса в открытых обсуждениях${profile.location ? ` по географии «${profile.location}»` : ''} и собрал сообщения, где люди ищут или сравнивают похожие предложения.`),
      list([
        'Выбрать открытые местные и тематические чаты. Для начала взять последние 30 дней.',
        'Найти вопросы со словами «ищу», «посоветуйте», «сколько стоит» и «где лучше» рядом с названием услуги.',
        'Разметить причины выбора, барьеры и ожидания. Сохранить примеры, чтобы проверить выводы по исходным сообщениям.',
      ], true),
    );
    if (!profile.location) {
      content.append(el('p', '', 'Какой город или регион взять для первого среза?'));
    } else {
      const search = {
        ...defaults, query: profile.original, title: `Обсуждения · ${profile.topic}`, terms: [profile.topic],
        related: [], region: profile.region || profile.location,
      };
      content.append(replyActions(button('Проверить доступные публикации ↗', () => applyAction('Проверь публикации по этой задаче', search))));
    }
    showNewReply();
  }

  function externalLink(text, url) {
    const link = el('a', 'case-link', text);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener';
    return link;
  }

  function handlePasler(text, scenario) {
    const query = text.trim();
    const asksPasler = scenario === 'pasler' || !scenario && /паслер/iu.test(query) && /стал|избран|выбор|губернатор|инаугурац|присяг/iu.test(query);
    if (asksPasler) {
      current = pending = ranking = audience = null;
      compareTyumen = false;
      showPaslerPlan();
      return true;
    }
    if (!paslerStage) return false;
    if (/серов/iu.test(query)) {
      showSerovSources();
      return true;
    }
    if (/отдельн\p{L}* срез|сравни (?:оба|обе)|всё равно добавь тюмен/iu.test(query)) {
      compareTyumen = true;
      showPaslerCollection('Возьму Свердловскую область основной выборкой. Тюменскую область отмечу как отдельный срез для сравнения.');
      return true;
    }
    if (/тюмен/iu.test(query)) {
      showPaslerScopeAdvice();
      return true;
    }
    const agreed = /^(?:да|окей|ок|хорошо|согласен|согласна|давай)(?:[\s!.?,]|$)/iu.test(query);
    if (paslerStage === 'scope' && (agreed || /(?:только|оставь)\s+свердловск/iu.test(query) || /^(?:собери|запусти|посчитай)/iu.test(query))) {
      compareTyumen = false;
      showPaslerCollection('Хорошо, берём Свердловскую область.');
      return true;
    }
    if (paslerStage === 'collect' && /врио|март|итоги выборов|победа на выборах/iu.test(query) && !/вступлен|инаугурац/iu.test(query)) {
      const content = assistantMessage();
      content.append(el('p', '', 'Назначение врио, итоги выборов и вступление в должность — разные события. В этой готовой выборке я могу проверить публикации о вступлении в должность.'),
        replyActions(button('Исследовать вступление в должность', () => begin('Да, изучаем вступление в должность'))));
      showNewReply();
      return true;
    }
    if (paslerStage === 'collect' && (agreed || scenario === 'pasler-result' || /^(?:посчитай|собери|запусти|скачай|покажи (?:результат|отклик|таблицу))/iu.test(query))) {
      runPaslerResearch();
      return true;
    }
    if (paslerStage === 'results' && /^(?:покажи|скачай|дай).{0,30}(?:файл|выборк|таблиц|отч[её]т)/iu.test(query)) {
      showPaslerResults();
      return true;
    }
    return false;
  }

  function showPaslerPlan() {
    paslerStage = 'scope';
    const study = insights.paslerStudy;
    const content = assistantMessage();
    content.append(
      el('h4', '', 'Как изучим отклик на вступление Паслера в должность'),
      el('p', '', 'Для этой задачи начнём с Telegram. Там можно сравнить, как аудитории региональных каналов отреагировали на одни и те же новости.'),
      el('p', '', `1. Подберём источники. В каталоге Свердловской области ${study.catalogCount} источник. Проверим весь список. Вот несколько популярных каналов по данным TGStat.`),
      evidenceTable(['Канал', 'Категория', 'Подписчики'], study.largest.map(([name, handle, category, count]) => [
        externalLink(name, `https://tgstat.ru/channel/@${handle}`), category || '—', count == null ? '—' : number.format(count),
      ])),
      el('p', '', 'Всё правильно? Анализируем отклик в источниках Свердловской области?'),
      replyActions(
        button('Да, только Свердловская область', () => begin('Да, только Свердловская область'), 'button primary'),
        button('Добавим Тюменскую область?', () => begin('Давай ещё Тюменскую область')),
        button('Учтены каналы Серова?', () => begin('А тут учтены каналы Серова?')),
      ),
    );
    showNewReply();
  }

  function showPaslerScopeAdvice() {
    paslerStage = 'scope';
    const content = assistantMessage();
    content.append(
      el('p', '', 'Предлагаю оставить Свердловскую область основной выборкой. Паслер вступил в должность губернатора именно этого региона. Отклик в Тюменской области можно сравнить отдельно.'),
      replyActions(
        button('Оставить Свердловскую область', () => begin('Оставь только Свердловскую область'), 'button primary'),
        button('Добавить отдельный срез', () => begin('Добавь Тюменскую область отдельным срезом')),
        button('А каналы Серова есть?', () => begin('А тут учтены каналы Серова?')),
      ),
    );
    showNewReply();
  }

  function showSerovSources() {
    paslerStage = 'collect';
    const content = assistantMessage();
    const catalog = insights.paslerStudy.serov;
    const channels = el('ul');
    for (const [name, url] of catalog) {
      const item = el('li');
      item.append(externalLink(name, url));
      channels.append(item);
    }
    content.append(el('p', '', 'Да, в свердловском каталоге есть источники из Серова. Например:'), channels);
    appendPaslerCollection(content);
    showNewReply();
  }

  function showPaslerCollection(intro) {
    paslerStage = 'collect';
    const content = assistantMessage();
    content.append(el('p', '', intro));
    appendPaslerCollection(content);
    showNewReply();
  }

  function appendPaslerCollection(content) {
    const { period } = insights.paslerStudy;
    content.append(
      el('p', '', 'Денис Паслер официально вступил в должность 16 сентября 2025 года. Проверим записи доступного архива за 14–17 сентября, выделим упоминания Паслера и отдельно отберём новости о присяге и вступлении в должность.'),
      externalLink('Дата вступления в должность · Екатеринбургская городская Дума ↗', insights.paslerStudy.officialSource),
      el('p', '', `В итоговый срез войдут прямые сообщения о событии за ${period}. Для них посчитаю реакции по группам. Имеете в виду именно это событие?`),
      replyActions(button('Да, собрать и посчитать ↗', () => begin('Да, изучаем вступление в должность', 'pasler-result'), 'button primary')),
    );
  }

  function runPaslerResearch() {
    const { sources: catalog, records } = paslerWorkflowArchive;
    const mentions = records.filter(row => row.at(-1)).length;
    return runProgress('Отбираю публикации и считаю реакции', [
      ['Сверяю источники с региональным каталогом', `В каталоге · ${catalog.length}`],
      ['Собираю записи доступного архива за 14–17 сентября', `Записи за период · ${records.length}`],
      ['Ищу упоминания Паслера', `Сообщения с упоминанием · ${mentions}`],
      ['Выделяю прямые сообщения о вступлении в должность', `В итоговой выборке · ${insights.paslerStudy.posts}`],
      ['Размечаю реакции и считаю доли', `Всего реакций · ${number.format(insights.paslerStudy.total)}`],
    ], showPaslerResults);
  }

  function showPaslerResults() {
    paslerStage = 'results';
    const study = insights.paslerStudy;
    const content = assistantMessage();
    const groups = Object.entries(demoData.reactionGroups).map(([key, { label }]) => [
      label, number.format(study.groups[key]), percent.format(study.groups[key] / study.total),
    ]);
    content.append(
      el('h4', '', 'Как отреагировали на вступление Паслера в должность'),
      el('p', 'result-scope', `Свердловская область · ${study.period}`),
      el('p', '', `Найдено ${study.posts} публикаций из ${study.sources} источников каталога. В Excel — фрагменты публикаций, ссылки и разметка реакций.`),
      el('p', '', `Всего ${number.format(study.total)} реакций. ${percent.format(study.groups.negative / study.total)} были отрицательными, ${percent.format(study.groups.positive / study.total)} — положительными. Самая частая реакция — 🤡 (${number.format(study.otherExample)}). Она отнесена к неоднозначным.`),
      evidenceTable(['Группа реакций', 'Количество', 'Доля от всех реакций'], groups),
      el('p', 'result-scope', 'В доступной выгрузке за период уже были собраны публикации с упоминанием Паслера. Повторный отбор по имени подтвердил этот состав. Доли отражают отклик на отобранные публикации.'),
      paslerFiles(),
      externalLink('Дата вступления в должность · Екатеринбургская городская Дума ↗', study.officialSource),
    );
    if (compareTyumen) content.append(el('p', '', `В тюменском каталоге ${study.tyumenCount} источников. Для отдельного сравнения нужна выгрузка публикаций о событии из этих источников.`));
    content.append(el('p', '', 'Что будем исследовать дальше?'));
    showNewReply();
  }

  function downloads(files) {
    const section = el('div', 'research-files');
    for (const { title, count, filename, sheets, save } of files) {
      const row = el('div', 'research-file');
      const caption = el('div');
      caption.append(el('strong', '', title), el('span', '', count));
      const download = button('Excel ↓', save || (() => saveWorkbook(sheets, filename)), 'button');
      download.setAttribute('aria-label', `Скачать Excel — ${title}`);
      row.append(caption, download);
      section.append(row);
    }
    return section;
  }

  function paslerFiles() {
    const { sources: catalog, records } = paslerWorkflowArchive;
    const mentions = records.filter(row => row.at(-1));
    const period = ['Дата', 'Источник', 'Фрагмент публикации', 'Ссылка', 'Просмотры', 'Пересылки', 'Комментарии', 'Реакции всего', 'Упоминает Паслера'];
    const archiveNotes = { name: 'Параметры выборки', rows: [
      ['Параметр', 'Значение'], ['Период', '14–17 сентября 2025 года'], ['Регион', 'Свердловская область'],
      ['Данные', 'Доступные записи выгрузки «Паслер.xlsx» из источников приложенного регионального каталога.'],
    ] };
    const file = (title, filename, rows) => ({
      title, filename, count: `${rows.length} записей`,
      sheets: [{ name: 'Публикации', rows: [period, ...rows.map(row => [...row.slice(0, -1), row.at(-1) ? 'Да' : 'Нет'])] }, archiveNotes],
    });
    return downloads([
      { title: 'Каталог источников Свердловской области', count: `${catalog.length} каналов и чатов`, filename: 'sverdlovsk-sources.xlsx',
        sheets: [{ name: 'Источники', rows: [['Тип', 'Источник', 'Открытая ссылка', 'Подписчики в выгрузке'], ...catalog] }] },
      file('Архив за 14–17 сентября', 'pasler-period.xlsx', records),
      file('Публикации с упоминанием Паслера', 'pasler-mentions.xlsx', mentions),
      { title: 'Итоговая выборка по событию и реакции', count: `${insights.paslerStudy.posts} публикаций`, save: downloadPaslerWorkbook },
    ]);
  }

  function downloadPaslerWorkbook() {
    const { rows, groups, period, total, catalogCount, sources } = insights.paslerStudy;
    const labels = Object.entries(demoData.reactionGroups);
    saveWorkbook([
      { name: 'Публикации', rows: [
        ['Дата', 'Источник', 'Фрагмент публикации', 'Ссылка', 'Реакции всего', ...labels.map(([, item]) => item.label)],
        ...rows.map(row => [row.date, row.source, row.excerpt, row.url, row.total, ...labels.map(([key]) => row.groups[key])]),
      ] },
      { name: 'Реакции', rows: [
        ['Группа', 'Реакции', 'Доля от всех реакций'],
        ...labels.map(([key, item]) => [item.label, groups[key], percent.format(groups[key] / total)]),
        ['Всего', total, '100%'],
      ] },
      { name: 'Параметры выборки', rows: [
        ['Параметр', 'Значение'], ['Регион', 'Свердловская область'], ['Период', period],
        ['Источники в каталоге', catalogCount], ['Источники с публикациями', sources],
        ['Документы', 'Паслер.xlsx и региональный каталог Telegram'],
      ] },
    ], 'pasler-telegram.xlsx');
  }

  function showAbortion() {
    const result = insights.politicalCases.find(item => item.id === 'abortion');
    const content = assistantMessage();
    content.append(
      el('h4', '', '85% реакций были отрицательными'),
      el('p', 'result-scope', result.region),
      el('p', '', result.detail),
      el('p', '', result.note),
      el('p', 'result-scope', `Источник — ${result.source}`),
    );
    showNewReply();
  }

  function showArchive() {
    const { title, total, period, source, rows } = insights.archive;
    const content = assistantMessage();
    content.append(
      el('h4', '', title),
      el('p', 'result-scope', period),
      el('p', '', `В региональном архиве ${number.format(total)} записей из каналов и чатов. Среди тем в отчёте чаще всего с региональным маркером встречались снег и гололёд — ${number.format(rows[0][1])} записей. Далее идут аварийное жильё и капремонт, а также состояние дорог.`),
    );
    const heading = ['Тема', 'Записи с маркером региона'];
    content.append(
      evidenceTable(heading, rows.map(([topic, count]) => [topic, number.format(count)])),
      el('p', 'result-scope', `Источник — ${source}`),
      replyActions(button('Скачать сводку Excel ↓', () => saveWorkbook([
        { name: 'Темы', rows: [heading, ...rows] },
        { name: 'Источник', rows: [['Параметр', 'Значение'], ['Период', period], ['Записей в архиве', total], ['Отчёт', source]] },
      ], 'svetilnik-murmansk.xlsx'))),
    );
    showNewReply();
  }

  function resultsTable(rows, settings, columns) {
    const wrapper = el('div', 'result');
    const viewport = el('div', 'table-scroll');
    viewport.tabIndex = 0;
    viewport.setAttribute('role', 'region');
    viewport.setAttribute('aria-label', 'Таблица публикаций по запросу');
    const table = el('table');
    const header = table.createTHead().insertRow();
    for (const [label] of columns) {
      const th = el('th', '', label);
      th.scope = 'col';
      header.append(th);
    }
    const body = table.createTBody();
    const render = selection => {
      body.replaceChildren();
      for (const entry of selection) {
        const row = body.insertRow();
        for (const [label, valueFor, className] of columns) {
          const cell = row.insertCell();
          if (className) cell.className = className;
          const value = valueFor(entry);
          if (label === 'Текст сообщения') cell.append(button(value, event => openEntry(entry, event.currentTarget), ''));
          else cell.textContent = value ?? '—';
        }
      }
      viewport.scrollTop = 0;
    };
    if (settings.grouped) {
      const regionsInRows = [...new Set(rows.map(entry => entry.source.region))];
      const tabs = el('div', 'region-tabs');
      tabs.setAttribute('role', 'group');
      tabs.setAttribute('aria-label', 'Показать сообщения региона');
      const options = ['', ...regionsInRows];
      for (const region of options) {
        const select = button(region || 'Все регионы', event => {
          for (const tab of tabs.children) tab.setAttribute('aria-pressed', String(tab === event.currentTarget));
          render(region ? rows.filter(entry => entry.source.region === region) : rows);
        });
        select.setAttribute('aria-pressed', String(!region));
        tabs.append(select);
      }
      wrapper.append(tabs);
    }
    render(rows);
    viewport.append(table);
    wrapper.append(viewport);
    return wrapper;
  }

  function analysisPanel(settings, rows) {
    const { findings, actions } = analyse(settings.scenario, rows);
    const analysis = el('div', 'analysis');
    analysis.append(el('h4', '', 'Что показывает эта выборка'));
    const observations = findings.map(({ title, count, description }) => `${title} · сообщения: ${count}. ${description}`);
    analysis.append(observations.length ? list(observations) : el('p', '', 'В отобранных сообщениях мало материала для тематических выводов.'));
    if (actions.length) analysis.append(el('h4', '', 'Что проверить дальше'), list(actions));
    return analysis;
  }

  function saveWorkbook(sheets, filename) {
    const url = URL.createObjectURL(makeWorkbook(sheets));
    const link = el('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function exportResults(settings, rows, terms, columns, sortLabel) {
    const dataSheet = (name, selection) => ({
      name,
      rows: [columns.map(([label]) => label), ...selection.map(row => columns.map(([, read]) => read(row)))],
    });
    const sheets = [dataSheet('Все сообщения', rows)];
    if (settings.grouped) {
      for (const region of new Set(rows.map(row => row.source.region))) {
        sheets.push(dataSheet(region, rows.filter(row => row.source.region === region)));
      }
    }
    if (settings.analysis) {
      const { findings, actions } = analyse(settings.scenario, rows);
      sheets.push({ name: 'Выводы', rows: [
        ['Тема', 'Сообщения', 'Текст'],
        ...findings.map(({ title, count, description }) => [title, count, description]),
        ...actions.map(action => ['Что проверить', null, action]),
      ] });
    }
    sheets.push({ name: 'Параметры выборки', rows: [
      ['Параметр', 'Значение'], ['Данные', 'Демонстрационная выборка прототипа'],
      ['Запрос', settings.query], ['Источники', scopeFor(settings)], ['Период', periodFor(settings)],
      ['Ключевые слова', terms.join(', ')], ['Дата среза', snapshotDate],
      ...(sortLabel ? [['Сортировка', sortLabel]] : []),
    ] });
    saveWorkbook(sheets, 'svetilnik-demo.xlsx');
  }

  function openDialog(title, trigger, content) {
    modalTrigger = trigger;
    dialogTitle.textContent = title;
    dialogBody.replaceChildren(content);
    dialog.showModal();
  }

  function options(control, values, selected) {
    for (const [value, label] of values) control.add(new Option(label, value));
    control.value = selected;
    return control;
  }

  function labelled(label, input) {
    const wrapper = el('label', '', label);
    wrapper.append(input);
    return wrapper;
  }

  function openFilters(settings, trigger, callback) {
    const form = el('form');
    const grid = el('div', 'filter-grid');
    const select = (name, label, values) => {
      const control = options(el('select'), values, settings[name]);
      control.name = name;
      grid.append(labelled(label, control));
    };
    select('region', 'Регион', [['', 'Все регионы'], ...regions.map(value => [value, value])]);
    select('category', 'Категория', [['', 'Все категории'], ...categories.map(value => [value, value])]);
    select('type', 'Тип источника', [['', 'Каналы и чаты'], ['Канал', 'Только каналы'], ['Чат', 'Только чаты']]);
    select('columns', 'Поля таблицы', [['standard', 'Дата, источник, регион, текст'], ['full', 'Все поля, включая пересылки и комментарии'], ['text', 'Текст сообщения']]);
    select('reactions', 'Реакции', [['total', 'Общее количество'], ['split', 'По группам'], ['none', 'Без реакций']]);
    const group = options(el('select'), [['false', 'Одна таблица'], ['true', 'Вкладки по регионам']], String(settings.grouped));
    group.name = 'grouped';
    grid.append(labelled('Структура таблицы', group));
    for (const [name, label] of [['from', 'Дата с'], ['to', 'Дата по']]) {
      const input = el('input');
      input.type = 'date';
      input.name = name;
      input.value = settings[name];
      grid.append(labelled(label, input));
    }
    const apply = el('button', 'button primary', 'Применить');
    apply.type = 'submit';
    form.append(el('p', 'result-scope', 'Настройте источники, период и состав таблицы.'), grid, apply);
    form.elements.to.addEventListener('input', () => form.elements.to.setCustomValidity(''));
    form.elements.from.addEventListener('input', () => form.elements.to.setCustomValidity(''));
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (running) return;
      const values = Object.fromEntries(new FormData(form));
      if (values.from && values.to && values.from > values.to) {
        form.elements.to.setCustomValidity('Дата окончания должна быть не раньше даты начала.');
        form.elements.to.reportValidity();
        return;
      }
      dialog.close();
      callback({ ...settings, ...values, grouped: values.grouped === 'true' });
    });
    openDialog('Фильтры и поля', trigger, form);
  }

  function openEntry(entry, trigger) {
    const content = el('div', 'entry-detail');
    content.append(
      el('p', 'result-scope', `${entry.date} · ${entry.source.region} · ${entry.source.type} · Демонстрационная выборка`),
      el('blockquote', '', entry.text),
      el('p', '', `Пересылки: ${entry.forwards}. Просмотры: ${entry.views ?? '—'}.`),
      el('p', '', `Реакции: ${Object.entries(entry.reactions).map(([emoji, count]) => `${emoji} ${count}`).join(' · ')}.`),
      el('h3', '', `Комментарии (${entry.comments.length})`),
      entry.comments.length ? list(entry.comments) : el('p', '', 'В выборке нет комментариев к публикации.'),
    );
    openDialog(entry.source.name, trigger, content);
  }

  function openCatalog(trigger) {
    const content = el('div');
    const controls = el('div', 'catalog-controls');
    const search = el('input');
    search.type = 'search';
    search.placeholder = 'Название или категория';
    const type = options(el('select'), [['', 'Все типы'], ['Канал', 'Каналы'], ['Чат', 'Чаты']], '');
    controls.append(labelled('Поиск по каталогу', search), labelled('Тип источника', type));
    const label = el('p', 'result-scope');
    label.setAttribute('role', 'status');
    const grid = el('div', 'catalog-grid');
    const filtered = () => {
      const query = normalize(search.value);
      return catalogSources.filter(source => (!type.value || source.type === type.value) &&
        normalize([source.name, source.category].join(' ')).includes(query));
    };
    function render() {
      const visible = filtered();
      const channels = visible.filter(source => source.type === 'Канал').length;
      const chats = visible.filter(source => source.type === 'Чат').length;
      label.textContent = visible.length ? `Источники Свердловской области · ${visible.length} из ${catalogSources.length}. Каналы: ${channels}; чаты: ${chats}.` : 'По этим условиям источники не найдены.';
      exportButton.disabled = !visible.length;
      grid.replaceChildren(...visible.map(source => {
        const card = el('article', 'catalog-item');
        const link = externalLink('Открыть в Telegram ↗', source.url);
        card.append(
          el('h3', '', source.name),
          el('p', '', `${source.type} · ${source.category}`),
          el('p', '', `Аудитория · ${number.format(source.audience)}`),
          link,
        );
        return card;
      }));
    }
    const exportButton = button('Скачать каталог Excel ↓', () => saveWorkbook([{
      name: 'Каталог источников',
      rows: [
        ['Канал или Чат', 'Название канала/чата', 'Ссылка на Telegram', 'Категория', 'Кол-во подписчиков'],
        ...filtered().map(source => [source.type, source.name, source.url, source.category, source.audience]),
      ],
    }], 'sverdlovsk-telegram-catalog.xlsx'), 'button');
    search.addEventListener('input', render);
    type.addEventListener('change', render);
    content.append(controls, label, exportButton, grid);
    render();
    openDialog('Каналы и чаты Свердловской области', trigger, content);
  }

  function reset() {
    runVersion++;
    liveController?.abort();
    liveController = null;
    running = false;
    send.disabled = false;
    current = pending = ranking = audience = null;
    paslerStage = '';
    compareTyumen = false;
    liveHistory = [];
    guided.reset();
    messages.replaceChildren();
    messages.hidden = true;
    welcome.hidden = false;
    prompt.value = '';
    prompt.setCustomValidity('');
  }

  document.querySelector('#reset').addEventListener('click', () => {
    reset();
    prompt.focus({ preventScroll: true });
  });
  document.querySelectorAll('[data-scenario]').forEach(trigger => {
    trigger.addEventListener('click', event => {
      event.preventDefault();
      const scenario = trigger.dataset.scenario;
      reset();
      if (!workspace.contains(trigger)) workspace.scrollIntoView({ block: 'start' });
      begin(scenario === 'vandal' ? workflows.vandalPrompt : insights.quickPrompts[scenario] || scenarios[scenario].prompt, scenario);
    });
  });
  const suggestions = document.querySelector('#search-suggestions');
  for (const [scenario, label, query] of [
    ['pasler', insights.quickPrompts.pasler, insights.quickPrompts.pasler],
    ['negative', insights.quickPrompts.negative, insights.quickPrompts.negative],
    ['ostrovok', insights.quickPrompts.ostrovok, insights.quickPrompts.ostrovok],
    ['parents', insights.quickPrompts.parents, insights.quickPrompts.parents],
  ]) {
    const hint = button(label, () => {
      reset();
      if (modelAvailable) askModel(query);
      else begin(query, scenario);
    });
    const arrow = el('span', '', '↗');
    arrow.setAttribute('aria-hidden', 'true');
    hint.append(arrow);
    suggestions.append(hint);
  }
  composer.addEventListener('submit', event => {
    event.preventDefault();
    if (running) return;
    const text = prompt.value.trim();
    if (!text) {
      prompt.setCustomValidity('Введите тему или вопрос.');
      prompt.reportValidity();
      return;
    }
    prompt.value = '';
    if (modelAvailable) askModel(text);
    else begin(text);
  });
  prompt.addEventListener('input', () => prompt.setCustomValidity(''));
  prompt.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    if (!running) composer.requestSubmit();
  });
  document.querySelectorAll('[data-catalog]').forEach(trigger => trigger.addEventListener('click', () => openCatalog(trigger)));
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (modalTrigger?.isConnected) modalTrigger.focus({ preventScroll: true });
    else prompt.focus({ preventScroll: true });
  });
  const menu = document.querySelector('.mobile-menu');
  const nav = document.querySelector('#nav');
  function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
  }
  menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  nav.addEventListener('click', event => {
    if (event.target.closest('a')) setMenu(false);
  });
  checkModel();

  const reactionKey = document.querySelector('#reaction-key');
  for (const key of ['positive', 'negative']) {
    const { label, emoji } = demoData.reactionGroups[key];
    const group = el('div');
    group.append(el('strong', '', label), el('span', '', emoji.join(' ')));
    reactionKey.append(group);
  }

  const spotlight = document.querySelector('#spotlight');
  const lightSwitch = document.querySelector('#spotlight-toggle');
  const facts = [...spotlight.querySelectorAll('.spotlight-fact')];
  const caseNav = document.querySelector('#politics-navigation');
  const casePages = document.querySelector('#politics-pages');
  const caseStatus = document.querySelector('#politics-status');
  const caseLabel = document.querySelector('#politics-region');
  const caseTitle = document.querySelector('#politics-question');
  const caseScope = document.querySelector('#politics-scope');
  const spotlightNote = document.querySelector('#spotlight-note');
  const caseDetails = document.querySelector('#politics-details');
  const caseArchive = document.querySelector('#politics-archive');
  const { politicalCases } = insights;
  let caseIndex = 0;
  let swipeStart;

  spotlight.classList.add('ready');
  lightSwitch.hidden = caseDetails.hidden = caseNav.hidden = false;

  function pointLight(x, y, intensity = 1) {
    const bounds = spotlight.getBoundingClientRect();
    const dx = x - bounds.width * .85;
    const dy = y - bounds.height * .24;
    spotlight.style.setProperty('--spot-x', `${x}px`);
    spotlight.style.setProperty('--spot-y', `${y}px`);
    spotlight.style.setProperty('--beam-angle', `${Math.atan2(dy, dx)}rad`);
    spotlight.style.setProperty('--beam-length', `${Math.max(150, Math.hypot(dx, dy) + 185)}px`);
    spotlight.style.setProperty('--beam-intensity', intensity);
    for (const fact of facts) {
      const horizontalDistance = Math.max(fact.offsetLeft - x, x - fact.offsetLeft - fact.offsetWidth, 0);
      const verticalDistance = Math.max(fact.offsetTop - y, y - fact.offsetTop - fact.offsetHeight, 0);
      const distance = Math.hypot(horizontalDistance, verticalDistance);
      fact.style.setProperty('--reveal', String(Math.max(.08, 1 - distance / 92)));
    }
  }

  function restLight() {
    pointLight(spotlight.clientWidth * .43, spotlight.clientHeight * .41, .68);
    for (const fact of facts) fact.style.removeProperty('--reveal');
  }

  function setLight(lit) {
    spotlight.dataset.lit = String(lit);
    lightSwitch.setAttribute('aria-pressed', String(lit));
    lightSwitch.lastElementChild.textContent = lit ? 'Выключить фонарь' : 'Включить фонарь';
    if (lit) pointLight(spotlight.clientWidth * .42, spotlight.clientHeight * .53);
    else restLight();
  }

  function showPoliticalCase(index, announce = true) {
    caseIndex = (index + politicalCases.length) % politicalCases.length;
    const selected = politicalCases[caseIndex];
    caseLabel.textContent = `Политика · ${selected.region}`;
    caseTitle.textContent = selected.question;
    caseScope.textContent = selected.scope;
    facts[0].querySelector('strong').textContent = selected.answer;
    facts[0].querySelector('span').textContent = selected.result;
    spotlightNote.textContent = selected.legalNote || '';
    spotlightNote.hidden = !selected.legalNote;
    facts[1].querySelector('span').textContent = selected.method;
    caseArchive.hidden = !selected.archive;
    [...casePages.children].forEach((page, position) => page.setAttribute('aria-pressed', String(position === caseIndex)));
    setLight(false);
    if (announce) caseStatus.textContent = `Кейс ${caseIndex + 1} из ${politicalCases.length}. ${selected.question}`;
  }

  politicalCases.forEach(({ tab }, index) => {
    const page = button(tab, () => showPoliticalCase(index), 'case-page');
    page.setAttribute('aria-controls', 'politics-slide');
    casePages.append(page);
  });
  document.querySelector('#politics-prev').addEventListener('click', () => showPoliticalCase(caseIndex - 1));
  document.querySelector('#politics-next').addEventListener('click', () => showPoliticalCase(caseIndex + 1));
  caseNav.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    showPoliticalCase(caseIndex + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  caseDetails.addEventListener('click', () => {
    const item = politicalCases[caseIndex];
    const content = el('div', 'case-evidence');
    content.append(el('p', '', item.detail));
    if (item.catalog) {
      const channels = catalogSources.filter(source => source.type === 'Канал');
      const chats = catalogSources.filter(source => source.type === 'Чат');
      content.append(
        el('h3', '', 'Источники выборки'),
        el('p', '', `Всего в Свердловской области найдено ${catalogSources.length} источников: ${channels.length} канала и ${chats.length} чатов. Ниже — полный перечень с категорией, аудиторией и ссылкой.`),
        evidenceTable(['Тип', 'Название', 'Ссылка', 'Категория', 'Подписчики'], catalogSources.map(source => [
          source.type, source.name, externalLink('Telegram ↗', source.url), source.category, number.format(source.audience),
        ])),
      );
    }
    if (item.mentions) {
      content.append(el('h3', '', 'Политики в публикациях'), evidenceTable(item.mentions.headers, item.mentions.rows));
    }
    if (item.table) content.append(evidenceTable(item.table.headers, item.table.rows));
    content.append(el('p', '', item.note), el('p', 'result-scope', `Источник — ${item.source}`));
    openDialog(item.question, caseDetails, content);
  });
  spotlight.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    const bounds = spotlight.getBoundingClientRect();
    pointLight(event.clientX - bounds.left, event.clientY - bounds.top);
  });
  spotlight.addEventListener('pointerleave', () => {
    if (spotlight.dataset.lit !== 'true') restLight();
  });
  spotlight.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' && !event.target.closest('button')) swipeStart = [event.clientX, event.clientY];
  });
  spotlight.addEventListener('pointerup', event => {
    if (!swipeStart) return;
    const [x, y] = swipeStart;
    swipeStart = null;
    const delta = event.clientX - x;
    if (Math.abs(delta) >= 55 && Math.abs(delta) > Math.abs(event.clientY - y) * 1.4) showPoliticalCase(caseIndex + (delta < 0 ? 1 : -1));
  });
  spotlight.addEventListener('pointercancel', () => { swipeStart = null; });
  lightSwitch.addEventListener('click', () => setLight(spotlight.dataset.lit !== 'true'));
  showPoliticalCase(0, false);
})();
