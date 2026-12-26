const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { db, DB_PATH, getSetting, setSetting } = require('./db');
const { ensureSeeded } = require('./seed');
const { modes, full } = require('./exam');
const { lessonUrl } = require('./course');

ensureSeeded();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

function normalizeAnswer(answer) {
  if (Array.isArray(answer)) {
    return answer.map((a) => String(a).trim().toUpperCase()).filter(Boolean).sort().join(',');
  }
  return String(answer || '')
    .split(/[,，\s]+/)
    .map((a) => a.trim().toUpperCase())
    .filter(Boolean)
    .sort()
    .join(',');
}

function hydrateQuestion(row) {
  if (!row) return null;
  let options = {};
  try {
    options = JSON.parse(row.options_json || '{}');
  } catch {
    options = {};
  }
  return {
    id: row.id,
    questionCode: row.question_code,
    chapterId: row.chapter_id,
    chapterCode: row.chapter_code || `CH${String(row.chapter_id).padStart(2, '0')}`,
    chapterTitle: row.chapter_title || '',
    chapterWeight: row.official_weight || 0,
    courseUrl: lessonUrl(row.chapter_id, row.section, row.course_url || ''),
    section: row.section || '',
    keyPoint: row.key_point || '',
    type: row.type,
    style: row.style || 'concept',
    source: row.source || 'curated_v1',
    difficulty: row.difficulty || 2,
    question: row.question,
    options,
    answer: row.answer,
    explanation: row.explanation || '',
    isFeatured: Boolean(row.is_featured),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    progress: {
      attempts: row.attempts || 0,
      correctCount: row.correct_count || 0,
      wrongCount: row.wrong_count || 0,
      inWrongBook: Boolean(row.in_wrong_book),
      consecutiveCorrectInWrong: row.consecutive_correct_in_wrong || 0,
      removedFromWrongCount: row.removed_from_wrong_count || 0,
      isStarred: Boolean(row.is_starred),
      lastUserAnswer: row.last_user_answer || '',
      lastIsCorrect: Boolean(row.last_is_correct),
      lastAnsweredAt: row.last_answered_at || '',
    },
  };
}

// Pre-1.2 databases may retain retired questions referenced by past exams.
const ARCHIVED = "(q.source = 'advanced_v1' AND q.chapter_id < 6)";
const QUESTION_SELECT = `
  SELECT
    q.*,
    c.code AS chapter_code,
    c.title AS chapter_title,
    c.official_weight,
    c.course_url,
    COALESCE(p.attempts, 0) AS attempts,
    COALESCE(p.correct_count, 0) AS correct_count,
    COALESCE(p.wrong_count, 0) AS wrong_count,
    COALESCE(p.in_wrong_book, 0) AS in_wrong_book,
    COALESCE(p.consecutive_correct_in_wrong, 0) AS consecutive_correct_in_wrong,
    COALESCE(p.removed_from_wrong_count, 0) AS removed_from_wrong_count,
    COALESCE(p.is_starred, 0) AS is_starred,
    COALESCE(p.last_user_answer, '') AS last_user_answer,
    COALESCE(p.last_is_correct, 0) AS last_is_correct,
    COALESCE(p.last_answered_at, '') AS last_answered_at
  FROM questions q
  JOIN chapters c ON c.id = q.chapter_id
  LEFT JOIN question_progress p ON p.question_id = q.id
`;

