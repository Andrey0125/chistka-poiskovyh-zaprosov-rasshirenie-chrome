/**
 * Частотный анализ слов из поисковых запросов
 */

/**
 * Разбить запрос на слова
 * @param {string} query - Поисковый запрос
 * @returns {Array<string>} - Массив слов
 */
function splitQueryIntoWords(query) {
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(word => word.length >= 3); // Игнорируем короткие слова
}

/**
 * Построить словарь частотности
 * @param {Array} rows - Массив данных запросов
 * @param {Array<string>} stopWords - Стоп-слова для игнорирования
 * @returns {Map} - Map { word: { count, queries, totalClicks } }
 */
function buildFrequencyMap(rows, stopWords = []) {
  const frequencyMap = new Map();
  const stopWordsSet = new Set(stopWords.map(w => w.toLowerCase()));
  
  rows.forEach(rowData => {
    const words = splitQueryIntoWords(rowData.query);
    
    words.forEach(word => {
      // Пропустить стоп-слова
      if (stopWordsSet.has(word)) return;
      
      if (!frequencyMap.has(word)) {
        frequencyMap.set(word, {
          count: 0,
          queries: [],
          totalClicks: 0,
          totalImpressions: 0,
          totalCost: 0
        });
      }
      
      const wordData = frequencyMap.get(word);
      wordData.count++;
      wordData.queries.push(rowData);
      wordData.totalClicks += rowData.clicks || 0;
      wordData.totalImpressions += rowData.impressions || 0;
      wordData.totalCost += rowData.cost || 0;
    });
  });
  
  return frequencyMap;
}

/**
 * Отсортировать словарь по частоте
 * @param {Map} frequencyMap - Словарь частотности
 * @param {string} sortBy - Поле сортировки: 'count' | 'clicks'
 * @returns {Array} - Массив [word, data]
 */
function sortFrequencyMap(frequencyMap, sortBy = 'count') {
  return Array.from(frequencyMap.entries())
    .sort((a, b) => {
      if (sortBy === 'count') {
        return b[1].count - a[1].count;
      } else if (sortBy === 'clicks') {
        return b[1].totalClicks - a[1].totalClicks;
      }
      return 0;
    });
}

/**
 * Рассчитать процент встречаемости слова
 * @param {number} wordCount - Количество встреч слова
 * @param {number} totalRows - Общее количество запросов
 * @returns {string} - Процент (с 1 знаком после запятой)
 */
function calculatePercentage(wordCount, totalRows) {
  if (totalRows === 0) return '0.0';
  return ((wordCount / totalRows) * 100).toFixed(1);
}
