/**
 * Расширение для анализа поисковых запросов Яндекс.Директ
 * Основной скрипт (content script)
 * 
 * 📚 Документация:
 * - Структура DOM: docs/DOM_STRUCTURE.md
 * - Исходный HTML: docs/cod_1.md
 * 
 * 🔍 Ключевые селекторы:
 * - Таблица: table.b-stat-table
 * - Строки: tr.b-stat-table__row
 * - Ячейки: td.b-stat-table__row-col
 * - Чекбоксы: input.checkbox__control[type="checkbox"]
 * 
 * Индексы колонок:
 * [0] = Текст запроса
 * [1] = Показы
 * [2] = Клики
 * [3] = CTR
 * [4] = Расход
 */

console.log('🔍 Расширение "Анализ запросов" загружено');

// Глобальное состояние
const state = {
  wordFrequency: new Map(), // слово → {count, queries: [], totalClicks}
  selectedWord: null,
  highlightedRows: [],
  allRows: [],
  isPanelOpen: false,
  wordFilter: '' // фильтр для таблицы слов
};

// Проверка, что мы на нужной странице
function isStatisticsPage() {
  const url = window.location.href;
  
  // Все возможные варианты URL страницы поисковых запросов
  const isQueriesPage = url.includes('/statistics/queries') || 
                        url.includes('tab=queries') || 
                        url.includes('showCampStat') ||
                        url.includes('stat_type=search_queries') ||
                        url.includes('cmd=showStat');
  
  // Дополнительная проверка: есть ли таблица на странице
  const hasTable = document.querySelector('table.b-stat-table') !== null;
  
  console.log('🔍 Проверка страницы:', {
    url: url,
    isQueriesPage: isQueriesPage,
    hasTable: hasTable
  });
  
  return isQueriesPage || hasTable;
}

// Инициализация при загрузке
async function init() {
  if (!isStatisticsPage()) {
    console.log('⚠️ Не страница статистики запросов');
    return;
  }
  
  console.log('✅ Страница статистики запросов обнаружена');
  
  // Ждём загрузки таблицы
  await waitForTable();
  
  // Загружаем стоп-слова
  const stopWords = await getStopWords();
  console.log(`📋 Загружено стоп-слов: ${stopWords.length}`);
  
  // Инициализируем интерфейс
  injectPanel();
  
  // Парсим таблицу и строим словарь
  const rows = parseTableData();
  state.allRows = rows;
  state.wordFrequency = buildFrequencyMap(rows, stopWords);
  
  console.log(`✅ Обработано запросов: ${rows.length}`);
  console.log(`✅ Уникальных слов: ${state.wordFrequency.size}`);
  
  // Рендерим и привязываем события
  renderWordTable();
  attachEventListeners();
}

// Ожидание появления таблицы в DOM
function waitForTable() {
  return new Promise((resolve) => {
    const checkTable = setInterval(() => {
      const table = document.querySelector('table.b-stat-table');
      if (table) {
        clearInterval(checkTable);
        console.log('✅ Таблица найдена');
        resolve();
      }
    }, 500);
  });
}

// Инициализация изменения размера панели
function initPanelResize() {
  const panel = document.getElementById('word-analysis-panel');
  const resizeHandle = document.getElementById('panel-resize-handle');
  
  if (!panel || !resizeHandle) return;
  
  let isResizing = false;
  let startX = 0;
  let startWidth = 0;
  
  const MIN_WIDTH = 400;
  const MAX_WIDTH = window.innerWidth * 0.9;
  
  resizeHandle.addEventListener('mousedown', (e) => {
    isResizing = true;
    startX = e.clientX;
    startWidth = panel.offsetWidth;
    
    // Добавить класс для визуального фидбека
    document.body.classList.add('panel-resizing');
    resizeHandle.classList.add('active');
    
    e.preventDefault();
  });
  
  document.addEventListener('mousemove', (e) => {
    if (!isResizing) return;
    
    // Вычисляем новую ширину (движение влево увеличивает ширину)
    const deltaX = startX - e.clientX;
    let newWidth = startWidth + deltaX;
    
    // Ограничиваем ширину
    newWidth = Math.max(MIN_WIDTH, Math.min(newWidth, MAX_WIDTH));
    
    // Применяем новую ширину
    panel.style.width = newWidth + 'px';
  });
  
  document.addEventListener('mouseup', () => {
    if (isResizing) {
      isResizing = false;
      document.body.classList.remove('panel-resizing');
      resizeHandle.classList.remove('active');
      
      // Сохранить ширину в localStorage
      localStorage.setItem('panel-width', panel.offsetWidth);
    }
  });
  
  // Обработка изменения размера окна
  window.addEventListener('resize', () => {
    const maxWidth = window.innerWidth * 0.9;
    if (panel.offsetWidth > maxWidth) {
      panel.style.width = maxWidth + 'px';
      localStorage.setItem('panel-width', maxWidth);
    }
  });
}

