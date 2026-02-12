# 🏗️ Архитектура расширения

## 📊 Диаграмма потока данных

```
┌─────────────────────────────────────────────────────────┐
│           СТРАНИЦА ЯНДЕКС.ДИРЕКТ (Статистика)          │
│                                                         │
│  ┌─────────────────────────────────────────────┐       │
│  │  <table class="b-stat-table">               │       │
│  │    <tr class="b-stat-table__row">           │       │
│  │      <td>запрос</td>                        │       │
│  │      <td>клики</td>                         │       │
│  │      <td>CTR</td>                           │       │
│  │    </tr>                                    │       │
│  │  </table>                                   │       │
│  └─────────────────────────────────────────────┘       │
│                       ↓                                 │
│                  (парсинг)                              │
│                       ↓                                 │
└───────────────────────┼─────────────────────────────────┘
                        ↓
        ┌───────────────────────────────┐
        │      content.js               │
        │  (Content Script)             │
        │                               │
        │  • Инъекция панели            │
        │  • Парсинг таблицы            │
        │  • Обработка событий          │
        └───────────────┬───────────────┘
                        ↓
        ┌───────────────────────────────┐
        │       utils/                  │
        │                               │
        │  parser.js ─┐                │
        │             ├─→ Обработка     │
        │  frequency.js ┘                │
        │             ↓                 │
        │  storage.js ─→ chrome.storage │
        └───────────────┬───────────────┘
                        ↓
        ┌───────────────────────────────┐
        │   state.wordFrequency         │
        │   (Map)                       │
        │                               │
        │   {                           │
        │     "слово": {                │
        │       count: 45,              │
        │       queries: [...],         │
        │       totalClicks: 120        │
        │     }                         │
        │   }                           │
        └───────────────┬───────────────┘
                        ↓
        ┌───────────────────────────────┐
        │   Боковая панель              │
        │   #word-analysis-panel        │
        │                               │
        │  ┌─────────────────────┐     │
        │  │ ТАБЛИЦА 1: Словарь  │     │
        │  │  Слово | Встреч | % │     │
        │  └─────────────────────┘     │
        │           ↓ (клик)            │
        │  ┌─────────────────────┐     │
        │  │ ТАБЛИЦА 2: Запросы  │     │
        │  │  ☑ Запрос | Клики   │     │
        │  └─────────────────────┘     │
        │           ↓                   │
        │  [В минус-фразы]             │
        └───────────────┬───────────────┘
                        ↓
        ┌───────────────────────────────┐
        │  Действия                     │
        │                               │
        │  • Подсветка строк в таблице  │
        │  • Добавление в минус-фразы   │
        │  • Сохранение стоп-слов       │
        └───────────────────────────────┘
```

---

## 🔄 Жизненный цикл расширения

### 1. Загрузка страницы

```javascript
document.addEventListener('DOMContentLoaded', init);

function init() {
  ✓ Проверка URL (статистика?)
  ✓ Ожидание таблицы (waitForTable)
  ✓ Инъекция панели
  ✓ Парсинг данных
  ✓ Построение словаря
  ✓ Рендер таблицы слов
  ✓ Привязка событий
}
```

### 2. Парсинг таблицы

```javascript
parseTable()
  ↓
getTableRows() → Array<TR>
  ↓
for each row:
  parseRow(row) → { query, clicks, ctr, ... }
  ↓
  splitQueryIntoWords(query) → Array<string>
  ↓
  buildWordFrequency() → Map<word, data>
```

### 3. Взаимодействие пользователя

```
Пользователь кликает на слово
  ↓
showQueriesForWord(word)
  ↓
Скрыть таблицу словаря
Показать таблицу запросов
  ↓
renderQueriesTable(queries)
  ↓
highlightRowsInMainTable(queries)
  ↓
Пользователь выбирает запросы
  ↓
[В минус-фразы] → addToMinusPhrases()
  ↓
Найти textarea минус-фраз
Добавить запросы
```

---

## 📦 Модульная структура

### content.js (главный модуль)

```javascript
// Состояние
const state = {
  wordFrequency: Map,
  selectedWord: string,
  highlightedRows: Array,
  allRows: Array,
  isPanelOpen: boolean
};

// Инициализация
init()
isStatisticsPage()
waitForTable()

// Панель
injectPanel()
attachEventListeners()

// Парсинг
parseTable()

// Рендеринг
renderWordTable()
renderQueriesTable()

// Действия
showQueriesForWord(word)
highlightRowsInMainTable(queries)
addToMinusPhrases(queries)
```

