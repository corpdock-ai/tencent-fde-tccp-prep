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

const NON_OPTION_PATTERNS = [
  // Paired domain phrases such as "A/B 测试", "A/B 顺序", "修 A 坏 B"
  /(?<![A-Za-z0-9_])A\s*\/\s*B\s*(?:测试|实验|对比|顺序|分组|策略|切换)/g,
  /修\s*A\s*坏\s*B/g,
  // Entity noun + letter: "客户 A", "团队 B", "路线 A", "场景 C"
  /(?:客户|团队|公司|企业|项目|方案|角色|系统|用户|部门|模型|节点|阶段|路径|人员|员工|产品|门店|学校|医院|银行|厂商|类型|类别|等级|级别|版本|路线|分支|维度|场景|环境|账号|接口|小组|实验组|对照组)\s*[A-D](?![A-Za-z0-9_])/g,
  // Letter + domain suffix: "B 端", "A 组", "C 类", "A 轮"
  /(?<![A-Za-z0-9_])[A-D]\s*(?:端|股|类|级|轮|型|组|区|套|线|版|测试|实验)/g,
];

/**
 * Intelligently rewrites option letter references inside explanation text so they match
 * the currently shuffled A/B/C/D options on screen, while preserving non-option domain terms
 * (e.g. "客户 A", "团队 B", "路线 A/B", "场景 A/B/C", "B 端", "A 组", "A/B 测试", "CI/CD").
 */
export function remapExplanationOptions(explanation, question) {
  if (!explanation) return '';
  const map = question?._optionMap?.originalToDisplay;
  if (!map) return explanation;

  const changed = Object.entries(map).some(([orig, disp]) => orig !== disp);
  if (!changed) return explanation;

  // Step 1: Protect non-option terms with unique placeholders
  const placeholders = [];
  let text = String(explanation);
  for (const pattern of NON_OPTION_PATTERNS) {
    text = text.replace(pattern, (match) => {
      const token = `\uE000${placeholders.length}\uE001`;
      placeholders.push(match);
      return token;
    });
  }

  // Step 2: Remap standalone option letters (A-D not adjacent to ASCII letters/digits/underscore)
  text = text.replace(/(?<![A-Za-z0-9_])[A-D](?![A-Za-z0-9_])/g, (letter) => map[letter] || letter);

  // Step 3: Sort pure option lists like "D、B、A" -> "A、B、D" or "C/A/B" -> "A/B/C" for natural reading
  text = text.replace(
    /(?<![A-Za-z0-9_])([A-D])((?:\s*[、/]\s*[A-D])+)(?![A-Za-z0-9_])/g,
    (full) => {
      const sep = full.includes('、') ? '、' : '/';
      const items = full
        .split(/[、/]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const unique = [...new Set(items)].sort();
      return unique.join(sep);
    }
  );

  // Step 4: Restore protected domain terms verbatim
  text = text.replace(/\uE000(\d+)\uE001/g, (_, idx) => placeholders[Number(idx)] ?? '');

  return text;
}
