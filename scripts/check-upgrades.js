// Run from a clone with history. Recreate shipped questions from Git data, never from a user's DB.
process.env.DB_PATH = ':memory:';
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { db, getSetting } = require('../server/db');
const { ensureSeeded, fingerprint } = require('../server/seed');
const releases = [
  ['601d655c32a58bb0da9dfd5cc4bedb42d85642e5', 800],
  ['79b5801eea06dcf621543cbaffc570e3f08f91c7', 800],
  ['094bbe1fa2bfafc645400630062b34b38ec440a4', 400],
  ['f0af4e12a974cc1db27fff64a77123a58116d746', 600],
];
const pairs = ['01_02', '03_04', '05_06', '07_08', '09_10'];

function historicalBank(commit, count) {
  const files = [
    ['data/official_mock_15.json', 'official_mock', 'official'],
    ['question_bank_200.json', 'curated_v1', 'concept'],
    ...pairs.map(pair => [`data/expanded_ch${pair}.json`, 'expanded_v2', 'scenario']),
  ];
  if (count === 800) {
    for (const pair of pairs) files.push([`data/advanced_ch${pair}.json`, 'advanced_v1', 'advanced_case']);
  } else if (count === 600) {
    files.push(['data/advanced_ch06_10.json', 'advanced_v1', 'advanced_case']);
  }
  const items = [];
  for (const [file, source, style] of files) {
    const data = execFileSync('git', ['show', commit + ':' + file], { encoding: 'utf8' });
    for (const q of JSON.parse(data)) {
      items.push({
        question_code: (q.question_code || q.id).replace(/^(CH\d\d-)(\d\d)$/, '$10$2'),
        chapter_id: q.chapter,
        section: q.section || '',
        key_point: q.keyPoint || q.key_point || '',
        type: q.type,
        style: q.style || style,
        source,
        difficulty: q.difficulty || (source === 'advanced_v1' ? 3 : 2),
        question: q.question.trim(),
        options_json: JSON.stringify(q.options),
        answer: String(q.answer).split(',').sort().join(','),
        explanation: (q.explanation || '').trim(),
      });
    }
  }
  assert.equal(items.length, count);
  return items;
}

function bank() {
  const rows = db.prepare("SELECT * FROM questions WHERE NOT (source='advanced_v1' AND chapter_id < 6) ORDER BY question_code").all();
  return new Map(rows.map(q => [q.question_code, fingerprint(q)]));
}

ensureSeeded();
const current = bank();
const fixtures = releases.map(([commit, count]) => historicalBank(commit, count));
const hashes = {};
for (const items of fixtures) {
  for (const q of items) {
    const code = q.question_code;
    if (!current.has(code) || current.get(code) === fingerprint(q)) continue;
    const versions = hashes[code] ||= [];
    if (!versions.includes(fingerprint(q))) versions.push(fingerprint(q));
  }
}
const manifest = Object.fromEntries(Object.keys(hashes).sort().map(code => [code, hashes[code]]));
if (process.argv.includes('--write-manifest')) {
  fs.writeFileSync('server/legacy-questions.json', JSON.stringify(manifest, null, 2) + '\n');
  console.log('Wrote old question fingerprints. Run again without --write-manifest to verify upgrades.');
} else {
  assert.deepEqual(require('../server/legacy-questions.json'), manifest);
  const insert = db.prepare(`INSERT INTO questions
    (question_code, chapter_id, section, key_point, type, style, source, difficulty, question, options_json, answer, explanation)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const [i, items] of fixtures.entries()) {
    db.exec("DELETE FROM curated_papers; DELETE FROM questions; DELETE FROM app_settings WHERE key = 'bank_version'");
    for (const q of items) insert.run(...Object.values(q));
    const old = bank();
    ensureSeeded();
    assert.deepEqual(bank(), current);
    assert.equal(db.prepare('SELECT count(DISTINCT question_id) AS n FROM curated_paper_questions').get().n, 415);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    const updated = [...old].filter(([code, value]) => value !== current.get(code)).length;
    console.log(releases[i][0].slice(0, 7), items.length, '→', current.size, 'active,', updated, 'revised,', getSetting('bank_version'), 'OK');
  }
}
db.close();