function recordAttempt(questionId, userAnswer, isCorrect) {
  const threshold = Math.max(1, parseInt(getSetting('wrong_remove_threshold', '2'), 10) || 2);
  const existing = db.prepare('SELECT * FROM question_progress WHERE question_id = ?').get(questionId);

  let attempts = (existing?.attempts || 0) + 1;
  let correctCount = (existing?.correct_count || 0) + (isCorrect ? 1 : 0);
  let wrongCount = (existing?.wrong_count || 0) + (isCorrect ? 0 : 1);
  let inWrongBook = existing?.in_wrong_book ? 1 : 0;
  let consecutiveCorrect = existing?.consecutive_correct_in_wrong || 0;
  let removedFromWrongCount = existing?.removed_from_wrong_count || 0;
  let removedNow = false;

  if (!isCorrect) {
    inWrongBook = 1;
    consecutiveCorrect = 0;
  } else if (inWrongBook === 1) {
    consecutiveCorrect += 1;
    if (consecutiveCorrect >= threshold) {
      inWrongBook = 0;
      consecutiveCorrect = 0;
      removedFromWrongCount += 1;
      removedNow = true;
    }
  }

  db.prepare(`
    INSERT INTO question_progress (
      question_id, attempts, correct_count, wrong_count,
      in_wrong_book, consecutive_correct_in_wrong, removed_from_wrong_count,
      is_starred, last_user_answer, last_is_correct, last_answered_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, 0), ?, ?, datetime('now', 'localtime'))
    ON CONFLICT(question_id) DO UPDATE SET
      attempts = excluded.attempts,
      correct_count = excluded.correct_count,
      wrong_count = excluded.wrong_count,
      in_wrong_book = excluded.in_wrong_book,
      consecutive_correct_in_wrong = excluded.consecutive_correct_in_wrong,
      removed_from_wrong_count = excluded.removed_from_wrong_count,
      last_user_answer = excluded.last_user_answer,
      last_is_correct = excluded.last_is_correct,
      last_answered_at = excluded.last_answered_at
  `).run(
    questionId,
    attempts,
    correctCount,
    wrongCount,
    inWrongBook,
    consecutiveCorrect,
    removedFromWrongCount,
    existing?.is_starred || 0,
    userAnswer,
    isCorrect ? 1 : 0
  );

  return {
    attempts,
    correctCount,
    wrongCount,
    inWrongBook: Boolean(inWrongBook),
    consecutiveCorrectInWrong: consecutiveCorrect,
    removedFromWrongCount,
    removedFromWrongBook: removedNow,
    wrongRemoveThreshold: threshold,
  };
}

// ==================== API ROUTES ====================

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, dbPath: DB_PATH });
});

app.get('/api/settings', (_req, res) => {
  res.json({
    wrongRemoveThreshold: parseInt(getSetting('wrong_remove_threshold', '2'), 10) || 2,
  });
});

app.put('/api/settings', (req, res) => {
  const threshold = parseInt(req.body.wrongRemoveThreshold, 10);
  if (Number.isNaN(threshold) || threshold < 1 || threshold > 10) {
    return res.status(400).json({ error: '错题移除连续答对次数需在 1~10 之间' });
  }
  setSetting('wrong_remove_threshold', threshold);
  // Immediately graduate any wrong-book items that already meet the new threshold
  const autoGraduated = db
    .prepare(`
      UPDATE question_progress
      SET in_wrong_book = 0,
          consecutive_correct_in_wrong = 0,
          removed_from_wrong_count = removed_from_wrong_count + 1
      WHERE in_wrong_book = 1 AND consecutive_correct_in_wrong >= ?
    `)
    .run(threshold);
  res.json({
    wrongRemoveThreshold: threshold,
    autoRemovedCount: autoGraduated.changes || 0,
  });
});

