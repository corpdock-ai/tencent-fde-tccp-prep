const fs = require('fs');
const path = require('path');
const { db, DB_PATH, initSchema } = require('./db');

const ROOT = path.join(__dirname, '..');
const SEED_ROOT = process.env.SEED_DATA_DIR
  ? path.resolve(process.env.SEED_DATA_DIR)
  : ROOT;

function resolveSeedPath(...segments) {
  const fromSeedRoot = path.join(SEED_ROOT, ...segments);
  if (fs.existsSync(fromSeedRoot)) return fromSeedRoot;
  return path.join(ROOT, ...segments);
}

const OFFICIAL_CHAPTERS = [
  {
    id: 1,
    code: 'CH01',
    title: '概览与方法论',
    official_weight: 11.5,
    course_url: 'https://cloud.tencent.com/edu/learning/course-4767-84813-84825',
    summary: 'FDE 角色定义、真假 FDE 试金石、Echo/Delta 分工协作与组织归属。',
  },
  {
    id: 2,
    code: 'CH02',
    title: '腾讯云 AI 体系矩阵',
    official_weight: 8.5,
    course_url: 'https://cloud.tencent.com/edu/learning/course-4767-84814-84830',
    summary: 'WorkBuddy、CodeBuddy、ADP、Miora 定位边界与分层工具组合选型。',
  },
  {
    id: 3,
    code: 'CH03',
    title: '人工智能工程',
    official_weight: 10.0,
    course_url: 'https://cloud.tencent.com/edu/learning/course-4767-84815-84836',
    summary: 'Prompt 五要素、上下文四来源、Harness 五必备件、Agent Loop 与 MCP 认证。',
  },
  {
    id: 4,
    code: 'CH04',
    title: 'WorkBuddy 上手实操',
    official_weight: 10.0,
    course_url: 'https://cloud.tencent.com/edu/learning/course-4767-84816-84841',
    summary: '客户端五区域、Skill 安装与自建、专属专家构建、MCP 连接器与自动化任务。',
  },
  {
    id: 5,
    code: 'CH05',
    title: '企业后台与 WMA 配置实战',
    official_weight: 10.0,
    course_url: 'https://cloud.tencent.com/edu/learning/course-4767-84817-84847',
    summary: '企业后台能力下发、企业级连接器、WMA 云端 Agent 机制与现场失效防御。',
  },
  {
    id: 6,
    code: 'CH06',
    title: '进场-挖真需求',
    official_weight: 10.0,
    course_url: 'https://cloud.tencent.com/edu/learning/course-4767-84818-84854',
    summary: '需求发现三步法、三类阻力识别与化解策略、跨行业对照案例分析。',
  },
  {
    id: 7,
    code: 'CH07',
    title: '交付-做成且验得动',
    official_weight: 10.0,
    course_url: 'https://cloud.tencent.com/edu/learning/course-4767-84819-84860',
    summary: 'PEV 闭环、范围控制、L0-L4 成熟度演进、最小评测集与四维验收标准。',
  },
  {
    id: 8,
    code: 'CH08',
    title: '沉淀-把经验变成组织资产',
    official_weight: 10.5,
    course_url: 'https://cloud.tencent.com/edu/learning/course-4767-84820-84865',
    summary: '双向蒸馏框架、三态溯源、四条红线与信任四问、Skill/模板/规则沉淀路径。',
  },
  {
    id: 9,
    code: 'CH09',
    title: 'FDE 养成计划',
    official_weight: 10.0,
    course_url: 'https://cloud.tencent.com/edu/learning/course-4767-84821-84872',
    summary: '12 周认知→探索→落地→扩展四阶段里程碑、切换判据与工具映射。',
  },
  {
    id: 10,
    code: 'CH10',
    title: '安全治理与护栏',
    official_weight: 9.5,
    course_url: 'https://cloud.tencent.com/edu/learning/course-4767-84822-84877',
    summary: '数据边界、权限模型、审批审计、评测门槛、人工兜底与三层提示词护栏。',
  },
];