// Инъекция боковой панели
function injectPanel() {
  console.log('📦 Инъекция панели...');
  
  const panel = document.createElement('div');
  panel.id = 'word-analysis-panel';
  
  // Загрузить сохраненную ширину
  const savedWidth = localStorage.getItem('panel-width');
  if (savedWidth) {
    panel.style.width = savedWidth + 'px';
  }
  
  panel.innerHTML = `
    <div id="panel-resize-handle" class="panel-resize-handle" title="Перетащите для изменения ширины"></div>
    
    <div class="panel-header">
      <h3>📊 Частотный анализ</h3>
      <button id="close-panel">✕</button>
    </div>
    
    <!-- Табы навигации -->
    <div class="panel-tabs">
      <button class="panel-tab active" data-tab="frequency">Частотность</button>
      <button class="panel-tab" data-tab="stoplist">Стоп-лист</button>
    </div>
    
    <div class="panel-content">
      <!-- Секция 1: Таблица словаря -->
      <div id="word-frequency-section" class="tab-content active">
        <div class="section-info">
          <p>Нажмите на слово, чтобы увидеть все запросы с ним</p>
        </div>
        
        <div class="word-filter">
          <div class="filter-input-wrapper">
            <input type="text" id="word-filter-input" placeholder="Поиск по словам (например: телеграм)..." />
            <button id="clear-filter" class="btn-clear-filter" title="Очистить фильтр" style="display: none;">✕</button>
          </div>
          <span id="filter-results-count" class="filter-count" style="display: none;"></span>
        </div>
        
        <table id="word-frequency-table">
          <thead>
            <tr>
              <th>Слово</th>
              <th>Встреч</th>
              <th>%</th>
              <th></th>
            </tr>
          </thead>
          <tbody></tbody>
        </table>
      </div>
      
      <!-- Секция 2: Таблица запросов со словом -->
      <div id="queries-with-word-section" style="display: none;">
        <div id="queries-table-container"></div>
      </div>
      
      <!-- Секция 3: Управление стоп-листом -->
      <div id="stoplist-section" class="tab-content" style="display: none;">
        <div class="section-info">
          <p>Стоп-слова игнорируются при частотном анализе</p>
        </div>
        
        <div class="stoplist-add">
          <input type="text" id="stoplist-input" placeholder="Введите слово для добавления..." />
          <button id="add-stoplist-word" class="btn-primary">Добавить</button>
        </div>
        
        <div class="stoplist-stats">
          <div>
            <span class="stat-label">Всего стоп-слов:</span>
            <span id="stoplist-count" class="stat-value">0</span>
          </div>
          <div class="stoplist-actions">
            <button id="copy-stoplist" class="btn-copy" title="Скопировать весь список">
              📋 Копировать
            </button>
            <button id="clear-stoplist" class="btn-clear-stoplist" title="Очистить весь список">
              🗑️ Очистить
            </button>
          </div>
        </div>
        
        <div id="stoplist-container">
          <div id="stoplist-empty" class="empty-state">
            Стоп-лист пуст. Добавьте слова для фильтрации.
          </div>
          <div id="stoplist-list"></div>
        </div>
      </div>
    </div>
  `;
  
  document.body.appendChild(panel);
  
  // Кнопка открытия панели
  const toggleButton = document.createElement('button');
  toggleButton.id = 'toggle-analysis-panel';
  toggleButton.textContent = '📊 Анализ';
  toggleButton.title = 'Открыть частотный анализ слов';
  document.body.appendChild(toggleButton);
  
  // Инициализировать изменение размера
  initPanelResize();
  
  console.log('✅ Панель добавлена в DOM');
}