app.get('/api/overview', (_req, res) => {
  const stats = db.prepare(`
    SELECT
      COUNT(q.id) AS total_questions,
      SUM(CASE WHEN q.source != 'advanced_v1' THEN 1 ELSE 0 END) AS standard_questions,
      SUM(CASE WHEN q.source = 'advanced_v1' THEN 1 ELSE 0 END) AS advanced_questions,
      SUM(CASE WHEN q.type = 'single' THEN 1 ELSE 0 END) AS single_count,
      SUM(CASE WHEN q.type = 'multiple' THEN 1 ELSE 0 END) AS multiple_count,
      SUM(CASE WHEN q.source = 'official_mock' THEN 1 ELSE 0 END) AS official_count,
      SUM(CASE WHEN COALESCE(p.attempts, 0) > 0 THEN 1 ELSE 0 END) AS answered_questions,
      SUM(CASE WHEN COALESCE(p.attempts, 0) > 0 AND p.last_is_correct = 1 THEN 1 ELSE 0 END) AS last_correct_questions,
      SUM(CASE WHEN COALESCE(p.in_wrong_book, 0) = 1 THEN 1 ELSE 0 END) AS wrong_book_count,
      SUM(COALESCE(p.removed_from_wrong_count, 0)) AS mastered_wrong_count,
      SUM(CASE WHEN COALESCE(p.is_starred, 0) = 1 THEN 1 ELSE 0 END) AS starred_count,
      SUM(COALESCE(p.attempts, 0)) AS total_attempts,
      SUM(COALESCE(p.correct_count, 0)) AS total_correct_attempts
    FROM questions q
    LEFT JOIN question_progress p ON p.question_id = q.id
    WHERE NOT ${ARCHIVED}
  `).get();

  const chapters = db.prepare(`
    SELECT
      c.id, c.code, c.title, c.official_weight, c.course_url, c.summary,
      COUNT(q.id) AS total_questions,
      SUM(CASE WHEN q.source != 'advanced_v1' THEN 1 ELSE 0 END) AS standard_questions,
      SUM(CASE WHEN q.source = 'advanced_v1' THEN 1 ELSE 0 END) AS advanced_questions,
      SUM(CASE WHEN q.type = 'single' THEN 1 ELSE 0 END) AS single_count,
      SUM(CASE WHEN q.type = 'multiple' THEN 1 ELSE 0 END) AS multiple_count,
      SUM(CASE WHEN COALESCE(p.attempts, 0) > 0 THEN 1 ELSE 0 END) AS answered_count,
      SUM(CASE WHEN COALESCE(p.attempts, 0) > 0 AND p.last_is_correct = 1 THEN 1 ELSE 0 END) AS correct_count,
      SUM(CASE WHEN COALESCE(p.in_wrong_book, 0) = 1 THEN 1 ELSE 0 END) AS wrong_count
    FROM chapters c
    LEFT JOIN questions q ON q.chapter_id = c.id AND NOT ${ARCHIVED}
    LEFT JOIN question_progress p ON p.question_id = q.id
    GROUP BY c.id
    ORDER BY c.id ASC
  `).all();

  const recentExams = db.prepare(`
    SELECT id, mode, paper_id, title, total_questions, correct_count, score, total_score, passed, duration_seconds, created_at
    FROM exam_sessions
    ORDER BY id DESC
    LIMIT 8
  `).all();

  res.json({
    stats: {
      totalQuestions: stats.total_questions || 0,
      singleCount: stats.single_count || 0,
      multipleCount: stats.multiple_count || 0,
      officialCount: stats.official_count || 0,
      answeredQuestions: stats.answered_questions || 0,
      lastCorrectQuestions: stats.last_correct_questions || 0,
      wrongBookCount: stats.wrong_book_count || 0,
      masteredWrongCount: stats.mastered_wrong_count || 0,
      starredCount: stats.starred_count || 0,
      accuracy:
        stats.total_attempts > 0
          ? Math.round((stats.total_correct_attempts / stats.total_attempts) * 100)
          : 0,
    },
    settings: {
      wrongRemoveThreshold: parseInt(getSetting('wrong_remove_threshold', '2'), 10) || 2,
    },
    chapters: chapters.map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      officialWeight: c.official_weight,
      courseUrl: c.course_url,
      summary: c.summary,
      totalQuestions: c.total_questions || 0,
      standardQuestions: c.standard_questions || 0,
      advancedQuestions: c.advanced_questions || 0,
      singleCount: c.single_count || 0,
      multipleCount: c.multiple_count || 0,
      answeredCount: c.answered_count || 0,
      correctCount: c.correct_count || 0,
      wrongCount: c.wrong_count || 0,
      accuracy:
        c.answered_count > 0 ? Math.round((c.correct_count / c.answered_count) * 100) : 0,
    })),
    recentExams,
  });
});

app.get('/api/chapters', (_req, res) => {
  const chapters = db.prepare(`
    SELECT
      c.id, c.code, c.title, c.official_weight, c.course_url, c.summary,
      COUNT(q.id) AS total_questions,
      SUM(CASE WHEN q.source != 'advanced_v1' THEN 1 ELSE 0 END) AS standard_questions,
      SUM(CASE WHEN q.source = 'advanced_v1' THEN 1 ELSE 0 END) AS advanced_questions,
      SUM(CASE WHEN q.type = 'single' THEN 1 ELSE 0 END) AS single_count,
      SUM(CASE WHEN q.type = 'multiple' THEN 1 ELSE 0 END) AS multiple_count,
      SUM(CASE WHEN COALESCE(p.attempts, 0) > 0 THEN 1 ELSE 0 END) AS answered_count,
      SUM(CASE WHEN COALESCE(p.in_wrong_book, 0) = 1 THEN 1 ELSE 0 END) AS wrong_count
    FROM chapters c
    LEFT JOIN questions q ON q.chapter_id = c.id AND NOT ${ARCHIVED}
    LEFT JOIN question_progress p ON p.question_id = q.id
    GROUP BY c.id
    ORDER BY c.id ASC
  `).all();
  res.json(chapters);
});

