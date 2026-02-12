# 📝 Шпаргалка разработчика

Быстрый справочник по ключевым элементам проекта.

---

## 🔍 DOM селекторы (Яндекс.Директ)

### Таблица статистики
```javascript
const table = document.querySelector('table.b-stat-table');
const rows = document.querySelectorAll('tr.b-stat-table__row');
```

### Ячейки данных
```javascript
const cells = row.querySelectorAll('td.b-stat-table__row-col');

// Индексы:
const query = cells[0].textContent.trim();        // [0] Запрос
const impressions = cells[1].textContent;         // [1] Показы
const clicks = cells[2].textContent;              // [2] Клики
const ctr = cells[3].textContent;                 // [3] CTR
const conversion = cells[4].textContent;          // [4] Конверсия
```

### Чекбоксы
```javascript
const checkbox = row.querySelector('input.checkbox__control[type="checkbox"]');
checkbox.click(); // Отметить
```

---

## 📦 Структура проекта

```
P_zapros_racshirenie/
├── manifest.json          → Манифест расширения
├── content.js             → Главный скрипт (парсинг, панель)
├── styles.css             → Стили панели
├── utils/
│   ├── parser.js          → Парсинг таблицы
│   ├── frequency.js       → Частотный анализ
│   └── storage.js         → chrome.storage API
└── docs/
    ├── cod_1.md           → HTML код страницы (~1 МБ)
    └── DOM_STRUCTURE.md   → Анализ DOM
```

---

## 🚀 Быстрые команды

### Установка расширения
1. Chrome → `chrome://extensions/`
2. Включить "Режим разработчика"
3. "Загрузить распакованное"
4. Выбрать папку `P_zapros_racshirenie`

### Перезагрузка после изменений
1. `chrome://extensions/`
2. Кнопка "Обновить" (⟳) рядом с расширением
3. F5 на странице Директа

### Отладка в DevTools
```javascript
// Проверить наличие таблицы
console.log(document.querySelector('table.b-stat-table'));

// Подсчитать строки
console.log(document.querySelectorAll('tr.b-stat-table__row').length);

// Проверить первую строку
const row = document.querySelector('tr.b-stat-table__row');
const cells = row.querySelectorAll('td.b-stat-table__row-col');
console.log({
  query: cells[0]?.textContent.trim(),
  clicks: cells[2]?.textContent,
  ctr: cells[3]?.textContent
});
```

---

## 🛠️ Частые задачи

### Парсинг строки таблицы
```javascript
function parseRow(row) {
  const cells = row.querySelectorAll('td.b-stat-table__row-col');
  if (cells.length < 4) return null;
  
  return {
    query: cells[0].textContent.trim(),
    clicks: parseInt(cells[2].textContent.replace(/\s/g, '')),
    ctr: parseFloat(cells[3].textContent.replace(',', '.').replace('%', ''))
  };
}
```

### Разбить запрос на слова
```javascript
const words = query
  .toLowerCase()
  .split(/\s+/)
  .filter(word => word.length >= 3);
```

### Подсветить строку
```javascript
row.classList.add('highlighted-by-word');
// Убрать подсветку:
row.classList.remove('highlighted-by-word');
```

### Сохранить в chrome.storage
```javascript
chrome.storage.local.set({ stopWords: ['слово1', 'слово2'] });

chrome.storage.local.get(['stopWords'], (result) => {
  console.log(result.stopWords);
});
```

---

## 🎨 CSS классы панели

```css
#word-analysis-panel          /* Боковая панель */
#word-analysis-panel.open     /* Открытая панель */
#toggle-analysis-panel        /* Кнопка открытия */
#word-frequency-table         /* Таблица слов */
.highlighted-by-word          /* Подсветка строки */
```

---

## 📋 Чек-лист перед коммитом

- [ ] Код работает на реальной странице Директа
- [ ] Нет ошибок в DevTools Console
- [ ] Селекторы актуальны
- [ ] CSS не ломает основной интерфейс
- [ ] Обновлён CHANGELOG.md
- [ ] Обновлён TODO.md (отмечены выполненные задачи)

---

## 🐛 Типичные проблемы

### "Таблица не найдена"
**Причина:** Страница ещё не загрузилась  
**Решение:** Использовать `waitForTable()` с setInterval

### "Неправильные данные в ячейках"
**Причина:** Яндекс изменил структуру DOM  
**Решение:** Проверить `docs/DOM_STRUCTURE.md` и обновить индексы

### "Панель перекрывает интерфейс"
**Причина:** z-index конфликт  
**Решение:** Увеличить z-index до 99999+

### "Стили не применяются"
**Причина:** Специфичность CSS Директа выше  
**Решение:** Добавить `!important` или увеличить специфичность

---

## 📚 Полезные ссылки

- [ROADMAP.md](./ROADMAP.md) — план разработки
- [TODO.md](./TODO.md) — текущие задачи
- [docs/DOM_STRUCTURE.md](./docs/DOM_STRUCTURE.md) — структура DOM
- [Chrome Extension API](https://developer.chrome.com/docs/extensions/reference/)

---

**Версия:** 0.1.0  
**Дата:** 12 февраля 2026