// Official 60-question exam distribution per paper:
// 40 single (1.5 pts each = 60) + 20 multiple (2 pts each = 40) = 100 pts, pass >= 70, 120 min
const PAPER_CHAPTER_QUOTA = {
  1: { single: 5, multiple: 2 }, // 7 (11.7%)
  2: { single: 3, multiple: 2 }, // 5 (8.3%)
  3: { single: 4, multiple: 2 }, // 6 (10%)
  4: { single: 4, multiple: 2 }, // 6 (10%)
  5: { single: 4, multiple: 2 }, // 6 (10%)
  6: { single: 4, multiple: 2 }, // 6 (10%)
  7: { single: 4, multiple: 2 }, // 6 (10%)
  8: { single: 4, multiple: 2 }, // 6 (10%)
  9: { single: 4, multiple: 2 }, // 6 (10%)
  10: { single: 4, multiple: 2 }, // 6 (10%)
};

const CURATED_PAPERS = [
  {
    code: 'PAPER-01',
    title: '精品模拟卷一 · 官方真题领衔卷',
    subtitle: '含全部 15 道官方模拟真题 + 45 道高频精选',
    description: '严格按照 TCCP 官方考试大纲配比（单选40×1.5分 + 多选20×2分 = 100分，70分及格，120分钟），优先纳入全部 15 道官方模拟原题，最适合首次摸底与熟悉真题手感。',
  },
  {
    code: 'PAPER-02',
    title: '精品模拟卷二 · 工程架构与产品选型卷',
    subtitle: '强化第 2~5 章产品矩阵、AI 工程与 WMA 实战',
    description: '按官方 10 章权重全覆盖，精选高区分度工程落地与产品边界辨析题，重点检验 Prompt/Harness/MCP/WorkBuddy/WMA 掌握深度。',
  },
  {
    code: 'PAPER-03',
    title: '精品模拟卷三 · 进场交付与验收实战卷',
    subtitle: '强化第 6~8 章挖真需求、PEV 闭环与组织沉淀',
    description: '聚焦客户现场真实困境：破一线抵触、L1-L3 Demo 策略、四维验收标准、L0-L4 死亡谷穿越与双向蒸馏沉淀。',
  },
  {
    code: 'PAPER-04',
    title: '精品模拟卷四 · 安全护栏与综合方法论卷',
    subtitle: '强化第 1、9、10 章方法论、12周养成与三层约束',
    description: '覆盖全部 10 章高频考点，重点打磨 FDE 角色试金石、12 周养成节奏以及数据层/能力层/过程层安全治理与三类护栏。',
  },
  {
    code: 'PAPER-05',
    title: '精品模拟卷五 · 考前全真押题冲刺卷',
    subtitle: '全新独立 60 题组卷，考前全真限时演练',
    description: '从 400 题库中独立编排的高频易错与场景综合题，建议考前严格按 120 分钟限时闭卷作答，检验 70+ 通过把握度。',
  },
  {
    code: 'PAPER-06',
    title: '精品模拟卷六 · 场景综合进阶演练卷',
    subtitle: '按官方 10 章权重错位重排，专攻跨章综合应用',
    description: '在 400 题库基础上按官方考纲配比重新交叉组卷（单选40×1.5分 + 多选20×2分 = 100分），提升不同知识点切换时的应变准确率。',
  },
  {
    code: 'PAPER-07',
    title: '精品模拟卷七 · 多选陷阱专项攻坚卷',
    subtitle: '重点覆盖清单型高频多选与易混边界辨析',
    description: '严格对标官方 10 章权重配比，精选多选漏选/错选高发考点组合演练，帮助把多选失分控制在安全线内。',
  },
  {
    code: 'PAPER-08',
    title: '精品模拟卷八 · 企业交付与治理实战卷',
    subtitle: '聚焦 WorkBuddy 企业后台、需求深挖与安全红线',
    description: '按官方考试蓝图从全库均衡抽题，强化企业级部署形态、权限优先级、隐性流程挖掘与四条不可越过红线实战判断。',
  },
  {
    code: 'PAPER-09',
    title: '精品模拟卷九 · 高频易错查漏补缺卷',
    subtitle: '交叉覆盖全库易混概念与数字门槛细节',
    description: '按官方 10 章精确配比编排，集中检验关键数字阈值（12周、四维验收、评测门槛、三类护栏延迟等）的记忆准确度。',
  },
  {
    code: 'PAPER-10',
    title: '精品模拟卷十 · 终极临考全真押题卷',
    subtitle: '考前最后一套 120 分钟普尔文闭卷仿真冲刺',
    description: '严格按照腾讯云 FDE TCCP 机考标准全新抽题编排，建议在考前 1～2 天按真实考场节奏闭卷演练，目标 80+ 稳过。',
  },
];

