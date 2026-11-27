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
  let current = null;
  let pending = null;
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
    const mark = el('span', 'message-mark', '✦');
    mark.setAttribute('aria-hidden', 'true');
    const content = el('div', 'message-content');
    message.append(mark, content);
    messages.append(message);
    return content;
  }

  function begin(text, scenario) {
    if (running) return;
    userMessage(text);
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
    pending = null;
    if (!settings) {
      const content = assistantMessage();
      content.append(
        el('p', '', 'Какую тему или задачу хотите изучить? Можно указать слово, фразу в кавычках или вопрос, на который хотите ответить.'),
        replyActions(
          button('Упоминания вандализма ↗', () => begin(scenarios.vandal.prompt, 'vandal')),
          button('Детские центры ↗', () => begin(scenarios.family.prompt, 'family')),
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
    const parts = [settings.region || 'Все регионы демо', settings.category || 'Все категории', settings.type || 'Каналы и чаты'];
    if (settings.from || settings.to) parts.push(periodFor(settings));
    if (settings.sourceId) parts.push(sources.find(source => source.id === settings.sourceId).name);
    return parts.join(' · ');
  }

  function periodFor(settings) {
    if (settings.from && settings.to) return `${settings.from} — ${settings.to}`;
    if (settings.from) return `с ${settings.from}`;
    if (settings.to) return `до ${settings.to}`;
    return 'Весь период демо';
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
    content.append(el('h4', '', 'Выполняю демоисследование'), stages);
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
    const { rows, terms } = getResults(settings);
    const columns = columnsFor(settings);
    const sourceCount = new Set(rows.map(row => row.source.id)).size;
    const totalReactions = rows.reduce((sum, row) => sum + row.counts.total, 0);
    const content = assistantMessage();
    content.append(el('h4', '', settings.title));
    const matchSummary = settings.browse ? 'Публикации из выбранного демоисточника.'
      : settings.analysis ? 'Результат по вымышленной выборке.'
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
      result.append(el('p', '', 'В вымышленном наборе нет сообщений по этим условиям. Измените тему, период или фильтры источников.'));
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

  function resultsTable(rows, settings, columns) {
    const wrapper = el('div', 'result');
    const viewport = el('div', 'table-scroll');
    viewport.tabIndex = 0;
    viewport.setAttribute('role', 'region');
    viewport.setAttribute('aria-label', 'Таблица вымышленных публикаций');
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

  function exportResults(settings, rows, terms, columns) {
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
      ['Параметр', 'Значение'], ['Данные', 'Вымышленные. Демонстрация сервиса.'],
      ['Запрос', settings.query], ['Источники', scopeFor(settings)], ['Период', periodFor(settings)],
      ['Ключевые слова', terms.join(', ')], ['Дата среза', snapshotDate],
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
      el('p', 'result-scope', `Вымышленная публикация · ${entry.date} · ${entry.source.region} · ${entry.source.type}`),
      el('blockquote', '', entry.text),
      el('p', '', `Пересылки: ${entry.forwards}. Просмотры: ${entry.views ?? '—'}.`),
      el('p', '', `Реакции: ${Object.entries(entry.reactions).map(([emoji, count]) => `${emoji} ${count}`).join(' · ')}.`),
      el('h3', '', `Комментарии (${entry.comments.length})`),
      entry.comments.length ? list(entry.comments) : el('p', '', 'Записей комментариев в демо нет.'),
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
      label.textContent = visible.length ? `Вымышленные источники · ${visible.length} из ${sources.length}` : 'По этим условиям источники не найдены.';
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
      name: 'Демокаталог',
      rows: [
        ['Название', 'Регион', 'Категория', 'Тип', 'Аудитория', 'Описание', 'Данные'],
        ...filtered().map(source => [source.name, source.region, source.category, source.type, source.audience, source.description, 'Вымышленные']),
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
    current = null;
    pending = null;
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
      begin(scenarios[scenario].prompt, scenario);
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
})();