app.get('/api/knowledge', (_req, res) => {
  const rows = db.prepare(`
    SELECT
      c.id, c.code, c.title, c.official_weight, c.course_url, c.summary,
      c.notes_md, c.full_content_md,
      COUNT(q.id) AS total_questions,
      SUM(CASE WHEN COALESCE(p.in_wrong_book, 0) = 1 THEN 1 ELSE 0 END) AS wrong_count
    FROM chapters c
    LEFT JOIN questions q ON q.chapter_id = c.id AND NOT ${ARCHIVED}
    LEFT JOIN question_progress p ON p.question_id = q.id
    GROUP BY c.id
    ORDER BY c.id ASC
  `).all();

  // Also attach distinct key points from questions for each chapter
  const kpRows = db.prepare(`
    SELECT DISTINCT chapter_id, section, key_point, source = 'advanced_v1' AS advanced
    FROM questions q
    WHERE key_point != '' AND NOT ${ARCHIVED}
    ORDER BY chapter_id ASC, section ASC
  `).all();
  const kpByChapter = {};
  for (const r of kpRows) {
    if (!kpByChapter[r.chapter_id]) kpByChapter[r.chapter_id] = [];
    kpByChapter[r.chapter_id].push({ section: r.section, keyPoint: r.key_point, advanced: Boolean(r.advanced) });
  }

  res.json(
    rows.map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      officialWeight: c.official_weight,
      courseUrl: c.course_url,
      summary: c.summary,
      notesMd: c.notes_md || '',
      fullContentMd: c.full_content_md || '',
      totalQuestions: c.total_questions || 0,
      wrongCount: c.wrong_count || 0,
      keyPoints: kpByChapter[c.id] || [],
    }))
  );
});

app.get('/api/questions', (req, res) => {
  const {
    chapter,
    type,
    source,
    tier,
    difficulty,
    search,
    onlyWrong,
    onlyStarred,
    onlyUnanswered,
    shuffle,
    limit,
  } = req.query;

  const where = [];
  const params = [];

  if (chapter && chapter !== 'all') {
    where.push('q.chapter_id = ?');
    params.push(parseInt(chapter, 10));
  }
  if (type && (type === 'single' || type === 'multiple')) {
    where.push('q.type = ?');
    params.push(type);
  }
  if (tier === 'advanced') {
    where.push("q.source = 'advanced_v1' AND q.chapter_id >= 6");
  } else if (tier === 'standard') {
    where.push("q.source != 'advanced_v1'");
  }
  where.push(source === 'archived' ? ARCHIVED : `NOT ${ARCHIVED}`);
  if (source && source !== 'all' && source !== 'archived') {
    where.push('q.source = ?');
    params.push(source);
  }
  if (difficulty && difficulty !== 'all') {
    where.push('q.difficulty = ?');
    params.push(parseInt(difficulty, 10));
  }
  if (onlyWrong === 'true' || onlyWrong === '1') {
    where.push('COALESCE(p.in_wrong_book, 0) = 1');
  }
  if (onlyStarred === 'true' || onlyStarred === '1') {
    where.push('COALESCE(p.is_starred, 0) = 1');
  }
  if (onlyUnanswered === 'true' || onlyUnanswered === '1') {
    where.push('COALESCE(p.attempts, 0) = 0');
  }
  if (search && search.trim()) {
    const term = search.trim();
    const aliases = new Set([term, term.replace(/codebuddy/ig, 'WorkBuddy Code'), term.replace(/workbuddy code/ig, 'CodeBuddy')]);
    const fields = ['question', 'question_code', 'section', 'key_point', 'explanation', 'options_json'];
    const clauses = [];
    for (const alias of aliases) {
      for (const field of fields) {
        clauses.push(`instr(lower(q.${field}), lower(?)) > 0`);
        params.push(alias);
      }
    }
    where.push('(' + clauses.join(' OR ') + ')');
  }

  let sql = QUESTION_SELECT;
  if (where.length > 0) {
    sql += ' WHERE ' + where.join(' AND ');
  }
  sql += shuffle === 'true' ? ' ORDER BY RANDOM()' : ' ORDER BY q.chapter_id ASC, q.id ASC';
  if (limit && parseInt(limit, 10) > 0) {
    sql += ` LIMIT ${parseInt(limit, 10)}`;
  }

  const rows = db.prepare(sql).all(...params);
  res.json({
    total: rows.length,
    questions: rows.map(hydrateQuestion),
  });
});

