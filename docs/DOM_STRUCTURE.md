# 🔍 Структура DOM страницы Яндекс.Директ — Статистика запросов

## 📄 Исходный код

**Полный HTML код страницы:** [`cod_1.md`](./cod_1.md)

**Размер:** ~1 МБ (полный дамп HTML страницы)

**Страница:** `https://direct.yandex.ru/*/statistics/queries*`

---

## 🎯 Ключевые селекторы для парсинга

### 1. Таблица статистики

```html
<table class="b-stat-table">
  <tbody>
    <tr class="b-stat-table__row">
      <!-- строка с данными запроса -->
    </tr>
  </tbody>
</table>
```

**Селектор:** `table.b-stat-table`

---

### 2. Строки таблицы (запросы)

```html
<tr class="b-stat-table__row">
  <td class="b-stat-table__row-col">текст запроса</td>
  <td class="b-stat-table__row-col">123 456</td> <!-- Показы -->
  <td class="b-stat-table__row-col">789</td>      <!-- Клики -->
  <td class="b-stat-table__row-col">2.5%</td>     <!-- CTR -->
  <td class="b-stat-table__row-col">0.8%</td>     <!-- Конверсия -->
  <!-- возможны дополнительные колонки -->
</tr>
```

**Селектор:** `tr.b-stat-table__row`

---

### 3. Ячейки с данными

**Класс:** `td.b-stat-table__row-col`

**Порядок колонок (индексы):**
- `[0]` — Текст поискового запроса
- `[1]` — Показы (impressions)
- `[2]` — Клики (clicks)
- `[3]` — CTR (click-through rate)
- `[4]` — Конверсия (conversion rate)
- `[5+]` — Дополнительные метрики (стоимость, CPA, и т.д.)

**Извлечение данных:**

```javascript
const cells = row.querySelectorAll('td.b-stat-table__row-col');

const query = cells[0].textContent.trim();
const impressions = parseInt(cells[1].textContent.replace(/\s/g, ''));
const clicks = parseInt(cells[2].textContent.replace(/\s/g, ''));
const ctr = parseFloat(cells[3].textContent.replace(',', '.').replace('%', ''));
const conversion = parseFloat(cells[4].textContent.replace(',', '.').replace('%', ''));
```

---

### 4. Чекбоксы для выбора запросов

```html
<input 
  class="checkbox__control" 
  type="checkbox" 
  id="uniq123456789" 
  value="текст запроса"
>
```

**Селектор:** `input.checkbox__control[type="checkbox"]`

**Получение значения:**

```javascript
const checkbox = row.querySelector('input.checkbox__control[type="checkbox"]');
const queryText = checkbox.value; // Текст запроса
const isChecked = checkbox.checked;
```

---

## 🛠️ Код для парсинга (на основе filter_by_ctr.js)

### Получить все строки таблицы:

```javascript
const rows = document.querySelectorAll('tr.b-stat-table__row');
```

### Извлечь данные из строки:

```javascript
function parseRow(row) {
  const cells = row.querySelectorAll('td.b-stat-table__row-col');
  
  if (cells.length < 4) return null;
  
  return {
    query: cells[0]?.textContent.trim() || '',
    impressions: parseInt(cells[1]?.textContent.replace(/\s/g, '')) || 0,
    clicks: parseInt(cells[2]?.textContent.replace(/\s/g, '')) || 0,
    ctr: parseFloat(cells[3]?.textContent.replace(',', '.').replace('%', '')) || 0,
    conversion: parseFloat(cells[4]?.textContent.replace(',', '.').replace('%', '')) || 0,
    rowElement: row
  };
}
```

### Найти и кликнуть чекбокс:

```javascript
const checkbox = row.querySelector('input.checkbox__control[type="checkbox"]');
if (checkbox && !checkbox.checked) {
  checkbox.click();
}
```

---

## ⚠️ Важные примечания

### 1. Динамическая загрузка данных

Страница Яндекс.Директа использует **AJAX** для загрузки данных. Таблица может:
- Появиться не сразу после загрузки страницы
- Обновляться при прокрутке (infinite scroll)
- Перезагружаться при изменении фильтров

**Решение:** Использовать `MutationObserver` или периодическую проверку наличия таблицы.

```javascript
function waitForTable() {
  return new Promise((resolve) => {
    const checkTable = setInterval(() => {
      const table = document.querySelector('table.b-stat-table');
      if (table) {
        clearInterval(checkTable);
        resolve(table);
      }
    }, 500);
  });
}
```

### 2. Форматирование чисел

- **Пробелы в числах:** `123 456` → нужно убрать пробелы
- **Запятая вместо точки:** `2,5%` → заменить на `2.5`
- **Символ процента:** `2.5%` → убрать `%`

### 3. Colspan в ячейках

Некоторые ячейки могут иметь атрибут `colspan`, что сдвигает индексы. Нужно проверять на реальной странице.

### 4. Изменения DOM

Яндекс может изменить структуру DOM в любой момент. При разработке:
- Проверять селекторы на актуальной странице
- Использовать более общие селекторы (например, `td` вместо конкретных классов)
- Добавить fallback для разных версий интерфейса

---

## 🧪 Тестирование селекторов

Открыть DevTools (F12) → Console и выполнить:

```javascript
// Проверка таблицы
console.log(document.querySelector('table.b-stat-table'));

// Проверка строк
const rows = document.querySelectorAll('tr.b-stat-table__row');
console.log('Найдено строк:', rows.length);

// Проверка первой строки
const firstRow = rows[0];
const cells = firstRow.querySelectorAll('td.b-stat-table__row-col');
console.log('Ячеек в строке:', cells.length);
console.log('Данные:', {
  query: cells[0]?.textContent.trim(),
  impressions: cells[1]?.textContent,
  clicks: cells[2]?.textContent,
  ctr: cells[3]?.textContent
});
```

---

## 📚 Связанные файлы

- [`cod_1.md`](./cod_1.md) — полный HTML код страницы
- [`../content.js`](../content.js) — основной скрипт расширения
- [`../utils/parser.js`](../utils/parser.js) — утилиты для парсинга
- [`../../filter_by_ctr.js`](../../filter_by_ctr.js) — рабочий пример парсинга (bookmarklet)

---

**Дата анализа:** 12 февраля 2026  
**Версия интерфейса Яндекс.Директа:** Актуальная на момент дампа
