# ⚡ Быстрый старт

Краткое руководство для немедленного начала работы.

---

## 📚 Документация по приоритету

Читать в следующем порядке:

1. **[README.md](./README.md)** → Что делает расширение
2. **[docs/DOM_STRUCTURE.md](./docs/DOM_STRUCTURE.md)** → Структура страницы и селекторы
3. **[CHEATSHEET.md](./CHEATSHEET.md)** → Шпаргалка (селекторы, команды)
4. **[ROADMAP.md](./ROADMAP.md)** → План разработки
5. **[TODO.md](./TODO.md)** → Текущие задачи
6. **[ARCHITECTURE.md](./ARCHITECTURE.md)** → Архитектура (для продвинутых)

---

## 🚀 Установка за 3 минуты

### 1. Открыть Chrome Extensions

```
chrome://extensions/
```

### 2. Включить режим разработчика

Переключатель в правом верхнем углу

### 3. Загрузить расширение

"Загрузить распакованное расширение" → выбрать папку `P_zapros_racshirenie`

✅ Готово!

---

## 🔍 Проверка на странице Директа

### 1. Открыть статистику

```
https://direct.yandex.ru/*/statistics/queries*
```

### 2. Открыть DevTools (F12) → Console

### 3. Проверить селекторы

```javascript
// Таблица найдена?
console.log(document.querySelector('table.b-stat-table'));

// Сколько строк?
console.log(document.querySelectorAll('tr.b-stat-table__row').length);

// Данные первой строки
const row = document.querySelector('tr.b-stat-table__row');
const cells = row.querySelectorAll('td.b-stat-table__row-col');
console.log({
  query: cells[0]?.textContent.trim(),
  clicks: cells[2]?.textContent,
  ctr: cells[3]?.textContent
});
```

### 4. Проверить расширение

Должна появиться кнопка **"📊 Анализ"** справа

---

## 💻 Разработка

### Редактировать код

1. Открыть `content.js` в редакторе
2. Внести изменения
3. Сохранить

### Перезагрузить расширение

1. `chrome://extensions/`
2. Найти "Анализ запросов"
3. Кнопка "Обновить" (⟳)
4. F5 на странице Директа

### Проверить результат

DevTools (F12) → Console → проверить логи

---

## 🎯 Первая задача

**Цель:** Вывести в консоль все запросы из таблицы

### Код (в content.js):

```javascript
function init() {
  if (!isStatisticsPage()) return;
  
  waitForTable().then(() => {
    const rows = document.querySelectorAll('tr.b-stat-table__row');
    
    rows.forEach((row, index) => {
      const cells = row.querySelectorAll('td.b-stat-table__row-col');
      const query = cells[0]?.textContent.trim();
      
      console.log(`${index + 1}. ${query}`);
    });
  });
}
```

### Ожидаемый результат:

```
1. яндекс директ реклама
2. настройка яндекс директ
3. создание рекламы в директе
...
```

---

## 📋 Что дальше?

После успешной первой задачи:

1. Изучить [TODO.md](./TODO.md) → выбрать задачу из Этапа 2
2. Прочитать [docs/DOM_STRUCTURE.md](./docs/DOM_STRUCTURE.md)
3. Реализовать функцию `parseTable()`
4. Построить частотный словарь `buildWordFrequency()`

---

## 🐛 Проблемы?

### Расширение не загружается

- Проверить `manifest.json` на ошибки
- Проверить путь к папке
- Посмотреть ошибки в `chrome://extensions/`

### Таблица не находится

- Открыть DevTools → Elements
- Найти таблицу вручную
- Проверить её класс (может измениться)
- Обновить селектор в коде

### Ничего не происходит

- Проверить Console на ошибки
- Проверить, что URL = `/statistics/queries`
- Добавить `console.log()` для отладки

---

## 💬 Помощь

**Документация:**
- [CHEATSHEET.md](./CHEATSHEET.md) — шпаргалка
- [docs/DOM_STRUCTURE.md](./docs/DOM_STRUCTURE.md) — селекторы

**Вопросы:**
- Создать Issue в репозитории
- Проверить TODO.md на похожую задачу

---

**Готовы начать?** → Открывайте `content.js` и вперёд! 🚀

**Дата:** 12 февраля 2026