app.post('/api/questions', (req, res) => {
  const {
    questionCode,
    chapterId,
    section = '',
    keyPoint = '',
    type,
    style = 'custom',
    source = 'custom',
    difficulty = 2,
    question,
    options,
    answer,
    explanation = '',
  } = req.body;

  if (!chapterId || !type || !question || !options || !answer) {
    return res.status(400).json({ error: '缺少必填字段（章节、题型、题干、选项、正确答案）' });
  }
  if (!['single', 'multiple'].includes(type)) {
    return res.status(400).json({ error: '题型必须为 single 或 multiple' });
  }

  let code = (questionCode || '').trim().toUpperCase();
  if (!code) {
    const prefix = `CH${String(chapterId).padStart(2, '0')}`;
    const existing = db
      .prepare('SELECT question_code FROM questions WHERE chapter_id = ?')
      .all(chapterId);
    let maxNum = 0;
    for (const r of existing) {
      const m = r.question_code.match(/-(\d+)$/);
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
    }
    code = `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
  }

  const normAns = normalizeAnswer(answer);
  try {
    const info = db
      .prepare(`
        INSERT INTO questions (
          question_code, chapter_id, section, key_point, type, style, source,
          difficulty, question, options_json, answer, explanation
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        code,
        parseInt(chapterId, 10),
        section.trim(),
        keyPoint.trim(),
        type,
        style,
        source,
        parseInt(difficulty, 10) || 2,
        question.trim(),
        JSON.stringify(options),
        normAns,
        explanation.trim()
      );
    const created = db.prepare(`${QUESTION_SELECT} WHERE q.id = ?`).get(info.lastInsertRowid);
    res.status(201).json(hydrateQuestion(created));
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: `题目标识 ${code} 已存在，请更换唯一标识` });
    }
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/questions/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const existing = db.prepare('SELECT * FROM questions WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: '题目不存在' });

  const {
    questionCode = existing.question_code,
    chapterId = existing.chapter_id,
    section = existing.section,
    keyPoint = existing.key_point,
    type = existing.type,
    difficulty = existing.difficulty,
    question = existing.question,
    options,
    answer = existing.answer,
    explanation = existing.explanation,
  } = req.body;

  try {
    db.prepare(`
      UPDATE questions SET
        question_code = ?, chapter_id = ?, section = ?, key_point = ?,
        type = ?, difficulty = ?, question = ?, options_json = ?,
        answer = ?, explanation = ?, updated_at = datetime('now', 'localtime')
      WHERE id = ?
    `).run(
      String(questionCode).trim().toUpperCase(),
      parseInt(chapterId, 10),
      String(section).trim(),
      String(keyPoint).trim(),
      type,
      parseInt(difficulty, 10) || 2,
      String(question).trim(),
      options ? JSON.stringify(options) : existing.options_json,
      normalizeAnswer(answer),
      String(explanation).trim(),
      id
    );
    const updated = db.prepare(`${QUESTION_SELECT} WHERE q.id = ?`).get(id);
    res.json(hydrateQuestion(updated));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/questions/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const info = db.prepare('DELETE FROM questions WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: '题目不存在' });
  res.json({ deleted: true, id });
});

app.post('/api/questions/import', (req, res) => {
  const items = Array.isArray(req.body) ? req.body : req.body.questions;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: '请提供包含题目对象的 JSON 数组' });
  }

  let added = 0;
  let updated = 0;
  const errors = [];

  const upsert = db.prepare(`
    INSERT INTO questions (
      question_code, chapter_id, section, key_point, type, style, source,
      difficulty, question, options_json, answer, explanation, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime'))
    ON CONFLICT(question_code) DO UPDATE SET
      chapter_id = excluded.chapter_id,
      section = excluded.section,
      key_point = excluded.key_point,
      type = excluded.type,
      question = excluded.question,
      options_json = excluded.options_json,
      answer = excluded.answer,
      explanation = excluded.explanation,
      updated_at = datetime('now', 'localtime')
  `);

  items.forEach((item, idx) => {
    try {
      const ch = parseInt(item.chapterId || item.chapter, 10);
      if (!ch || ch < 1 || ch > 10) throw new Error('chapter 需在 1~10 之间');
      const code = String(item.questionCode || item.question_code || item.id || `IMP-${Date.now()}-${idx}`)
        .trim()
        .toUpperCase();
      const existed = db.prepare('SELECT id FROM questions WHERE question_code = ?').get(code);
      upsert.run(
        code,
        ch,
        item.section || '',
        item.keyPoint || item.key_point || '',
        item.type === 'multiple' ? 'multiple' : 'single',
        item.style || 'custom',
        item.source || 'custom',
        parseInt(item.difficulty, 10) || 2,
        String(item.question || '').trim(),
        JSON.stringify(item.options || {}),
        normalizeAnswer(item.answer),
        String(item.explanation || '').trim()
      );
      if (existed) updated++;
      else added++;
    } catch (e) {
      errors.push(`第 ${idx + 1} 题失败: ${e.message}`);
    }
  });

  res.json({ added, updated, errors });
});