// Deterministic PRNG (Mulberry32) so Papers 06-10 have fresh low-overlap combinations while remaining reproducible
function deterministicShuffle(arr, seedNum) {
  const list = [...arr];
  let a = seedNum >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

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

function normalizeQuestionCode(rawId, chapter, idxInChapter) {
  if (rawId && /^OFF-\d+$/i.test(rawId)) return rawId.toUpperCase();
  if (rawId && /^CH\d{2}-\d{3}$/i.test(rawId)) return rawId.toUpperCase();
  if (rawId && /^CH(\d{2})-(\d{1,2})$/i.test(rawId)) {
    const [, c, n] = rawId.match(/^CH(\d{2})-(\d{1,2})$/i);
    return `CH${c}-${String(n).padStart(3, '0')}`;
  }
  return `CH${String(chapter).padStart(2, '0')}-${String(idxInChapter).padStart(3, '0')}`;
}

function loadJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return [];
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

function seed() {
  const isReset = process.argv.includes('--reset');
  initSchema();

  if (isReset) {
    console.log('[Seed] --reset flag detected: clearing all tables...');
    db.exec(`
      DELETE FROM exam_answers;
      DELETE FROM exam_sessions;
      DELETE FROM question_progress;
      DELETE FROM curated_paper_questions;
      DELETE FROM curated_papers;
      DELETE FROM questions;
      DELETE FROM chapters;
    `);
  }

  // 1. Load chapter metadata + study notes + optional local full chapter markdown
  const rawChapters = loadJsonIfExists(resolveSeedPath('chapters.json'));
  const chapterMetaMap = new Map();
  for (const ch of rawChapters) {
    if (ch.chapter >= 1 && ch.chapter <= 10) {
      const firstLine = (ch.content || '').split('\n').filter((l) => l.trim())[2] || '';
      chapterMetaMap.set(ch.chapter, {
        url: ch.url || '',
        summary: firstLine.slice(0, 200),
      });
    }
  }

  // Split paired notes_XX_YY.md into per-chapter distilled notes
  const notesMap = new Map();
  const notePairs = [
    { file: 'notes_01_02.md', c1: 1, c2: 2, m1: '## 第一章', m2: '## 第二章' },
    { file: 'notes_03_04.md', c1: 3, c2: 4, m1: '## 第 3 章', m2: '## 第 4 章' },
    { file: 'notes_05_06.md', c1: 5, c2: 6, m1: '## 第 5 章', m2: '## 第 6 章' },
    { file: 'notes_07_08.md', c1: 7, c2: 8, m1: '## 一、第 07 章', m2: '## 二、第 08 章' },
    { file: 'notes_09_10.md', c1: 9, c2: 10, m1: '## 第 09 章', m2: '## 第 10 章' },
  ];
  for (const np of notePairs) {
    const p = resolveSeedPath(np.file);
    if (!fs.existsSync(p)) continue;
    const raw = fs.readFileSync(p, 'utf-8');
    const i1 = raw.indexOf(np.m1);
    const i2 = raw.indexOf(np.m2);
    if (i1 !== -1 && i2 !== -1 && i2 > i1) {
      notesMap.set(np.c1, raw.slice(i1, i2).trim());
      notesMap.set(np.c2, raw.slice(i2).trim());
    }
  }

  const upsertChapter = db.prepare(`
    INSERT INTO chapters (id, code, title, official_weight, course_url, summary, notes_md, full_content_md)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      code = excluded.code,
      title = excluded.title,
      official_weight = excluded.official_weight,
      course_url = excluded.course_url,
      summary = excluded.summary,
      notes_md = excluded.notes_md,
      full_content_md = excluded.full_content_md
  `);

  for (const ch of OFFICIAL_CHAPTERS) {
    const meta = chapterMetaMap.get(ch.id) || {};
    const courseUrl = meta.url || ch.course_url || '';
    const summary = meta.summary || ch.summary || '';
    const fullPath = resolveSeedPath('chapters', `${String(ch.id).padStart(2, '0')}.md`);
    const fullMd = fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf-8').trim() : '';
    const notesMd = notesMap.get(ch.id) || fullMd;
    upsertChapter.run(ch.id, ch.code, ch.title, ch.official_weight, courseUrl, summary, notesMd, fullMd);
  }

  // Clean any deprecated Ch01-05 advanced_v1 questions (keep Ch06-10 high-priority advanced bank)
  const removedAdv = db
    .prepare(
      "DELETE FROM questions WHERE source = 'advanced_v1' AND chapter_id < 6 AND id NOT IN (SELECT DISTINCT question_id FROM exam_answers)"
    )
    .run();
  if (removedAdv.changes > 0) {
    console.log(`[Seed] Cleaned ${removedAdv.changes} deprecated Ch01-05 advanced_v1 questions.`);
  }

  // 2. Collect 400 core exam questions + 200 Ch06-10 advanced reinforcement questions = 600 total
  const official15 = loadJsonIfExists(resolveSeedPath('data', 'official_mock_15.json'));
  const existing200 = loadJsonIfExists(resolveSeedPath('question_bank_200.json')).filter(
    (q) => q.chapter >= 1 && q.chapter <= 10
  );

  const expandedFiles = [
    'expanded_ch01_02.json',
    'expanded_ch03_04.json',
    'expanded_ch05_06.json',
    'expanded_ch07_08.json',
    'expanded_ch09_10.json',
  ];
  let expandedAll = [];
  for (const f of expandedFiles) {
    expandedAll = expandedAll.concat(loadJsonIfExists(resolveSeedPath('data', f)));
  }

  // 200 targeted advanced scenario questions focused on Chapters 06-10 (the real-exam high-difficulty chapters)
  const advancedCh06To10 = loadJsonIfExists(resolveSeedPath('data', 'advanced_ch06_10.json')).filter(
    (q) => q.chapter >= 6 && q.chapter <= 10
  );

  const upsertQuestion = db.prepare(`
    INSERT INTO questions (
      question_code, chapter_id, section, key_point, type, style, source,
      difficulty, question, options_json, answer, explanation, is_featured, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime'))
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
      is_featured = excluded.is_featured,
      updated_at = datetime('now', 'localtime')
  `);

  let insertedCount = 0;

  // Insert official 15
  for (const q of official15) {
    upsertQuestion.run(
      q.question_code,
      q.chapter,
      q.section || '',
      q.keyPoint || q.key_point || '',
      q.type,
      q.style || 'official',
      'official_mock',
      q.difficulty || 2,
      q.question.trim(),
      JSON.stringify(q.options),
      normalizeAnswer(q.answer),
      (q.explanation || '').trim(),
      1
    );
    insertedCount++;
  }

  // Insert existing 200
  const chapterCounters = {};
  for (const q of existing200) {
    chapterCounters[q.chapter] = (chapterCounters[q.chapter] || 0) + 1;
    const code = normalizeQuestionCode(q.id, q.chapter, chapterCounters[q.chapter]);
    upsertQuestion.run(
      code,
      q.chapter,
      q.section || '',
      q.keyPoint || q.key_point || '',
      q.type,
      q.style || 'concept',
      'curated_v1',
      q.difficulty || 2,
      q.question.trim(),
      JSON.stringify(q.options),
      normalizeAnswer(q.answer),
      (q.explanation || '').trim(),
      0
    );
    insertedCount++;
  }

  // Insert expanded 185
  for (const q of expandedAll) {
    const code = normalizeQuestionCode(q.question_code || q.id, q.chapter, 999);
    upsertQuestion.run(
      code,
      q.chapter,
      q.section || '',
      q.keyPoint || q.key_point || '',
      q.type,
      q.style || 'scenario',
      'expanded_v2',
      q.difficulty || 2,
      q.question.trim(),
      JSON.stringify(q.options),
      normalizeAnswer(q.answer),
      (q.explanation || '').trim(),
      1
    );
    insertedCount++;
  }

  // Insert 200 Ch06-10 advanced reinforcement questions
  for (const q of advancedCh06To10) {
    const code = String(q.question_code || q.id).trim().toUpperCase();
    upsertQuestion.run(
      code,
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
      (q.explanation || '').trim(),
      0
    );
    insertedCount++;
  }

  // 3. Build 10 Curated 60-Question Mock Exam Papers (strictly matching official TCCP blueprint)
  const allQuestions = db
    .prepare("SELECT id, question_code, chapter_id, type, source FROM questions WHERE source != 'advanced_v1' ORDER BY id ASC")
    .all();

  const upsertPaper = db.prepare(`
    INSERT INTO curated_papers (code, title, subtitle, description, duration_minutes, pass_score, total_score)
    VALUES (?, ?, ?, ?, 120, 70, 100)
    ON CONFLICT(code) DO UPDATE SET
      title = excluded.title,
      subtitle = excluded.subtitle,
      description = excluded.description
  `);

  const paperIds = [];
  for (const p of CURATED_PAPERS) {
    upsertPaper.run(p.code, p.title, p.subtitle, p.description);
    const row = db.prepare('SELECT id FROM curated_papers WHERE code = ?').get(p.code);
    paperIds.push(row.id);
  }

  // Clear old paper mappings and rebuild cleanly
  db.exec('DELETE FROM curated_paper_questions;');

  // Group questions by chapter + type, prioritizing official_mock -> expanded_v2 -> curated_v1
  const sourceRank = { official_mock: 0, expanded_v2: 1, curated_v1: 2, custom: 3 };
  const buckets = {};
  for (let ch = 1; ch <= 10; ch++) {
    buckets[ch] = { single: [], multiple: [] };
  }
  for (const q of allQuestions) {
    if (buckets[q.chapter_id]) {
      buckets[q.chapter_id][q.type].push(q);
    }
  }
  for (let ch = 1; ch <= 10; ch++) {
    for (const type of ['single', 'multiple']) {
      buckets[ch][type].sort((a, b) => {
        const sr = (sourceRank[a.source] ?? 9) - (sourceRank[b.source] ?? 9);
        if (sr !== 0) return sr;
        return a.id - b.id;
      });
    }
  }

  // Allocate across 10 papers:
  // Papers 1..5 use ordered rolling cursor (keeping Paper 1 led by official 15);
  // Papers 6..10 prioritize questions not yet used in Papers 1..5, then deterministically shuffle the rest,
  // guaranteeing 100% coverage of all 400 questions across the 10 curated papers.
  const cursors = {};
  for (let ch = 1; ch <= 10; ch++) {
    cursors[ch] = { single: 0, multiple: 0 };
  }

  const insertPaperQ = db.prepare(
    'INSERT OR IGNORE INTO curated_paper_questions (paper_id, question_id, sort_order) VALUES (?, ?, ?)'
  );

  const usedInWave1 = new Set();
  let wave2Buckets = null;
  let wave2Cursors = null;

  for (let pIdx = 0; pIdx < paperIds.length; pIdx++) {
    const paperId = paperIds[pIdx];
    const useWave2 = pIdx >= 5;
    if (useWave2 && !wave2Buckets) {
      wave2Buckets = {};
      wave2Cursors = {};
      for (let ch = 1; ch <= 10; ch++) {
        wave2Buckets[ch] = {};
        wave2Cursors[ch] = { single: 0, multiple: 0 };
        for (const type of ['single', 'multiple']) {
          const unused = buckets[ch][type].filter((item) => !usedInWave1.has(item.id));
          const used = buckets[ch][type].filter((item) => usedInWave1.has(item.id));
          wave2Buckets[ch][type] = [
            ...deterministicShuffle(unused, 20261215 + ch * 31 + (type === 'single' ? 1 : 2)),
            ...deterministicShuffle(used, 20261215 + ch * 97 + (type === 'single' ? 3 : 4)),
          ];
        }
      }
    }
    const activeBuckets = useWave2 ? wave2Buckets : buckets;
    const activeCursors = useWave2 ? wave2Cursors : cursors;
    const singles = [];
    const multiples = [];

    for (let ch = 1; ch <= 10; ch++) {
      for (const type of ['single', 'multiple']) {
        const need = PAPER_CHAPTER_QUOTA[ch][type];
        const pool = activeBuckets[ch][type];
        if (pool.length === 0) continue;

        const chosen = [];
        const chosenSet = new Set();
        let guard = 0;
        while (chosen.length < need && chosen.length < pool.length && guard < pool.length * 3) {
          const item = pool[activeCursors[ch][type] % pool.length];
          activeCursors[ch][type]++;
          guard++;
          if (!chosenSet.has(item.id)) {
            chosenSet.add(item.id);
            chosen.push(item);
            if (!useWave2) usedInWave1.add(item.id);
          }
        }
        if (type === 'single') singles.push(...chosen);
        else multiples.push(...chosen);
      }
    }

    // Order: all 40 single-choice first (official ones at the top for Paper 1), then 20 multiple-choice
    if (pIdx === 0) {
      singles.sort((a, b) => (sourceRank[a.source] ?? 9) - (sourceRank[b.source] ?? 9));
      multiples.sort((a, b) => (sourceRank[a.source] ?? 9) - (sourceRank[b.source] ?? 9));
    }
    const ordered = [...singles, ...multiples];
    ordered.forEach((q, idx) => {
      insertPaperQ.run(paperId, q.id, idx + 1);
    });
  }

  // Print summary
  const totalInDb = db.prepare('SELECT COUNT(*) as c FROM questions').get().c;
  const byChapter = db
    .prepare(`
      SELECT c.id, c.title, c.official_weight,
             COUNT(q.id) as total,
             SUM(CASE WHEN q.type='single' THEN 1 ELSE 0 END) as singles,
             SUM(CASE WHEN q.type='multiple' THEN 1 ELSE 0 END) as multiples
      FROM chapters c
      LEFT JOIN questions q ON q.chapter_id = c.id
      GROUP BY c.id
      ORDER BY c.id
    `)
    .all();

  console.log(`\n[Seed] SQLite DB ready at: ${DB_PATH}`);
  console.log(`[Seed] Upserted ${insertedCount} questions. Total in DB: ${totalInDb}`);
  console.log('[Seed] Distribution across 10 official exam chapters:');
  for (const row of byChapter) {
    console.log(
      `  CH${String(row.id).padStart(2, '0')} (${row.official_weight}%) ${row.title}: ${row.total}题 (${row.singles}单 / ${row.multiples}多)`
    );
  }
  const paperStats = db
    .prepare(`
      SELECT p.code, p.title, COUNT(pq.question_id) as q_count,
             SUM(CASE WHEN q.type='single' THEN 1 ELSE 0 END) as singles,
             SUM(CASE WHEN q.type='multiple' THEN 1 ELSE 0 END) as multiples
      FROM curated_papers p
      LEFT JOIN curated_paper_questions pq ON pq.paper_id = p.id
      LEFT JOIN questions q ON q.id = pq.question_id
      GROUP BY p.id
      ORDER BY p.id
    `)
    .all();
  console.log('[Seed] 10 Curated Mock Exam Papers:');
  for (const p of paperStats) {
    console.log(`  ${p.code} ${p.title}: ${p.q_count}题 (${p.singles}单 / ${p.multiples}多)`);
  }
}

function ensureSeeded() {
  initSchema();
  const count = db.prepare('SELECT COUNT(*) as c FROM questions').get().c;
  if (count === 0) {
    console.log('[Server] Empty database detected, auto-seeding 600-question bank (400 core + 200 Ch06-10 advanced) & 10 mock papers...');
    seed();
  }
}

if (require.main === module) {
  seed();
}

module.exports = { seed, ensureSeeded };
