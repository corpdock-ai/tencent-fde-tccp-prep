// Tencent Cloud course 4767, verified against the certification catalogue on 2026-12-26.
// IDs are assigned by the course platform. In particular 2.7 is 85835, not 84836.
const lessons = {
  1: [84813, 84825, 84826, 84827, 84828, 84829],
  2: [84814, 84830, 84831, 84832, 84833, 84834, 84835, 85835],
  3: [84815, 84836, 84837, 84838, 84839, 84840],
  4: [84816, 84841, 84842, 84843, 84844, 84845, 84846],
  5: [84817, 84847, 84848, 84849, 84850, 84851, 84852, 84853],
  6: [84818, 84854, 84855, 84856, 84857, 84858, 84859],
  7: [84819, 84860, 84861, 84862, 84863, 84864],
  8: [84820, 84865, 84866, 84867, 84868, 84869, 84870, 84871],
  9: [84821, 84872, 84873, 84874, 84875, 84876],
  10: [84822, 84877, 84878, 84879, 84880, 84881, 84882, 84883, 84884],
};

function lessonUrl(chapter, section, fallback = '') {
  const ids = lessons[chapter];
  const match = /^(\d+)\.(\d+)(?:\s|$)/.exec(section || '');
  if (!ids || !match || Number(match[1]) !== chapter) return fallback;
  const index = Number(match[2]);
  if (index < 1 || !ids[index]) return fallback;
  const base = 'https://cloud.tencent.com/edu/learning/course-4767-' + ids[0] + '-';
  if (fallback && !fallback.startsWith(base)) return fallback;
  return base + ids[index];
}

module.exports = { lessonUrl };
