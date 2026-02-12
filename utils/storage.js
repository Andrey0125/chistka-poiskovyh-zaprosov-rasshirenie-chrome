/**
 * Работа с localStorage для сохранения настроек и стоп-листа
 */

const STORAGE_KEYS = {
  STOP_WORDS: 'yd_analysis_stop_words',
  SETTINGS: 'yd_analysis_settings'
};

/**
 * Получить список стоп-слов
 * @returns {Promise<Array<string>>} - Массив стоп-слов
 */
async function getStopWords() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEYS.STOP_WORDS], (result) => {
      resolve(result[STORAGE_KEYS.STOP_WORDS] || []);
    });
  });
}

/**
 * Сохранить список стоп-слов
 * @param {Array<string>} stopWords - Массив стоп-слов
 * @returns {Promise<void>}
 */
async function saveStopWords(stopWords) {
  return new Promise((resolve) => {
    chrome.storage.local.set({
      [STORAGE_KEYS.STOP_WORDS]: stopWords
    }, resolve);
  });
}

/**
 * Добавить слово в стоп-лист
 * @param {string} word - Слово
 * @returns {Promise<void>}
 */
async function addStopWord(word) {
  const stopWords = await getStopWords();
  if (!stopWords.includes(word.toLowerCase())) {
    stopWords.push(word.toLowerCase());
    await saveStopWords(stopWords);
  }
}

/**
 * Удалить слово из стоп-листа
 * @param {string} word - Слово
 * @returns {Promise<void>}
 */
async function removeStopWord(word) {
  const stopWords = await getStopWords();
  const filtered = stopWords.filter(w => w !== word.toLowerCase());
  await saveStopWords(filtered);
}

/**
 * Получить настройки
 * @returns {Promise<Object>} - Объект настроек
 */
async function getSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEYS.SETTINGS], (result) => {
      resolve(result[STORAGE_KEYS.SETTINGS] || {
        minWordLength: 3,
        minFrequency: 1,
        highlightEnabled: true
      });
    });
  });
}

/**
 * Сохранить настройки
 * @param {Object} settings - Объект настроек
 * @returns {Promise<void>}
 */
async function saveSettings(settings) {
  return new Promise((resolve) => {
    chrome.storage.local.set({
      [STORAGE_KEYS.SETTINGS]: settings
    }, resolve);
  });
}