// Показать запросы со словом (Этап 3)
function showQueriesForWord(word) {
  const wordData = state.wordFrequency.get(word);
  if (!wordData) return;
  
  state.selectedWord = word;
  
  // Скрыть таблицу словаря и стоп-лист
  const wordTable = document.getElementById('word-frequency-section');
  const stoplistSection = document.getElementById('stoplist-section');
  const queriesSection = document.getElementById('queries-with-word-section');
  
  if (wordTable) wordTable.style.display = 'none';
  if (stoplistSection) stoplistSection.style.display = 'none';
  if (queriesSection) {
    queriesSection.style.display = 'block';
    renderQueriesTable(word, wordData);
  }
  
  // Подсветить строки в основной таблице
  highlightRowsInMainTable(wordData.queries);
}

// Вернуться к словарю
function backToWordTable() {
  const wordTable = document.getElementById('word-frequency-section');
  const queriesSection = document.getElementById('queries-with-word-section');
  
  if (wordTable) wordTable.style.display = 'block';
  if (queriesSection) queriesSection.style.display = 'none';
  
  // Активировать таб частотности
  document.querySelectorAll('.panel-tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.tab === 'frequency');
  });
  
  // Убрать подсветку
  clearHighlights();
  state.selectedWord = null;
}

// Рендер таблицы запросов для слова
function renderQueriesTable(word, wordData) {
  const container = document.getElementById('queries-table-container');
  if (!container) return;
  
  container.innerHTML = `
    <div class="queries-header">
      <button id="back-to-words" class="btn-back">← Назад</button>
      <h4>Запросы со словом: <span class="highlight-word">"${word}"</span></h4>
    </div>
    
    <div class="word-stats">
      <div class="stat-item">
        <span class="stat-label">Всего встреч:</span>
        <span class="stat-value">${wordData.count}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">Суммарные клики:</span>
        <span class="stat-value">${wordData.totalClicks}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">Суммарный расход:</span>
        <span class="stat-value">${(wordData.totalCost || 0).toFixed(2)} ₽</span>
      </div>
    </div>
    
    <div class="queries-actions">
      <button id="add-word-to-stoplist" class="btn-secondary">
        Добавить слово в стоп-лист
      </button>
    </div>
    
    <table id="queries-table">
      <thead>
        <tr>
          <th>Запрос</th>
          <th width="80">Клики</th>
          <th width="80">CTR</th>
          <th width="90">Расход, ₽</th>
        </tr>
      </thead>
      <tbody>
        ${wordData.queries.map((q, index) => `
          <tr data-query-index="${index}">
            <td class="query-text">${q.query}</td>
            <td>${q.clicks}</td>
            <td>${q.ctr.toFixed(2)}%</td>
            <td>${(q.cost || 0).toFixed(2)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
  
  // Привязываем обработчики
  document.getElementById('back-to-words')?.addEventListener('click', backToWordTable);
  document.getElementById('add-word-to-stoplist')?.addEventListener('click', () => addWordToStopList(word));
}

// Добавить слово в стоп-лист
async function addWordToStopList(word) {
  await addStopWord(word);
  showNotification(`✅ Слово "${word}" добавлено в стоп-лист`);
  
  // Удалить из текущего словаря и перерисовать
  state.wordFrequency.delete(word);
  backToWordTable();
  renderWordTable();
}

// Показать уведомление
function showNotification(message) {
  const notification = document.createElement('div');
  notification.className = 'notification';
  notification.textContent = message;
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.classList.add('show');
  }, 10);
  
  setTimeout(() => {
    notification.classList.remove('show');
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

// Подсветка строк в основной таблице (Этап 5)
function highlightRowsInMainTable(queries) {
  clearHighlights();
  
  queries.forEach(q => {
    if (q.rowElement) {
      q.rowElement.classList.add('highlighted-by-word');
      state.highlightedRows.push(q.rowElement);
    }
  });
}

// Очистить подсветку
function clearHighlights() {
  state.highlightedRows.forEach(row => {
    row.classList.remove('highlighted-by-word');
  });
  state.highlightedRows = [];
}

// Фильтрация слов по подстроке
function filterWords(words, filterText) {
  if (!filterText) return words;
  
  const filter = filterText.toLowerCase().trim();
  
  return words.filter(([word]) => {
    const wordLower = word.toLowerCase();
    // Поиск по подстроке (для однокоренных слов)
    return wordLower.includes(filter);
  });
}

// Рендер таблицы частотности слов
function renderWordTable() {
  console.log('🎨 Рендер таблицы слов...');
  
  const tbody = document.querySelector('#word-frequency-table tbody');
  if (!tbody) return;
  
  tbody.innerHTML = '';
  
  // Сортировка по частоте
  let sorted = sortFrequencyMap(state.wordFrequency, 'count');
  
  // Применить фильтр
  const originalCount = sorted.length;
  if (state.wordFilter) {
    sorted = filterWords(sorted, state.wordFilter);
  }
  
  const totalRows = state.allRows.length;
  
  // Обновить счётчик результатов
  updateFilterCount(sorted.length, originalCount);
  
  sorted.forEach(([word, data]) => {
    const percentage = calculatePercentage(data.count, totalRows);
    
    const tr = document.createElement('tr');
    
    // Подсветка найденной подстроки
    let displayWord = word;
    if (state.wordFilter) {
      const filter = state.wordFilter.toLowerCase();
      const index = word.toLowerCase().indexOf(filter);
      if (index !== -1) {
        const before = word.substring(0, index);
        const match = word.substring(index, index + filter.length);
        const after = word.substring(index + filter.length);
        displayWord = `${before}<mark class="highlight-match">${match}</mark>${after}`;
      }
    }
    
    tr.innerHTML = `
      <td class="word-cell" data-word="${word}">${displayWord}</td>
      <td>${data.count}</td>
      <td>${percentage}%</td>
      <td>
        <button class="btn-view-queries" data-word="${word}">🔍</button>
      </td>
    `;
    
    tbody.appendChild(tr);
  });
  
  // Привязать обработчики кликов
  document.querySelectorAll('.word-cell').forEach(cell => {
    cell.addEventListener('click', (e) => {
      const word = e.currentTarget.dataset.word;
      showQueriesForWord(word);
    });
  });
  
  document.querySelectorAll('.btn-view-queries').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const word = e.target.dataset.word;
      showQueriesForWord(word);
    });
  });
  
  console.log('✅ Таблица отрендерена');
}

