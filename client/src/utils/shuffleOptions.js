/**
 * Fisher-Yates shuffle returning a new array.
 */
function fisherYates(arr) {
  const list = [...arr];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/**
 * Randomly shuffles a question's A/B/C/D options while maintaining
 * a bidirectional mapping between displayed keys and original DB keys.
 */
export function shuffleQuestionOptions(question) {
  if (!question || !question.options) return question;

  const entries = Object.entries(question.options);
  if (entries.length < 2) return question;

  const displayKeys = entries.map(([key]) => key);
  const shuffledEntries = fisherYates(entries);

  const shuffledOptions = {};
  const displayToOriginal = {};
  const originalToDisplay = {};

  displayKeys.forEach((displayKey, idx) => {
    const [origKey, text] = shuffledEntries[idx];
    shuffledOptions[displayKey] = text;
    displayToOriginal[displayKey] = origKey;
    originalToDisplay[origKey] = displayKey;
  });

  const shuffledAnswer = mapKeys(question.answer, originalToDisplay);

  return {
    ...question,
    options: shuffledOptions,
    answer: shuffledAnswer,
    _optionMap: {
      displayToOriginal,
      originalToDisplay,
      originalAnswer: question.answer,
    },
  };
}

/**
 * Maps a comma-separated answer string or array of keys through a key map,
 * returning a sorted comma-separated string (e.g. "A,C,D").
 */
function mapKeys(keysOrStr, keyMap) {
  const arr = Array.isArray(keysOrStr)
    ? keysOrStr
    : String(keysOrStr || '')
        .split(/[,，\s]+/)
        .map((k) => k.trim().toUpperCase())
        .filter(Boolean);

  if (!keyMap) return arr.sort().join(',');

  return arr
    .map((k) => keyMap[k] || k)
    .filter(Boolean)
    .sort()
    .join(',');
}

/**
 * Converts user-selected displayed keys (e.g. ['A', 'D']) back to original DB keys
 * before submitting to backend grading APIs.
 */
export function toOriginalAnswer(question, displayKeysOrStr) {
  return mapKeys(displayKeysOrStr, question?._optionMap?.displayToOriginal);
}

/**
 * Converts original DB keys (e.g. "A,B,C") to currently displayed keys for UI feedback.
 */
export function toDisplayAnswer(question, originalKeysOrStr) {
  return mapKeys(originalKeysOrStr, question?._optionMap?.originalToDisplay);
}

/**
 * Returns a compact human-readable mapping hint if option order was changed,
 * e.g. "当前 A=原C · B=原A · C=原D · D=原B".
 */
export function formatOptionMapHint(question) {
  const map = question?._optionMap?.displayToOriginal;
  if (!map) return '';
  const pairs = Object.entries(map);
  const changed = pairs.some(([disp, orig]) => disp !== orig);
  if (!changed) return '';
  return pairs.map(([disp, orig]) => `当前 ${disp}=原${orig}`).join(' · ');
}
