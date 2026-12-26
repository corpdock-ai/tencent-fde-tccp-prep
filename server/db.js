const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = process.env.DB_PATH === ':memory:'
  ? ':memory:'
  : path.resolve(process.env.DB_PATH || path.join(DATA_DIR, 'fde_exam.db'));
const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS chapters (
      id INTEGER PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      official_weight REAL NOT NULL,
      course_url TEXT DEFAULT '',
      summary TEXT DEFAULT '',
      notes_md TEXT DEFAULT '',
      full_content_md TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_code TEXT NOT NULL UNIQUE,
      chapter_id INTEGER NOT NULL,
      section TEXT DEFAULT '',
      key_point TEXT DEFAULT '',
      type TEXT NOT NULL CHECK(type IN ('single', 'multiple')),
      style TEXT DEFAULT 'concept',
      source TEXT DEFAULT 'curated_v1',
      difficulty INTEGER DEFAULT 2,
      question TEXT NOT NULL,
      options_json TEXT NOT NULL,
      answer TEXT NOT NULL,
      explanation TEXT DEFAULT '',
      is_featured INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      updated_at TEXT DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (chapter_id) REFERENCES chapters(id)
    );

    CREATE INDEX IF NOT EXISTS idx_questions_chapter ON questions(chapter_id);
    CREATE INDEX IF NOT EXISTS idx_questions_type ON questions(type);
    CREATE INDEX IF NOT EXISTS idx_questions_source ON questions(source);

    CREATE TABLE IF NOT EXISTS curated_papers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      subtitle TEXT DEFAULT '',
      description TEXT DEFAULT '',
      duration_minutes INTEGER DEFAULT 120,
      pass_score REAL DEFAULT 70,
      total_score REAL DEFAULT 100,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS curated_paper_questions (
      paper_id INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      sort_order INTEGER NOT NULL,
      PRIMARY KEY (paper_id, question_id),
      FOREIGN KEY (paper_id) REFERENCES curated_papers(id) ON DELETE CASCADE,
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS question_progress (
      question_id INTEGER PRIMARY KEY,
      attempts INTEGER DEFAULT 0,
      correct_count INTEGER DEFAULT 0,
      wrong_count INTEGER DEFAULT 0,
      in_wrong_book INTEGER DEFAULT 0,
      consecutive_correct_in_wrong INTEGER DEFAULT 0,
      removed_from_wrong_count INTEGER DEFAULT 0,
      is_starred INTEGER DEFAULT 0,
      last_user_answer TEXT DEFAULT '',
      last_is_correct INTEGER DEFAULT 0,
      last_answered_at TEXT DEFAULT '',
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS exam_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mode TEXT NOT NULL,
      paper_id INTEGER,
      title TEXT NOT NULL,
      total_questions INTEGER NOT NULL,
      single_count INTEGER NOT NULL,
      multiple_count INTEGER NOT NULL,
      correct_count INTEGER NOT NULL,
      score REAL NOT NULL,
      total_score REAL NOT NULL,
      passed INTEGER NOT NULL,
      duration_seconds INTEGER DEFAULT 0,
      chapter_breakdown_json TEXT DEFAULT '{}',
      created_at TEXT DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (paper_id) REFERENCES curated_papers(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS exam_answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      user_answer TEXT DEFAULT '',
      correct_answer TEXT NOT NULL,
      is_correct INTEGER NOT NULL,
      earned_score REAL NOT NULL,
      FOREIGN KEY (session_id) REFERENCES exam_sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    INSERT OR IGNORE INTO app_settings (key, value) VALUES ('wrong_remove_threshold', '2');
  `);

  // Preserve the original text and choices when a bank upgrade revises a past exam.
  if (!db.prepare('PRAGMA table_info(exam_answers)').all().some(c => c.name === 'question_snapshot')) {
    db.exec('ALTER TABLE exam_answers ADD COLUMN question_snapshot TEXT');
  }
  // Safe migration for existing DBs
  const cols = db.prepare('PRAGMA table_info(chapters)').all().map((c) => c.name);
  if (!cols.includes('notes_md')) {
    db.exec("ALTER TABLE chapters ADD COLUMN notes_md TEXT DEFAULT '';");
  }
  if (!cols.includes('full_content_md')) {
    db.exec("ALTER TABLE chapters ADD COLUMN full_content_md TEXT DEFAULT '';");
  }
}

initSchema();

function getSetting(key, defaultValue = '') {
  const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key);
  return row ? row.value : defaultValue;
}

function setSetting(key, value) {
  db.prepare(
    'INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, String(value));
}

module.exports = {
  db,
  DB_PATH,
  initSchema,
  getSetting,
  setSetting,
};
