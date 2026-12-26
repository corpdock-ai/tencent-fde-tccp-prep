const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const fs = require('node:fs');

process.env.DB_PATH = ':memory:';
const app = require('../server/index');
const { db } = require('../server/db');
const weights = [11.5, 8.5, 10, 10, 10, 10, 10, 10.5, 10, 9.5];
let server;
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
});
after(() => { server.close(); db.close(); });

async function api(path, body, status = 200) {
  const res = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, body && {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await res.json();
  assert.equal(res.status, status, data.error || path);
  return data;
}

function checkPaper({ paper, questions }, short = false, standard = true) {
  assert.equal(questions.length, short ? 15 : 60);
  assert.equal(new Set(questions.map(q => q.id)).size, questions.length);
  const singles = short ? 10 : 40;
  assert.ok(questions.every((q, i) => q.type === (i < singles ? 'single' : 'multiple')));
  assert.equal(paper.durationMinutes, short ? 30 : 120);
  assert.equal(paper.passScore, 70);
  assert.equal(paper.totalScore, 100);
  if (standard) {
    const totals = Array(10).fill(0);
    for (const q of questions) totals[q.chapterId - 1] += q.type === 'single' ? 1.5 : 2;
    assert.deepEqual(totals, weights);
  }
}

test('615 unique questions, valid options, answers, explanations and section numbers', async () => {
  const { questions } = await api('questions');
  assert.equal(questions.length, 615);
  assert.equal(new Set(questions.map(q => q.question)).size, 615);
  assert.equal(questions.filter(q => q.type === 'single').length, 408);
  const sections = [5,7,5,6,7,6,5,7,5,8];
  const covered = new Set();
  const lessons = new Map();
  for (const q of questions) {
    const code = q.questionCode;
    const section = q.section.split(' ')[0];
    assert.equal(Number(section.split('.')[0]), q.chapterId, code);
    assert.ok(Number(section.split('.')[1]) <= sections[q.chapterId - 1], code);
    for (const ref of q.explanation.matchAll(/(?<![\d.])(10|[1-9])\.(\d+)(?=\s+(?:小结|明确|示例|与|原文))/g)) {
      assert.ok(Number(ref[2]) <= sections[Number(ref[1]) - 1], code + ' ' + ref[0]);
    }
    covered.add(section + ':' + q.type);
    assert.match(q.courseUrl, /^https:\/\/cloud\.tencent\.com\/edu\/learning\/course-4767-\d+-\d+$/);
    if (lessons.has(section)) assert.equal(q.courseUrl, lessons.get(section), code);
    lessons.set(section, q.courseUrl);
    assert.deepEqual(Object.keys(q.options), ['A','B','C','D'], code);
    assert.equal(new Set(Object.values(q.options)).size, 4, code);
    assert.ok(q.question && q.keyPoint && q.explanation && Object.values(q.options).every(x => x.trim()), code);
    const answer = q.answer.split(',');
    assert.equal(new Set(answer).size, answer.length, code);
    assert.ok(answer.every(key => q.options[key]), code);
    assert.equal(answer.length === 1, q.type === 'single', code);
    assert.doesNotMatch(JSON.stringify(q), /CodeBuddy|8–9×|4–4\.5×|本体化稳赢|还原度可达 99%|助理 → 团队/i, code);
  }
  assert.equal(covered.size, 2 * sections.reduce((a,b) => a+b));
  assert.equal(new Set(lessons.values()).size, 61);
  assert.ok(lessons.get('2.7').endsWith('-84814-85835'));
  assert.ok(lessons.get('8.4').endsWith('-84820-84868'));
  const legacy = await api('questions?search=codebuddy');
  assert.ok(legacy.total > 10);
  assert.deepEqual(legacy, await api('questions?search=WorkBuddy%20Code'));
  const sample = await api('questions?source=official_mock');
  assert.equal(sample.total, 15);
  assert.equal(sample.questions.filter(q => q.type === 'multiple').length, 5);
});

test('Chapter notes and reading guides agree with updated product and cost examples', async () => {
  const ch = await api('knowledge');
  assert.deepEqual(ch.map(c => c.officialWeight), weights);
  for (const c of ch) assert.ok(c.notesMd.length > 1000 && c.keyPoints.length);
  assert.match(ch[0].notesMd, /双向交接/);
  assert.match(ch[1].notesMd, /专家 → 助理 → 项目/);
  assert.match(ch[7].notesMd, /4\.9×/);
  assert.ok(ch[7].keyPoints.some(k => k.advanced && k.section.startsWith('8.7')));
  const outline = fs.readFileSync('FDE_TCCP_高频考点总纲.md', 'utf8');
  for (const c of ch) assert.ok(outline.includes(c.notesMd));
  for (const text of [outline, fs.readFileSync('腾讯云FDE_TCCP_核心知识点一本通.md', 'utf8')]) {
    for (const term of ['WorkBuddy Code', 'Agent Harness', 'Claw', '12～14×', '4.9×']) assert.ok(text.includes(term), term);
    assert.doesNotMatch(text, /8–9×|4–4\.5×|本体化稳赢|助理 → 团队/);
  }
});

test('10 full papers match all chapter scores and cover all 415 standard items', async () => {
  const papers = await api('papers');
  assert.equal(papers.length, 10);
  const covered = new Set();
  for (const p of papers) {
    const data = await api('papers/' + p.id);
    checkPaper(data);
    if (p.code === 'PAPER-01') assert.equal(data.questions.filter(q => q.source === 'official_mock').length, 15);
    for (const q of data.questions) {
      assert.notEqual(q.source, 'advanced_v1');
      covered.add(q.id);
    }
  }
  assert.equal(covered.size, 415);
});

test('Random, advanced, quick and revision exams plus scoring and history', async () => {
  for (const mode of ['standard_60', 'advanced_ch06_10', 'quick_15', 'revision_202612']) {
    const data = await api('exams/generate', { mode });
    const short = data.paper.durationMinutes === 30;
    checkPaper(data, short, mode === 'standard_60');
    if (mode === 'advanced_ch06_10') assert.ok(data.questions.every(q => q.source === 'advanced_v1' && q.chapterId >= 6));
    if (mode === 'revision_202612') assert.ok(data.questions.every(q => q.source === mode));
    const answers = data.questions.map(q => ({ questionId: q.id, userAnswer: q.answer.split(',').reverse() }));
    const result = await api('exams/submit', { mode, answers, singlePoints: 100, multiplePoints: 100 });
    assert.equal(result.score, 100);
    assert.equal(result.passed, true);
    const history = await api('exams/' + result.sessionId);
    assert.equal(history.session.mode, mode);
    assert.equal(history.details.length, answers.length);
    assert.equal(history.details.at(-1).earnedScore, short ? 8 : 2);
    assert.deepEqual(history.details.map(d => d.question.id), answers.map(a => a.questionId));
  }
});

test('Quick exams sample five distinct multiple-choice chapters across the whole syllabus', async (t) => {
  const seen = new Set();
  for (const value of [0, 0.999]) {
    const rng = t.mock.method(Math, 'random', () => value);
    const data = await api('exams/generate', { mode: 'quick_15' });
    rng.mock.restore();
    checkPaper(data, true, false);
    const chapters = type => new Set(data.questions.filter(q => q.type === type).map(q => q.chapterId));
    assert.equal(chapters('single').size, 10);
    const multi = chapters('multiple');
    assert.equal(multi.size, 5);
    for (const id of multi) seen.add(id);
  }
  assert.equal(seen.size, 10);
});

test('Passing boundary, missing/extra choices, blank answers and invalid submissions', async () => {
  const { questions } = await api('papers/1');
  const answers = questions.map((q, i) => ({ questionId: q.id, userAnswer: i < 45 ? q.answer : '' }));
  const missed = answers[45];
  missed.userAnswer = questions[45].answer[0];
  const extra = questions.findIndex((q, i) => i > 45 && q.answer.length < 7);
  assert.ok(extra > 45);
  answers[extra].userAnswer = 'A,B,C,D';
  const result = await api('exams/submit', { answers, paperId: 1 });
  assert.equal(result.score, 70);
  assert.ok(result.passed);
  for (const d of result.details.slice(45)) assert.equal(d.earnedScore, 0);
  const wrong = await api('questions?onlyWrong=1');
  assert.ok(wrong.questions.some(q => q.id === missed.questionId));
  answers[0].userAnswer = '';
  const fail = await api('exams/submit', { answers, paperId: 1 });
  assert.equal(fail.score, 68.5);
  assert.equal(fail.passed, false);
  const count = (await api('exams/history')).length;
  await api('exams/submit', { answers: answers.slice(1) }, 400);
  await api('exams/submit', { answers: answers.map(() => answers[0]) }, 409);
  assert.equal((await api('exams/history')).length, count);
});

test('Shuffled answer keys round-trip for every item', async () => {
  const { shuffleQuestionOptions, toOriginalAnswer } = await import('../client/src/utils/shuffleOptions.js');
  for (const q of (await api('questions')).questions) {
    const shuffled = shuffleQuestionOptions(q);
    assert.equal(toOriginalAnswer(shuffled, shuffled.answer), q.answer);
    assert.deepEqual(shuffled.answer.split(',').map(k => shuffled.options[k]).sort(),
      q.answer.split(',').map(k => q.options[k]).sort());
  }
});

test('Reject incomplete papers and mismatched sources before grading', async () => {
  const { questions } = await api('papers/1');
  const answers = questions.map(q => ({ questionId: q.id, userAnswer: q.answer }));
  await api('exams/submit', { paperId: 2, answers }, 409);
  const mixed = [...answers.slice(0, 10), ...answers.slice(40, 45)];
  await api('exams/submit', { mode: 'revision_202612', answers: mixed }, 409);
  db.exec('SAVEPOINT incomplete');
  try {
    db.prepare("DELETE FROM questions WHERE id = ? OR source = 'revision_202612'").run(questions[0].id);
    await api('papers/1', undefined, 409);
    await api('exams/generate', { mode: 'revision_202612' }, 409);
    await api('exams/submit', { paperId: 1, answers }, 409);
  } finally {
    db.exec('ROLLBACK TO incomplete; RELEASE incomplete');
  }
});

test('A failure writing an answer rolls back the session and all progress', async () => {
  const mode = 'revision_202612';
  const { questions } = await api('exams/generate', { mode });
  const answers = questions.map(q => ({ questionId: q.id, userAnswer: '' }));
  const progress = () => db.prepare('SELECT * FROM question_progress ORDER BY question_id').all();
  const before = progress();
  const history = await api('exams/history');
  db.exec(`CREATE TEMP TRIGGER fail_answer BEFORE INSERT ON exam_answers
    WHEN NEW.question_id = ${questions[7].id}
    BEGIN SELECT RAISE(ABORT, 'expected test failure'); END;`);
  try {
    await api('exams/submit', { mode, answers }, 500);
    assert.deepEqual(await api('exams/history'), history);
    assert.deepEqual(progress(), before);
  } finally {
    db.exec('DROP TRIGGER fail_answer');
  }
  assert.equal((await api('exams/submit', { mode, answers })).score, 0);
  assert.equal((await api('exams/history')).length, history.length + 1);
});

test('Upgrade preserves edits, deleted items, progress and old exam text, including after rollback', async () => {
  const { ensureSeeded } = require('../server/seed');
  const { getSetting, setSetting } = require('../server/db');
  const row = code => db.prepare('SELECT * FROM questions WHERE question_code = ?').get(code);
  const oldSection = '6.5 Demo 三层次（L1/L2/L3）';
  const newItem = row('OFF-002');
  const oldExplanation = newItem.explanation.replace('【模拟样题整理 · 6.3】', '【官方模拟题·第6章 进场-挖真需求】');
  const oldSession = db.prepare('SELECT session_id FROM exam_answers WHERE question_id = ?').get(newItem.id);
  const version = getSetting('bank_version');
  db.exec(`
    DELETE FROM app_settings WHERE key = 'bank_version';
    DELETE FROM questions WHERE source = 'revision_202612' OR question_code = 'CH02-001';
    UPDATE questions SET explanation = '个人笔记' WHERE question_code = 'CH02-005';
    UPDATE question_progress SET is_starred = 1, in_wrong_book = 1 WHERE question_id = ${newItem.id};
    INSERT INTO questions (question_code,chapter_id,type,question,options_json,answer,source) VALUES
      ('CUSTOM1', 1, 'single', '自编题', '{}', 'A', 'custom'),
      ('RETIRED1', 1, 'single', '旧版高阶题', '{}', 'A', 'advanced_v1');
    CREATE TEMP TRIGGER fail_upgrade BEFORE INSERT ON curated_paper_questions
      BEGIN SELECT RAISE(ABORT, 'interrupted upgrade'); END;
  `);
  db.prepare('UPDATE questions SET section = ?, explanation = ? WHERE id = ?')
    .run(oldSection, oldExplanation, newItem.id);
  setSetting('wrong_remove_threshold', '7');
  const progress = () => db.prepare('SELECT * FROM question_progress WHERE question_id = ?').get(newItem.id);
  const prior = progress();
  assert.ok(prior.is_starred && prior.in_wrong_book);
  assert.throws(() => ensureSeeded(), /interrupted upgrade/);
  assert.equal(getSetting('bank_version'), '');
  assert.equal(row('OFF-002').section, oldSection);
  assert.equal((await api('questions?source=revision_202612')).total, 0);
  db.exec('DROP TRIGGER fail_upgrade');
  ensureSeeded();
  assert.equal(getSetting('bank_version'), version);
  assert.equal(getSetting('wrong_remove_threshold'), '7');
  assert.equal(row('OFF-002').section, newItem.section);
  assert.equal(row('OFF-002').id, newItem.id);
  assert.equal(row('CH02-001'), undefined);
  assert.equal(row('CH02-005').explanation, '个人笔记');
  assert.equal(row('CUSTOM1').source, 'custom');
  assert.deepEqual(progress(), prior);
  assert.equal((await api('questions?source=revision_202612')).total, 15);
  assert.equal((await api('questions?source=archived')).total, 1);
  assert.equal((await api('questions')).total, 615);
  assert.equal((await api('overview')).stats.totalQuestions, 615);
  const old = await api('exams/' + oldSession.session_id);
  const item = old.details.find(d => d.question.id === newItem.id);
  assert.equal(item.previousVersion, true);
  assert.equal(item.question.section, oldSection);
  assert.equal(item.question.explanation, oldExplanation);
  const changes = () => db.prepare('SELECT total_changes() AS n').get().n;
  const before = changes();
  ensureSeeded();
  assert.equal(changes(), before);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
});
