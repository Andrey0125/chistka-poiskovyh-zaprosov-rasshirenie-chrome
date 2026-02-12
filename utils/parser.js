/**
 * Парсер таблицы статистики Яндекс.Директа
 */

/**
 * Извлечь данные из строки таблицы
 * @param {HTMLElement} row - TR элемент строки таблицы
 * @param {Object} columnIndexes - Индексы колонок (необязательно)
 * @returns {Object} - Данные запроса
 */
function parseRow(row, columnIndexes = null) {
  const cells = row.querySelectorAll('td');
  
  if (cells.length < 4) {
    return null;
  }
  
  // Логирование для отладки (только первая строка)
  if (!window._debugLogged) {
    console.log('🔍 Отладка парсинга первой строки:');
    console.log('Всего ячеек (td):', cells.length);
    for (let i = 0; i < Math.min(cells.length, 10); i++) {
      console.log(`  cells[${i}]:`, cells[i]?.textContent.trim());
    }
    window._debugLogged = true;
  }
  
  // Используем индексы из заголовков, если они определены
  let queryIndex = columnIndexes?.query ?? 0;
  let impressionsIndex = columnIndexes?.impressions ?? 3;
  let clicksIndex = columnIndexes?.clicks ?? 4;
  let ctrIndex = columnIndexes?.ctr ?? 5;
  let costIndex = columnIndexes?.cost ?? -1;
  let conversionIndex = columnIndexes?.conversion ?? -1;
  
  // Пропускаем строки без запроса
  const queryText = cells[queryIndex]?.textContent.trim() || '';
  if (!queryText || queryText.length < 2 || queryText.startsWith('Всего')) {
    return null;
  }
  
  // Безопасное извлечение данных
  const query = queryText;
  const impressionsText = cells[impressionsIndex]?.textContent.trim() || '0';
  const clicksText = cells[clicksIndex]?.textContent.trim() || '0';
  const ctrText = cells[ctrIndex]?.textContent.trim() || '0';
  const costText = costIndex >= 0 ? (cells[costIndex]?.textContent.trim() || '0') : '0';
  const conversionText = conversionIndex >= 0 ? (cells[conversionIndex]?.textContent.trim() || '0') : '0';
  
  // Парсинг чисел с более точной очисткой
  const parseNumber = (text) => {
    // Убираем пробелы и заменяем запятую на точку
    const cleaned = text.replace(/\s/g, '').replace(',', '.');
    // Убираем всё кроме цифр и точки
    const numStr = cleaned.replace(/[^\d.]/g, '');
    return parseFloat(numStr) || 0;
  };
  
  const impressions = Math.floor(parseNumber(impressionsText));
  const clicks = Math.floor(parseNumber(clicksText));
  const ctr = parseNumber(ctrText);
  const cost = parseNumber(costText);
  const conversion = parseNumber(conversionText);
  
  // Логирование для первых 3 строк
  if (!window._rowsParsed) window._rowsParsed = 0;
  if (window._rowsParsed < 3) {
    console.log(`  Строка ${window._rowsParsed + 1}:`, {
      query: query.substring(0, 25) + '...',
      impressions: impressions,
      clicks: clicks,
      ctr: ctr + '%',
      costRaw: costText,
      cost: cost + ' ₽',
      conversionRaw: conversionText,
      conversion: conversion + '%'
    });
    window._rowsParsed++;
  }
  
  return {
    query,
    impressions,
    clicks,
    ctr,
    cost,
    conversion,
    rowElement: row
  };
}

/**
 * Найти таблицу статистики на странице
 * @returns {HTMLElement|null} - Таблица или null
 */
function findStatisticsTable() {
  return document.querySelector('table.b-stat-table');
}

/**
 * Определить индексы колонок по заголовкам таблицы
 * @returns {Object} - Объект с индексами колонок
 */