// Обновить счётчик результатов фильтра
function updateFilterCount(filteredCount, totalCount) {
  const countSpan = document.getElementById('filter-results-count');
  const clearBtn = document.getElementById('clear-filter');
  
  if (!countSpan) return;
  
  if (state.wordFilter && filteredCount < totalCount) {
    countSpan.textContent = `Найдено: ${filteredCount} из ${totalCount}`;
    countSpan.style.display = 'inline';
    if (clearBtn) clearBtn.style.display = 'inline-block';
  } else {
    countSpan.textContent = '';
    countSpan.style.display = 'none';
    if (clearBtn) clearBtn.style.display = 'none';
  }
}

// Применить фильтр
function applyWordFilter(filterText) {
  state.wordFilter = filterText;
  renderWordTable();
}

// Очистить фильтр
function clearWordFilter() {
  const input = document.getElementById('word-filter-input');
  if (input) input.value = '';
  state.wordFilter = '';
  renderWordTable();
}

// Переключение табов
function switchTab(tabName) {
  // Переключение активности табов
  document.querySelectorAll('.panel-tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.tab === tabName);
  });
  
  // Показать нужную секцию
  const wordSection = document.getElementById('word-frequency-section');
  const stoplistSection = document.getElementById('stoplist-section');
  const queriesSection = document.getElementById('queries-with-word-section');
  
  if (tabName === 'frequency') {
    wordSection.style.display = 'block';
    stoplistSection.style.display = 'none';
    queriesSection.style.display = 'none';
  } else if (tabName === 'stoplist') {
    wordSection.style.display = 'none';
    stoplistSection.style.display = 'block';
    queriesSection.style.display = 'none';
    renderStoplist();
  }
  
  // Очистить подсветку и состояние
  clearHighlights();
  state.selectedWord = null;
}

