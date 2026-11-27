(() => {
  const { scenarios, regions, categories, defaults, parseRequest, refinement, getResults, analyse, columnsFor, normalize } = researchDemo;
  const { sources, snapshotDate } = demoData;
  const workspace = document.querySelector('#assistant');
  const chat = document.querySelector('#chat-scroll');
  const messages = document.querySelector('#messages');
  const welcome = document.querySelector('#welcome');
  const composer = document.querySelector('#composer');
  const prompt = document.querySelector('#prompt');
  const send = composer.querySelector('.send');
  const dialog = document.querySelector('#dialog');
  const dialogTitle = document.querySelector('#dialog-title');
  const dialogBody = document.querySelector('#dialog-body');
  const number = new Intl.NumberFormat('ru-RU');
  const percent = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 1 });
  let current = null;
  let pending = null;
  let ranking = null;
  let audience = null;
  let runVersion = 0;
  let running = false;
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

  function begin(text, scenario) {
    if (running) return;
    userMessage(text);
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
    if (settings.analysis) showPlan(settings);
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

  async function runStudy(settings) {
    pending = null;
    const version = ++runVersion;
    running = true;
    send.disabled = true;
    const stages = list(scenarios[settings.scenario].plan, true);
    stages.className = 'run-plan';
    const content = assistantMessage();
    content.append(el('h4', '', 'Собираю выборку и анализирую обсуждения'), stages);
    showNewReply();
    for (const stage of stages.children) {
      stage.dataset.stage = 'active';
      await new Promise(resolve => setTimeout(resolve, 365));
      if (version !== runVersion) return;
      stage.dataset.stage = 'done';
    }
    content.firstElementChild.textContent = 'Выборка и анализ готовы';
    running = false;
    send.disabled = false;
    showResults(settings);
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
    const matchSummary = settings.browse ? 'Публикации из выбранного источника.'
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
      result.append(stats, resultsTable(rows, settings, columns));
      if (settings.analysis) result.append(analysisPanel(settings, rows));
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

  function showArchive() {
    const { title, total, period, source, rows } = insights.archive;
    const content = assistantMessage();
    content.append(
      el('h4', '', title),
      el('p', 'result-scope', period),
      el('p', '', `В региональном архиве ${number.format(total)} записей из каналов и чатов. Среди тем в отчёте чаще всего с региональным маркером встречались снег и гололёд — ${number.format(rows[0][1])} записей. Далее идут аварийное жильё и капремонт, а также состояние дорог.`),
    );
    const viewport = el('div', 'table-scroll');
    const table = el('table');
    const heading = ['Тема', 'Записи с маркером региона'];
    const header = table.createTHead().insertRow();
    for (const label of heading) {
      const cell = el('th', '', label);
      cell.scope = 'col';
      header.append(cell);
    }
    const body = table.createTBody();
    for (const [topic, count] of rows) {
      const row = body.insertRow();
      row.insertCell().textContent = topic;
      row.insertCell().textContent = number.format(count);
    }
    viewport.append(table);
    content.append(
      viewport,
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
    search.placeholder = 'Название, регион, описание';
    const type = options(el('select'), [['', 'Все типы'], ['Канал', 'Каналы'], ['Чат', 'Чаты']], '');
    controls.append(labelled('Поиск по каталогу', search), labelled('Тип источника', type));
    const label = el('p', 'result-scope');
    label.setAttribute('role', 'status');
    const grid = el('div', 'catalog-grid');
    const filtered = () => {
      const query = normalize(search.value);
      return sources.filter(source => (!type.value || source.type === type.value) &&
        normalize([source.name, source.region, source.description, source.category].join(' ')).includes(query));
    };
    function render() {
      const visible = filtered();
      label.textContent = visible.length ? `Источники в демонстрационной выборке · ${visible.length} из ${sources.length}` : 'По этим условиям источники не найдены.';
      exportButton.disabled = !visible.length;
      grid.replaceChildren(...visible.map(source => {
        const card = el('article', 'catalog-item');
        card.append(
          el('h3', '', source.name),
          el('p', '', `${source.type} · ${source.category} · ${source.region}`),
          el('p', '', `Аудитория · ${number.format(source.audience)}`),
          el('p', '', source.description),
          button('Показать публикации ↗', () => {
            dialog.close();
            if (running) reset();
            workspace.scrollIntoView({ block: 'start' });
            applyAction(`Покажи публикации: ${source.name}`, {
              ...defaults, sourceId: source.id, title: source.name, terms: [], related: [],
              browse: true, query: source.name,
            });
          }),
        );
        return card;
      }));
    }
    const exportButton = button('Скачать каталог Excel ↓', () => saveWorkbook([{
      name: 'Каталог источников',
      rows: [
        ['Название', 'Регион', 'Категория', 'Тип', 'Аудитория', 'Описание', 'Данные'],
        ...filtered().map(source => [source.name, source.region, source.category, source.type, source.audience, source.description, 'Демонстрационная выборка']),
      ],
    }], 'svetilnik-demo-catalog.xlsx'), 'button');
    search.addEventListener('input', render);
    type.addEventListener('change', render);
    content.append(controls, label, exportButton, grid);
    render();
    openDialog('Каталог источников', trigger, content);
  }

  function reset() {
    runVersion++;
    running = false;
    send.disabled = false;
    current = pending = ranking = audience = null;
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
      begin(insights.quickPrompts[scenario] || scenarios[scenario].prompt, scenario);
    });
  });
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
    begin(text);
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

  const reactionKey = document.querySelector('#reaction-key');
  for (const { label, emoji } of Object.values(demoData.reactionGroups)) {
    const group = el('div');
    group.append(el('strong', '', label), el('span', '', emoji.join(' ')));
    reactionKey.append(group);
  }

  const spotlight = document.querySelector('#spotlight');
  const lightSwitch = document.querySelector('#spotlight-toggle');
  const facts = [...spotlight.querySelectorAll('.spotlight-fact')];
  spotlight.classList.add('ready');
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
      const distance = Math.hypot(x - (fact.offsetLeft + fact.offsetWidth / 2), y - (fact.offsetTop + fact.offsetHeight / 2));
      fact.style.setProperty('--reveal', String(Math.max(.08, Math.min(1, 1.6 - distance / 110))));
    }
  }
  spotlight.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    const bounds = spotlight.getBoundingClientRect();
    pointLight(event.clientX - bounds.left, event.clientY - bounds.top);
  });
  spotlight.addEventListener('pointerleave', () => {
    pointLight(spotlight.clientWidth * .43, spotlight.clientHeight * .54, .68);
    for (const fact of facts) fact.style.removeProperty('--reveal');
  });
  lightSwitch.addEventListener('click', () => {
    const lit = spotlight.dataset.lit !== 'true';
    spotlight.dataset.lit = String(lit);
    lightSwitch.setAttribute('aria-pressed', String(lit));
    lightSwitch.lastElementChild.textContent = lit ? 'Приглушить свет' : 'Подсветить данные';
    if (lit) pointLight(spotlight.clientWidth * .49, spotlight.clientHeight * .60);
    else for (const fact of facts) fact.style.removeProperty('--reveal');
  });
})();
