// Offline checks on an imported timetable. No AI, no network, and nothing here changes the timetable.
// Pure JavaScript, so it can be tested with plain Node. Dates are 'YYYY-MM-DD' strings.

// Design choices, not proven formulas.
export const LIMITS = {
  hoursPerDay: 2,
  lightLoad: 0.8,       // work / time left: above this, a light warning
  replanLoad: 0.9,      // from here, suggest a new timetable; above 1 the work no longer fits
  missedDays: 2,        // days in a row with planned work and nothing done
  weakScore: 0.5,
  strongScore: 0.8,
  minQuestions: 5,      // a test with fewer questions is too small to judge by
};

const DAY = 86400000;
const dayNo = d => Math.round(Date.parse(d + 'T00:00:00Z') / DAY);
export const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
const same = (a, b) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

// The exam a task is for: its own exam, or the next one in its subject, or the next one of all.
function examFor(task, exams) {
  const own = task.examId && exams.find(e => same(e.examId, task.examId));
  if (own) return own;
  const next = exams.filter(e => e.date > task.date).sort(byDate);
  return (task.deadline && next.find(e => e.date === task.deadline)) || next.find(e => same(e.subject, task.subject)) || next[0] || null;
}

export const loadLevel = (load, limits = LIMITS) => (load > 1 + 1e-9 ? 'critical' : load >= limits.replanLoad - 1e-9 ? 'replan' : load > limits.lightLoad + 1e-9 ? 'light' : 'ok');

// One result per coming exam: does all work due by then fit in the hours left before it?
// tasks: [{ date, minutes, done, doneOn, examId, deadline, subject }]   exams: [{ examId, subject, date }]
export function examLoads(tasks, exams, today, limits = LIMITS) {
  const left = tasks.filter(t => !t.done).map(t => ({ ...t, due: examFor(t, exams) }));
  const daily = limits.hoursPerDay * 60;
  const usedToday = tasks.filter(t => t.done && t.doneOn === today).reduce((n, t) => n + (t.minutes || 0), 0);
  return exams.filter(e => e.date > today).sort(byDate).map(e => {
    const mine = left.filter(t => t.due && t.due.date > today && t.due.date <= e.date);
    const sum = list => list.reduce((n, t) => n + (t.minutes || 0), 0);
    const backlog = sum(mine.filter(t => t.date < today)), ahead = sum(mine.filter(t => t.date >= today));
    const time = Math.max(0, (dayNo(e.date) - dayNo(today)) * daily - Math.min(usedToday, daily));
    const work = backlog + ahead;
    const load = work === 0 ? 0 : time === 0 ? Infinity : work / time;
    return { exam: e, backlog, ahead, work, time, load, level: loadLevel(load, limits) };
  });
}

// Days in a row, up to yesterday, that had planned work and nothing done. Days without work are skipped.
export function missedStreak(tasks, today) {
  const days = [...new Set(tasks.map(t => t.date))].filter(d => d < today).sort().reverse();
  let n = 0;
  for (const d of days) {
    if (tasks.some(t => (t.date === d && t.done) || t.doneOn === d)) break;
    n++;
  }
  return n;
}

// Marks and the number of questions are separate: 2 questions can be worth 10 marks.
// Writing and typing are one long task, so they need no question count.
const ONE_TASK = ['Writing', 'Typing'];
export const isValidTest = (r, skill, limits = LIMITS) => r.total > 0 && r.marks >= 0 && r.marks <= r.total && (ONE_TASK.includes(skill) || r.questions >= limits.minQuestions);

// results: [{ date, marks, total, questions }] for one topic and one skill. Ready = the last two test days
// were both strong. With several tests on one day, the lowest counts, so a quick retake cannot hide a weak one.
export function readiness(results, skill = 'General', limits = LIMITS) {
  if (!results.length) return 'untested';
  const valid = results.filter(r => isValidTest(r, skill, limits));
  if (!valid.length) return 'too-few';
  const days = new Map();
  for (const r of valid) days.set(r.date, Math.min(days.get(r.date) ?? 1, r.marks / r.total));
  const [last, before] = [...days].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(d => d[1]);
  if (last < limits.weakScore) return 'not-ready';
  return last > limits.strongScore && before > limits.strongScore ? 'ready' : 'almost';
}

// Scores grouped by topic and skill, newest activity first.
export function groupScores(scores) {
  const groups = new Map(), low = x => (x || '').trim().toLowerCase();
  // The same topic name in two subjects is two topics. A score saved without a subject joins the only subject it can mean.
  const known = new Map();
  for (const r of scores) if (r.subjectId) { const k = `${low(r.topic)}|${r.skill}`; known.set(k, (known.get(k) || new Map()).set(low(r.subjectId), r.subjectId)); }
  for (const r of scores) {
    const k = `${low(r.topic)}|${r.skill}`, options = known.get(k);
    const subjectId = r.subjectId || (options?.size === 1 ? [...options.values()][0] : '');
    const id = `${k}|${low(subjectId)}`;
    const g = groups.get(id) || { id, topic: r.topic, skill: r.skill, subjectId, results: [] };
    g.results.push(r); groups.set(id, g);
  }
  return [...groups.values()].map(g => {
    const results = g.results.map((r, i) => ({ ...r, i })).sort((a, b) => byDate(a, b) || a.i - b.i);
    return { ...g, results, last: results[results.length - 1], state: readiness(results, g.skill) };
  }).sort((a, b) => -byDate(a.last, b.last));
}

// Everything the app should tell the student now. `prompt` is the prompt that "View more" opens.
// since: the day the timetable was imported. Weak scores from before it are already planned for.
export function alerts({ tasks, exams, tests = [], scores = [], today, since = '', limits = LIMITS }) {
  const out = [];
  // Without minutes for every open task the sum would be a guess, so there is no time warning.
  const timed = tasks.every(t => t.done || t.minutes > 0);
  if (timed && limits.hoursPerDay > 0) {
    const worst = examLoads(tasks, exams, today, limits).filter(l => l.level !== 'ok').sort((a, b) => (b.load > a.load ? 1 : b.load < a.load ? -1 : 0))[0];
    if (worst) out.push({ kind: 'load', prompt: worst.level === 'light' ? null : 'timetable', ...worst });
  }
  const streak = missedStreak(tasks, today);
  if (streak >= limits.missedDays) out.push({ kind: 'missed-days', level: 'warning', days: streak, prompt: 'timetable' });
  for (const g of groupScores(scores)) {
    if (g.state === 'not-ready' && g.last.date >= since) out.push({ kind: 'weak-score', level: 'warning', topic: g.topic, skill: g.skill, subjectId: g.subjectId, last: g.last, prompt: 'timetable' });
  }
  for (const t of tests) {
    if (!t.scored && t.date <= today) out.push({ kind: t.date < today ? 'score-missing' : 'test-today', level: 'info', topic: t.topic, skill: t.skill, subjectId: t.subjectId, key: t.key, date: t.date, prompt: t.skill });
  }
  return out.map(a => ({ ...a, id: alertId(a) }));
}

// Changes only when the situation does, so an alert the student has closed stays closed until then.
const alertId = a => [a.kind, a.level, a.exam?.subject, a.exam?.date, a.subjectId, a.topic, a.skill, a.key, a.last && `${a.last.date} ${a.last.marks}/${a.last.total}`].filter(Boolean).join('|');