// Рендер стоп-листа
async function renderStoplist() {
  const stopWords = await getStopWords();
  const countSpan = document.getElementById('stoplist-count');
  const listContainer = document.getElementById('stoplist-list');
  const emptyState = document.getElementById('stoplist-empty');
  
  if (countSpan) countSpan.textContent = stopWords.length;
  
  if (stopWords.length === 0) {
    if (emptyState) emptyState.style.display = 'block';
    if (listContainer) listContainer.innerHTML = '';
    return;
  }
  
  if (emptyState) emptyState.style.display = 'none';
  
  if (!listContainer) return;
  
  // Сортировка по алфавиту
  const sorted = [...stopWords].sort();
  
  listContainer.innerHTML = sorted.map(word => {
    const hasExclamation = word.startsWith('!');
    const displayWord = word;
    const btnClass = hasExclamation ? 'btn-exact-match active' : 'btn-exact-match';
    
    return `
      <div class="stoplist-item">
        <span class="stoplist-word clickable-stopword" data-word="${word}" title="Показать запросы с этим словом">${displayWord}</span>
        <div class="stoplist-item-actions">
          <button class="${btnClass}" data-word="${word}" title="Точное соответствие">!</button>
          <button class="btn-remove-stopword" data-word="${word}" title="Удалить">✕</button>
        </div>
      </div>
    `;
  }).join('');
  
  // Привязать обработчики удаления
  document.querySelectorAll('.btn-remove-stopword').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation(); // Предотвратить срабатывание клика на слово
      const word = e.target.dataset.word;
      await removeStopWord(word);
      showNotification(`✅ Слово "${word}" удалено из стоп-листа`);
      renderStoplist();
      
      // Перестроить словарь
      const stopWords = await getStopWords();
      state.wordFrequency = buildFrequencyMap(state.allRows, stopWords);
      renderWordTable();
    });
  });
  
  // Привязать обработчики кликов на стоп-слова
  document.querySelectorAll('.clickable-stopword').forEach(wordSpan => {
    wordSpan.addEventListener('click', (e) => {
      const word = e.target.dataset.word;
      showQueriesForStopWord(word);
    });
  });
  
  // Привязать обработчики для кнопок точного соответствия
  document.querySelectorAll('.btn-exact-match').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation(); // Предотвратить срабатывание клика на слово
      const word = e.target.dataset.word;
      await toggleExactMatch(word);
    });
  });
}

// Добавить слово в стоп-лист через UI
async function addStopWordFromInput() {
  const input = document.getElementById('stoplist-input');
  if (!input) return;
  
  const word = input.value.trim().toLowerCase();
  
  if (word.length === 0) {
    showNotification('⚠️ Введите слово');
    return;
  }
  
  if (word.length < 2) {
    showNotification('⚠️ Слово должно содержать минимум 2 символа');
    return;
  }
  
  const stopWords = await getStopWords();
  if (stopWords.includes(word)) {
    showNotification(`⚠️ Слово "${word}" уже в стоп-листе`);
    input.value = '';
    return;
  }
  
  await addStopWord(word);
  showNotification(`✅ Слово "${word}" добавлено в стоп-лист`);
  input.value = '';
  renderStoplist();
  
  // Перестроить словарь
  const updatedStopWords = await getStopWords();
  state.wordFrequency = buildFrequencyMap(state.allRows, updatedStopWords);
  renderWordTable();
}

// Копировать стоп-лист в буфер обмена
async function copyStoplistToClipboard() {
  const stopWords = await getStopWords();
  
  if (stopWords.length === 0) {
    showNotification('⚠️ Стоп-лист пуст');
    return;
  }
  
  // Сортировка по алфавиту и объединение через запятую
  const sorted = [...stopWords].sort();
  const text = sorted.join(', ');
  
  try {
    await navigator.clipboard.writeText(text);
    showNotification(`✅ ${stopWords.length} стоп-слов скопированы в буфер обмена`);
  } catch (err) {
    showNotification('❌ Ошибка копирования');
    console.error('Ошибка копирования:', err);
  }
}