app.post('/api/practice/answer', (req, res) => {
  const { questionId, userAnswer } = req.body;
  const q = db.prepare('SELECT id, answer, explanation FROM questions WHERE id = ?').get(questionId);
  if (!q) return res.status(404).json({ error: '题目不存在' });

  const normUser = normalizeAnswer(userAnswer);
  const normCorrect = normalizeAnswer(q.answer);
  const isCorrect = normUser === normCorrect;

  const progress = recordAttempt(q.id, normUser, isCorrect);
  res.json({
    questionId: q.id,
    userAnswer: normUser,
    correctAnswer: normCorrect,
    isCorrect,
    explanation: q.explanation,
    progress,
  });
});

app.post('/api/questions/:id/star', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const existing = db.prepare('SELECT is_starred FROM question_progress WHERE question_id = ?').get(id);
  const nextStar = existing?.is_starred ? 0 : 1;

  db.prepare(`
    INSERT INTO question_progress (question_id, is_starred) VALUES (?, ?)
    ON CONFLICT(question_id) DO UPDATE SET is_starred = excluded.is_starred
  `).run(id, nextStar);

  res.json({ questionId: id, isStarred: Boolean(nextStar) });
});

app.post('/api/wrong-book/:id/remove', (req, res) => {
  const id = parseInt(req.params.id, 10);
  db.prepare(`
    UPDATE question_progress
    SET in_wrong_book = 0, consecutive_correct_in_wrong = 0, removed_from_wrong_count = removed_from_wrong_count + 1
    WHERE question_id = ?
  `).run(id);
  res.json({ questionId: id, inWrongBook: false });
});

// ==================== 10 CURATED PAPERS & MOCK EXAMS ====================

app.get('/api/papers', (_req, res) => {
  const papers = db.prepare(`
    SELECT
      p.*,
      COUNT(pq.question_id) AS question_count,
      SUM(CASE WHEN q.type = 'single' THEN 1 ELSE 0 END) AS single_count,
      SUM(CASE WHEN q.type = 'multiple' THEN 1 ELSE 0 END) AS multiple_count,
      (SELECT MAX(score) FROM exam_sessions es WHERE es.paper_id = p.id) AS best_score,
      (SELECT COUNT(*) FROM exam_sessions es WHERE es.paper_id = p.id) AS attempt_count,
      (SELECT MAX(passed) FROM exam_sessions es WHERE es.paper_id = p.id) AS ever_passed
    FROM curated_papers p
    LEFT JOIN curated_paper_questions pq ON pq.paper_id = p.id
    LEFT JOIN questions q ON q.id = pq.question_id
    GROUP BY p.id
    ORDER BY p.id ASC
  `).all();

  res.json(
    papers.map((p) => ({
      id: p.id,
      code: p.code,
      title: p.title,
      subtitle: p.subtitle,
      description: p.description,
      durationMinutes: p.duration_minutes,
      passScore: p.pass_score,
      totalScore: p.total_score,
      questionCount: p.question_count || 0,
      singleCount: p.single_count || 0,
      multipleCount: p.multiple_count || 0,
      bestScore: p.best_score,
      attemptCount: p.attempt_count || 0,
      everPassed: Boolean(p.ever_passed),
    }))
  );
});

app.get('/api/papers/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const paper = db.prepare('SELECT * FROM curated_papers WHERE id = ?').get(id);
  if (!paper) return res.status(404).json({ error: '套卷不存在' });

  const rows = db.prepare(`
    ${QUESTION_SELECT}
    JOIN curated_paper_questions pq ON pq.question_id = q.id
    WHERE pq.paper_id = ?
    ORDER BY pq.sort_order ASC
  `).all(id);

  if (rows.length !== full.questionCount || rows.filter(q => q.type === 'single').length !== full.singleCount) {
    return res.status(409).json({ error: '本套卷题目缺失或题型已被修改，请检查本地题库或选择随机组卷。' });
  }

  res.json({
    paper: {
      id: paper.id,
      code: paper.code,
      title: paper.title,
      subtitle: paper.subtitle,
      description: paper.description,
      durationMinutes: paper.duration_minutes,
      passScore: paper.pass_score,
      totalScore: paper.total_score,
    },
    questions: rows.map(hydrateQuestion),
  });
});