function detectColumnIndexes() {
  const table = findStatisticsTable();
  if (!table) return null;
  
  // Пробуем найти заголовки в thead
  let headers = table.querySelectorAll('thead th, thead td');
  
  // Если не нашли в thead, ищем строку с классом заголовка
  if (headers.length === 0) {
    const headerRow = table.querySelector('tbody tr.b-stat-table__head-row, tbody tr[class*="head"]');
    if (headerRow) {
      headers = headerRow.querySelectorAll('th, td');
    }
  }
  
  // Если всё ещё не нашли, ищем в первой строке tbody (но проверяем, что это не итоговая строка)
  if (headers.length === 0) {
    const firstRow = table.querySelector('tbody tr');
    if (firstRow && !firstRow.textContent.toLowerCase().includes('всего')) {
      headers = firstRow.querySelectorAll('th, td');
    }
  }
  
  const indexes = {
    query: 0,        // Запрос
    impressions: 3,  // Показы (после группы и номера группы)
    clicks: 4,       // Клики
    ctr: 5,          // CTR
    cost: 6,         // Расход всего, руб.
    conversion: 8    // Конверсия (%) - обычно колонка 8
  };
  
  console.log('🔍 Заголовки таблицы (найдено ' + headers.length + '):');
  
  if (headers.length > 0) {
    headers.forEach((header, i) => {
      const text = header.textContent.trim().toLowerCase();
      console.log(`  [${i}]: "${text}"`);
      
      // Запрос - но НЕ "номер группы"
      if ((text.includes('запрос') || text.includes('фраз') || text.includes('ключ')) && 
          !text.includes('номер') && !text.includes('№')) {
        indexes.query = i;
      } 
      // Показы
      else if (text.includes('показ')) {
        indexes.impressions = i;
      } 
      // Клики - только колонка "клики", НЕ "цена клика"
      else if (text.includes('клик') && !text.includes('цена') && !text.includes('ср.')) {
        indexes.clicks = i;
      } 
      // CTR
      else if (text.includes('ctr') || (text === '%' && indexes.ctr === 5)) {
        indexes.ctr = i;
      } 
      // Расход - точное совпадение "расход всего" или просто "расход" (но НЕ "цена")
      else if (text.includes('расход всего') || (text.includes('расход') && !text.includes('цена'))) {
        indexes.cost = i;
      }
      // Конверсия (%) - только процент конверсии, не количество
      else if (text.includes('конверс') && text.includes('%')) {
        indexes.conversion = i;
      }
    });
  } else {
    console.log('⚠️ Заголовки не найдены, используем индексы по умолчанию');
    console.log('   Структура таблицы: [0]=Запрос, [1]=Группа, [2]=№Группы, [3]=Показы, [4]=Клики, [5]=CTR, [6]=Расход');
  }
  
  console.log('📊 Определённые индексы:', indexes);
  console.log('   → Запрос: [' + indexes.query + ']');
  console.log('   → Показы: [' + indexes.impressions + ']');
  console.log('   → Клики: [' + indexes.clicks + ']');
  console.log('   → CTR: [' + indexes.ctr + ']');
  console.log('   → Расход: ' + (indexes.cost >= 0 ? `[${indexes.cost}]` : 'НЕ ОПРЕДЕЛЕНА'));
  console.log('   → Конверсия: ' + (indexes.conversion >= 0 ? `[${indexes.conversion}]` : 'НЕ ОПРЕДЕЛЕНА'));
  return indexes;
}

/**
 * Получить все строки таблицы
 * @returns {Array} - Массив TR элементов
 */
function getTableRows() {
  const table = findStatisticsTable();
  if (!table) return [];
  
  // Пробуем разные селекторы
  let rows = Array.from(table.querySelectorAll('tbody tr.b-stat-table__row'));
  
  // Если не нашли с классом, берём все строки tbody
  if (rows.length === 0) {
    rows = Array.from(table.querySelectorAll('tbody tr'));
  }
  
  // Фильтруем итоговые строки (содержат "Всего")
  rows = rows.filter(row => {
    const text = row.textContent.trim();
    return !text.startsWith('Всего') && !text.includes('Итого');
  });
  
  console.log(`📋 Найдено строк данных: ${rows.length}`);
  
  return rows;
}

/**
 * Парсинг всей таблицы
 * @returns {Array} - Массив объектов с данными запросов
 */
function parseTableData() {
  // Определяем индексы колонок по заголовкам
  const columnIndexes = detectColumnIndexes();
  
  const rows = getTableRows();
  return rows
    .map(row => parseRow(row, columnIndexes))
    .filter(data => data !== null && data.query);
}
