const fs = require('fs');
const path = require('path');
const { db } = require('./db');

const SEED_ROOT = process.env.SEED_DATA_DIR
  ? path.resolve(process.env.SEED_DATA_DIR)
  : path.join(__dirname, '..');

function resolveAdvancedFile(file) {
  const candidates = [
    path.join(SEED_ROOT, 'data', file),
    path.join(SEED_ROOT, file),
    path.join(__dirname, '..', 'data', file),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

const FILES = [
  'advanced_ch01_02.json',
  'advanced_ch03_04.json',
  'advanced_ch05_06.json',
  'advanced_ch07_08.json',
  'advanced_ch09_10.json',
];

function normalizeAnswer(answer) {
  return String(answer || '')
    .split(/[,，\s]+/)
    .map((a) => a.trim().toUpperCase())
    .filter(Boolean)
    .sort()
    .join(',');
}

function importAdvanced({ quiet = false } = {}) {
  const allQuestions = [];
  const seenCodes = new Set();

  for (const file of FILES) {
    const fullPath = resolveAdvancedFile(file);
    if (!fullPath) {
      if (!quiet) console.warn(`[Import Advanced] Skip missing file: ${file}`);
      continue;
    }
    const items = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    if (!Array.isArray(items)) {
      throw new Error(`${file} is not an array`);
    }
    for (const q of items) {
      if (!q.question_code || !q.chapter || !q.type || !q.question || !q.options || !q.answer) {
        throw new Error(`Invalid question in ${file}: ${JSON.stringify(q).slice(0, 120)}`);
      }
      if (seenCodes.has(q.question_code)) {
        throw new Error(`Duplicate question_code: ${q.question_code}`);
      }
      seenCodes.add(q.question_code);
      allQuestions.push(q);
    }
  }

  if (allQuestions.length === 0) {
    return 0;
  }

  const upsert = db.prepare(`
    INSERT INTO questions (
      question_code, chapter_id, section, key_point, type, style, source,
      difficulty, question, options_json, answer, explanation, is_featured, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, datetime('now', 'localtime'))
    ON CONFLICT(question_code) DO UPDATE SET
      chapter_id = excluded.chapter_id,
      section = excluded.section,
      key_point = excluded.key_point,
      type = excluded.type,
      style = excluded.style,
      source = excluded.source,
      difficulty = excluded.difficulty,
      question = excluded.question,
      options_json = excluded.options_json,
      answer = excluded.answer,
      explanation = excluded.explanation,
      updated_at = datetime('now', 'localtime')
  `);

  db.exec('BEGIN');
  try {
    for (const q of allQuestions) {
      upsert.run(
        q.question_code.trim().toUpperCase(),
        Number(q.chapter),
        q.section || '',
        q.keyPoint || q.key_point || '',
        q.type,
        q.style || 'advanced_case',
        'advanced_v1',
        Number(q.difficulty) || 3,
        q.question.trim(),
        JSON.stringify(q.options),
        normalizeAnswer(q.answer),
        q.explanation || ''
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  if (!quiet) {
    const perChapter = db.prepare(`
      SELECT chapter_id, COUNT(*) AS cnt,
             SUM(CASE WHEN type = 'single' THEN 1 ELSE 0 END) AS single_cnt,
             SUM(CASE WHEN type = 'multiple' THEN 1 ELSE 0 END) AS multi_cnt
      FROM questions
      WHERE source = 'advanced_v1'
      GROUP BY chapter_id
      ORDER BY chapter_id ASC
    `).all();
    console.log(`[Import Advanced] Successfully upserted ${allQuestions.length} advanced questions.`);
    console.table(perChapter);
  }

  return allQuestions.length;
}

if (require.main === module) {
  importAdvanced();
}

module.exports = { importAdvanced };