app.post('/api/exams/generate', (req, res) => {
  const mode = req.body.mode || 'standard_60';
  if (!Object.hasOwn(modes, mode)) return res.status(400).json({ error: '不支持的试卷类型' });
  const { quota: plan, source, ...paper } = modes[mode];
  const quota = typeof plan === 'function' ? plan() : plan;
  // Older releases included retired CH01–05 advanced questions. Keep them for history only.
  const sourceFilter = source ? 'AND q.source = ?' : `AND NOT ${ARCHIVED}`;
  const pick = db.prepare(`${QUESTION_SELECT}
    WHERE q.chapter_id = ? AND q.type = ? ${sourceFilter} ORDER BY RANDOM() LIMIT ?`);
  const questions = [];
  for (const type of ['single', 'multiple']) {
    for (const [chapter, needed] of Object.entries(quota)) {
      const count = needed[type];
      if (!count) continue;
      const rows = pick.all(Number(chapter), type, ...(source ? [source] : []), count);
      if (rows.length < count) {
        return res.status(409).json({ error: `第 ${chapter} 章${type === 'single' ? '单选' : '多选'}题不足，无法生成完整试卷，请检查本地题库。` });
      }
      questions.push(...rows.map(hydrateQuestion));
    }
  }
  res.json({ paper: { id: null, ...paper, passScore: 70, totalScore: 100 }, questions });
});

app.post('/api/exams/submit', (req, res) => {
  const {
    mode = 'curated_paper',
    paperId = null,
    title = '模拟考试',
    answers = [],
    durationSeconds = 0,
  } = req.body;

  if (mode !== 'curated_paper' && !Object.hasOwn(modes, mode)) {
    return res.status(400).json({ error: '不支持的试卷类型' });
  }
  const config = mode === 'curated_paper' ? full : modes[mode];
  const { singlePoints, multiplePoints, questionCount: expected } = config;
  if (!Array.isArray(answers) || answers.length !== expected) {
    return res.status(400).json({ error: `需要提交整卷 ${expected} 题，未答题请保留空答案。` });
  }
  const lookup = db.prepare(`${QUESTION_SELECT} WHERE q.id = ? AND NOT ${ARCHIVED}`);
  const submitted = answers.map(item => lookup.get(Number(item?.questionId)));
  if (submitted.some(q => !q) || new Set(submitted.map(q => q.id)).size !== expected ||
      submitted.filter(q => q.type === 'single').length !== config.singleCount ||
      (config.source && submitted.some(q => q.source !== config.source))) {
    return res.status(409).json({ error: '试卷题目缺失、重复或题型不符，请检查本地题库。' });
  }

  if (mode === 'curated_paper') {
    const ids = new Set(db.prepare('SELECT question_id FROM curated_paper_questions WHERE paper_id = ?')
      .all(paperId).map(row => row.question_id));
    if (ids.size !== expected || submitted.some(q => !ids.has(q.id))) {
      return res.status(409).json({ error: '试卷内容已变更，请重新打开套卷。' });
    }
  } else if (paperId != null) {
    return res.status(400).json({ error: '随机组卷无需指定套卷编号。' });
  }

  let singleCount = 0;
  let multipleCount = 0;
  let correctCount = 0;
  let score = 0;
  let totalScore = 0;
  const chapterBreakdown = {};
  const details = [];

  for (const [i, item] of answers.entries()) {
    const q = submitted[i];

    const pts = q.type === 'single' ? Number(singlePoints) : Number(multiplePoints);
    if (q.type === 'single') singleCount++;
    else multipleCount++;
    totalScore += pts;

    const normUser = normalizeAnswer(item.userAnswer);
    const normCorrect = normalizeAnswer(q.answer);
    const isCorrect = normUser !== '' && normUser === normCorrect;
    const earned = isCorrect ? pts : 0;

    if (isCorrect) correctCount++;
    score += earned;

    if (!chapterBreakdown[q.chapter_id]) {
      chapterBreakdown[q.chapter_id] = {
        chapterId: q.chapter_id,
        chapterTitle: q.chapter_title,
        total: 0,
        correct: 0,
      };
    }
    chapterBreakdown[q.chapter_id].total++;
    if (isCorrect) chapterBreakdown[q.chapter_id].correct++;

    details.push({
      question: hydrateQuestion(q),
      userAnswer: normUser,
      correctAnswer: normCorrect,
      isCorrect,
      earnedScore: earned,
      maxScore: pts,
    });
  }

  const passScore = Math.round(totalScore * 0.7);
  const passed = score >= passScore ? 1 : 0;

  // An unfinished write must not change the wrong book or leave a partial score.
  let sessionInfo;
  let transactionStarted = false;
  try {
    db.exec('BEGIN IMMEDIATE');
    transactionStarted = true;
    sessionInfo = db.prepare(`
      INSERT INTO exam_sessions (
        mode, paper_id, title, total_questions, single_count, multiple_count,
        correct_count, score, total_score, passed, duration_seconds, chapter_breakdown_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      mode,
      paperId || null,
      title,
      details.length,
      singleCount,
      multipleCount,
      correctCount,
      Number(score.toFixed(1)),
      Number(totalScore.toFixed(1)),
      passed,
      durationSeconds,
      JSON.stringify(Object.values(chapterBreakdown).sort((a, b) => a.chapterId - b.chapterId))
    );

    const insertAns = db.prepare(`
      INSERT INTO exam_answers (session_id, question_id, user_answer, correct_answer, is_correct, earned_score)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const d of details) {
      d.progress = recordAttempt(d.question.id, d.userAnswer, d.isCorrect);
      insertAns.run(
        sessionInfo.lastInsertRowid,
        d.question.id,
        d.userAnswer,
        d.correctAnswer,
        d.isCorrect ? 1 : 0,
        d.earnedScore
      );
    }
    db.exec('COMMIT');
  } catch (error) {
    if (transactionStarted) db.exec('ROLLBACK');
    console.error('[Exam] Could not save exam:', error.message);
    return res.status(500).json({ error: '交卷保存失败，本次未记分，请重试。' });
  }

  res.json({
    sessionId: sessionInfo.lastInsertRowid,
    title,
    totalQuestions: details.length,
    singleCount,
    multipleCount,
    correctCount,
    score: Number(score.toFixed(1)),
    totalScore: Number(totalScore.toFixed(1)),
    passScore,
    passed: Boolean(passed),
    durationSeconds,
    chapterBreakdown: Object.values(chapterBreakdown).sort((a, b) => a.chapterId - b.chapterId),
    details,
  });
});

