// The published weights are score percentages. Each full paper is worth 100 points.
const standard = {
  1: { single: 5, multiple: 2 },
  2: { single: 3, multiple: 2 },
  ...Object.fromEntries([3, 4, 5, 6, 7, 9].map(id => [id, { single: 4, multiple: 2 }])),
  8: { single: 3, multiple: 3 },
  10: { single: 5, multiple: 1 },
};

// One rotation gives all 13 CH10 core multiple-choice items a slot across ten papers.
// CH08 still scores 10.5 and CH10 still scores 9.5. The two chapters have 7/5
// questions respectively in this rotation, instead of the usual 6/6.
const alternate = {
  ...standard,
  8: { single: 7, multiple: 0 },
  10: { single: 1, multiple: 4 },
};

// One single per chapter. Sample five different chapters for the multiple-choice block.
function quick(random = Math.random) {
  const chapters = Object.keys(standard);
  const quota = Object.fromEntries(chapters.map(id => [id, { single: 1, multiple: 0 }]));
  for (let i = 0; i < 5; i++) {
    const [id] = chapters.splice(Math.floor(random() * chapters.length), 1);
    quota[id].multiple = 1;
  }
  return quota;
}

const advanced = Object.fromEntries([6, 7, 8, 9, 10].map(id => [id, { single: 8, multiple: 4 }]));
const revision = {
  1: { single: 3, multiple: 1 },
  2: { single: 5, multiple: 2 },
  5: { single: 0, multiple: 1 },
  8: { single: 2, multiple: 1 },
};

const full = { questionCount: 60, singleCount: 40, durationMinutes: 120, singlePoints: 1.5, multiplePoints: 2 };
const short = { questionCount: 15, singleCount: 10, durationMinutes: 30, singlePoints: 6, multiplePoints: 8 };
const modes = {
  standard_60: { ...full, quota: standard, code: 'RANDOM-60', title: '全真随机模拟考（60题）' },
  advanced_ch06_10: { ...full, quota: advanced, code: 'ADV-CH06-10', title: '后 5 章高阶实战专项考（60题）', source: 'advanced_v1' },
  quick_15: { ...short, quota: quick, code: 'RANDOM-15', title: '15题极速模拟考（10单+5多）' },
  revision_202612: { ...short, quota: revision, code: 'REV-202612', title: '新版考点专项（2026.12 · 15题）', source: 'revision_202612' },
};

module.exports = { modes, full, standard, alternate };