// Очистить весь стоп-лист
async function clearAllStoplist() {
  const stopWords = await getStopWords();
  
  if (stopWords.length === 0) {
    showNotification('⚠️ Стоп-лист уже пуст');
    return;
  }
  
  // Подтверждение удаления
  const confirmed = confirm(`Удалить все ${stopWords.length} стоп-слов из списка?\n\nЭто действие нельзя отменить.`);
  
  if (!confirmed) {
    return;
  }
  
  // Очистить стоп-лист
  await saveStopWords([]);
  showNotification('✅ Стоп-лист полностью очищен');
  renderStoplist();
  
  // Перестроить словарь частотности
  const updatedStopWords = await getStopWords();
  state.wordFrequency = buildFrequencyMap(state.allRows, updatedStopWords);
  renderWordTable();
}

// Переключить режим точного соответствия для стоп-слова
async function toggleExactMatch(word) {
  const stopWords = await getStopWords();
  const index = stopWords.indexOf(word);
  
  if (index === -1) return;
  
  let newWord;
  let message;
  
  if (word.startsWith('!')) {
    // Убрать восклицательный знак
    newWord = word.substring(1);
    message = `Точное соответствие отключено для "${newWord}"`;
  } else {
    // Добавить восклицательный знак
    newWord = '!' + word;
    message = `Точное соответствие включено для "${word}"`;
  }
  
  // Заменить слово в массиве
  stopWords[index] = newWord;
  await saveStopWords(stopWords);
  
  showNotification(`✅ ${message}`);
  renderStoplist();
}

// Показать запросы для стоп-слова
function showQueriesForStopWord(word) {
  // Убрать восклицательный знак для поиска
  const searchWord = word.startsWith('!') ? word.substring(1) : word;
  
  // Найти все запросы, содержащие это стоп-слово
  const matchingQueries = state.allRows.filter(row => {
    const queryWords = row.query.toLowerCase().split(/\s+/);
    return queryWords.includes(searchWord.toLowerCase());
  });
  
  if (matchingQueries.length === 0) {
    showNotification(`⚠️ Запросы со словом "${word}" не найдены`);
    return;
  }
  
  // Построить данные по аналогии с wordFrequency
  const totalClicks = matchingQueries.reduce((sum, q) => sum + (q.clicks || 0), 0);
  const totalCost = matchingQueries.reduce((sum, q) => sum + (q.cost || 0), 0);
  const wordData = {
    count: matchingQueries.length,
    queries: matchingQueries,
    totalClicks: totalClicks,
    totalCost: totalCost
  };
  
  state.selectedWord = word;
  
  // Скрыть стоп-лист и показать таблицу запросов
  const wordSection = document.getElementById('word-frequency-section');
  const stoplistSection = document.getElementById('stoplist-section');
  const queriesSection = document.getElementById('queries-with-word-section');
  
  if (wordSection) wordSection.style.display = 'none';
  if (stoplistSection) stoplistSection.style.display = 'none';
  if (queriesSection) {
    queriesSection.style.display = 'block';
    renderQueriesTableForStopWord(word, wordData);
  }
  
  // Подсветить строки в основной таблице
  highlightRowsInMainTable(matchingQueries);
}