app.get('/api/exams/history', (_req, res) => {
  const rows = db.prepare(`
    SELECT * FROM exam_sessions ORDER BY id DESC LIMIT 500
  `).all();
  res.json(
    rows.map((r) => ({
      ...r,
      passed: Boolean(r.passed),
      chapterBreakdown: JSON.parse(r.chapter_breakdown_json || '[]'),
    }))
  );
});

app.get('/api/exams/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const session = db.prepare('SELECT * FROM exam_sessions WHERE id = ?').get(id);
  if (!session) return res.status(404).json({ error: '考试记录不存在' });

  const ansRows = db.prepare(`
    SELECT ea.*, q.*, c.code AS chapter_code, c.title AS chapter_title, c.official_weight, c.course_url,
           COALESCE(p.attempts, 0) AS attempts, COALESCE(p.correct_count, 0) AS correct_count,
           COALESCE(p.wrong_count, 0) AS wrong_count, COALESCE(p.in_wrong_book, 0) AS in_wrong_book,
           COALESCE(p.consecutive_correct_in_wrong, 0) AS consecutive_correct_in_wrong,
           COALESCE(p.removed_from_wrong_count, 0) AS removed_from_wrong_count,
           COALESCE(p.is_starred, 0) AS is_starred
    FROM exam_answers ea
    JOIN questions q ON q.id = ea.question_id
    JOIN chapters c ON c.id = q.chapter_id
    LEFT JOIN question_progress p ON p.question_id = q.id
    WHERE ea.session_id = ?
    ORDER BY ea.id ASC
  `).all(id);

  res.json({
    session: {
      ...session,
      passed: Boolean(session.passed),
      chapterBreakdown: JSON.parse(session.chapter_breakdown_json || '[]'),
    },
    details: ansRows.map((r) => ({
      question: hydrateQuestion(r.question_snapshot ? { ...r, ...JSON.parse(r.question_snapshot) } : r),
      previousVersion: Boolean(r.question_snapshot),
      userAnswer: r.user_answer,
      correctAnswer: r.correct_answer,
      isCorrect: Boolean(r.is_correct),
      earnedScore: r.earned_score,
    })),
  });
});

// Serve production frontend if built
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

if (require.main === module) app.listen(PORT, () => {
  console.log(`[Server] FDE TCCP Exam API listening on http://localhost:${PORT}`);
  console.log(`[Server] SQLite DB: ${DB_PATH}`);
});

module.exports = app;