### utils/parser.js (утилиты парсинга)

```javascript
parseRow(row) → Object
findStatisticsTable() → HTMLElement
getTableRows() → Array<TR>
parseTable() → Array<Object>
```

### utils/frequency.js (частотный анализ)

```javascript
splitQueryIntoWords(query) → Array<string>
buildFrequencyMap(rows, stopWords) → Map
sortFrequencyMap(map, sortBy) → Array
calculatePercentage(count, total) → string
```

### utils/storage.js (хранилище)

```javascript
getStopWords() → Promise<Array>
saveStopWords(words) → Promise<void>
addStopWord(word) → Promise<void>
removeStopWord(word) → Promise<void>
getSettings() → Promise<Object>
saveSettings(settings) → Promise<void>
```

---

## 🎨 CSS архитектура

```css
/* Панель */
#word-analysis-panel { ... }
#word-analysis-panel.open { ... }

/* Кнопка открытия */
#toggle-analysis-panel { ... }

/* Таблицы */
#word-frequency-table { ... }
#queries-with-word-table { ... }

/* Подсветка */
.highlighted-by-word { ... }

/* Оверлей */
#panel-overlay { ... }
body.panel-open { ... }
```

---

## 🗂️ Хранилище данных

### chrome.storage.local

```javascript
{
  "yd_analysis_stop_words": [
    "реклама",
    "бесплатно",
    "скачать"
  ],
  
  "yd_analysis_settings": {
    "minWordLength": 3,
    "minFrequency": 1,
    "highlightEnabled": true
  }
}
```

### В памяти (state)

```javascript
{
  wordFrequency: Map {
    "яндекс" => {
      count: 120,
      queries: [
        { query: "яндекс директ", clicks: 50, ... },
        { query: "яндекс реклама", clicks: 30, ... }
      ],
      totalClicks: 500
    }
  },
  
  selectedWord: "яндекс",
  highlightedRows: [HTMLElement, ...],
  allRows: [{ query, clicks, ctr, rowElement }, ...],
  isPanelOpen: true
}
```

---

## 🔌 Chrome Extension API

### Используемые API:

**Permissions:**
- `storage` — сохранение стоп-листа
- `activeTab` — доступ к текущей вкладке

**Host Permissions:**
- `*://direct.yandex.ru/*`
- `*://direct.yandex.com/*`

**Content Scripts:**
- `content.js` — инъекция скрипта
- `styles.css` — инъекция стилей

---

## 🚀 Производительность

### Оптимизации:

1. **Парсинг один раз** при загрузке → сохранение в `state`
2. **Map для словаря** — O(1) доступ
3. **Кеширование DOM элементов** — сохранение `rowElement`
4. **CSS transitions** вместо JS анимаций
5. **Event delegation** для кликов по строкам

### Потенциальные узкие места:

- **Большие таблицы** (>1000 запросов) → может замедлить парсинг
- **Частые обновления DOM** → использовать DocumentFragment
- **Длинные запросы** → ограничить длину в UI

---

## 🛡️ Безопасность

### Изоляция:

- Content Script работает в изолированном контексте
- Нет доступа к `window` страницы Директа
- Используем `chrome.storage` вместо `localStorage`

### Санитизация:

```javascript
// ✅ Безопасно (textContent)
cell.textContent = userInput;

// ❌ Опасно (innerHTML)
cell.innerHTML = userInput; // XSS уязвимость!
```

---

## 📈 Масштабируемость

### Для будущих версий:

1. **Воркеры** — парсинг в фоновом потоке
2. **Виртуализация** — рендер только видимых строк (React Window)
3. **IndexedDB** — хранение истории анализа
4. **Service Worker** — фоновая синхронизация

---

## 🧪 Точки расширения

### Легко добавить:

- ✅ Новые метрики (CPA, ROI)
- ✅ Фильтры (CTR > X, конверсия > Y)
- ✅ Экспорт (CSV, JSON)
- ✅ Биграммы/триграммы (фразы из 2-3 слов)
- ✅ Интеграция с API Директа

### Требуют рефакторинга:

- 🔶 Поддержка других рекламных систем (Google Ads)
- 🔶 Real-time обновление при скролле
- 🔶 Мультиязычность интерфейса

---

**Версия архитектуры:** 1.0  
**Дата:** 12 февраля 2026