// Рендер таблицы запросов для стоп-слова (с кнопкой возврата к стоп-листу)
function renderQueriesTableForStopWord(word, wordData) {
  const container = document.getElementById('queries-table-container');
  if (!container) return;
  
  // Убрать восклицательный знак для отображения
  const displayWord = word.startsWith('!') ? word.substring(1) : word;
  const exactMatchBadge = word.startsWith('!') ? '<span class="exact-match-badge">Точное соответствие</span>' : '';
  
  container.innerHTML = `
    <div class="queries-header">
      <button id="back-to-stoplist" class="btn-back">← Назад к стоп-листу</button>
      <h4>Запросы со стоп-словом: <span class="highlight-word">"${displayWord}"</span> ${exactMatchBadge}</h4>
    </div>
    
    <div class="word-stats">
      <div class="stat-item">
        <span class="stat-label">Всего встреч:</span>
        <span class="stat-value">${wordData.count}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">Суммарные клики:</span>
        <span class="stat-value">${wordData.totalClicks}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">Суммарный расход:</span>
        <span class="stat-value">${(wordData.totalCost || 0).toFixed(2)} ₽</span>
      </div>
    </div>
    
    <table id="queries-table">
      <thead>
        <tr>
          <th>Запрос</th>
          <th width="80">Клики</th>
          <th width="80">CTR</th>
          <th width="90">Расход, ₽</th>
        </tr>
      </thead>
      <tbody>
        ${wordData.queries.map((q, index) => `
          <tr data-query-index="${index}">
            <td class="query-text">${q.query}</td>
            <td>${q.clicks}</td>
            <td>${q.ctr.toFixed(2)}%</td>
            <td>${(q.cost || 0).toFixed(2)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
  
  // Привязываем обработчики
  document.getElementById('back-to-stoplist')?.addEventListener('click', backToStoplist);
}

// Вернуться к стоп-листу
function backToStoplist() {
  const wordTable = document.getElementById('word-frequency-section');
  const stoplistSection = document.getElementById('stoplist-section');
  const queriesSection = document.getElementById('queries-with-word-section');
  
  if (wordTable) wordTable.style.display = 'none';
  if (stoplistSection) stoplistSection.style.display = 'block';
  if (queriesSection) queriesSection.style.display = 'none';
  
  // Активировать таб стоп-листа
  document.querySelectorAll('.panel-tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.tab === 'stoplist');
  });
  
  // Убрать подсветку
  clearHighlights();
  state.selectedWord = null;
}

// Обработчики событий
function attachEventListeners() {
  const toggleBtn = document.getElementById('toggle-analysis-panel');
  const closeBtn = document.getElementById('close-panel');
  const panel = document.getElementById('word-analysis-panel');
  
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      state.isPanelOpen = !state.isPanelOpen;
      panel.classList.toggle('open', state.isPanelOpen);
      document.body.classList.toggle('panel-open', state.isPanelOpen);
    });
  }
  
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      state.isPanelOpen = false;
      panel.classList.remove('open');
      document.body.classList.remove('panel-open');
      
      // Вернуться к таблице частотности при закрытии
      switchTab('frequency');
      
      // Если была открыта таблица запросов, вернуться к словарю
      const queriesSection = document.getElementById('queries-with-word-section');
      if (queriesSection && queriesSection.style.display === 'block') {
        backToWordTable();
      }
    });
  }
  
  // Обработчики табов
  document.querySelectorAll('.panel-tab').forEach(tab => {
    tab.addEventListener('click', (e) => {
      const tabName = e.target.dataset.tab;
      switchTab(tabName);
    });
  });
  
  // Обработчик добавления стоп-слова
  const addStoplistBtn = document.getElementById('add-stoplist-word');
  if (addStoplistBtn) {
    addStoplistBtn.addEventListener('click', addStopWordFromInput);
  }
  
  // Enter в поле ввода стоп-слова
  const stoplistInput = document.getElementById('stoplist-input');
  if (stoplistInput) {
    stoplistInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        addStopWordFromInput();
      }
    });
  }
  
  // Обработчик копирования стоп-листа
  const copyStoplistBtn = document.getElementById('copy-stoplist');
  if (copyStoplistBtn) {
    copyStoplistBtn.addEventListener('click', copyStoplistToClipboard);
  }
  
  // Обработчик очистки стоп-листа
  const clearStoplistBtn = document.getElementById('clear-stoplist');
  if (clearStoplistBtn) {
    clearStoplistBtn.addEventListener('click', clearAllStoplist);
  }
  
  // Обработчик фильтрации слов
  const wordFilterInput = document.getElementById('word-filter-input');
  if (wordFilterInput) {
    // Фильтрация в реальном времени с небольшой задержкой
    let filterTimeout;
    wordFilterInput.addEventListener('input', (e) => {
      clearTimeout(filterTimeout);
      filterTimeout = setTimeout(() => {
        applyWordFilter(e.target.value);
      }, 300); // задержка 300мс для оптимизации
    });
  }
  
  // Обработчик очистки фильтра
  const clearFilterBtn = document.getElementById('clear-filter');
  if (clearFilterBtn) {
    clearFilterBtn.addEventListener('click', clearWordFilter);
  }
}

// Запуск при загрузке страницы
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
