// Connects the saved plan, ticks and scores to the offline checks and the prompts.
import { itemKey, scoreKey, isExamItem, nice, detectSubjects, subjectOf, stripEmoji, cleanText, SKILLS } from './parse';
import { addDays, groupScores, alerts, examLoads, LIMITS } from './planCheck';
import { PROMPTS } from './prompts';

const tag = text => SKILLS.find(s => new RegExp(`\\[${s}\\]`, 'i').test(text));
const textMinutes = text => { const m = text.match(/\((\d+)\s*min/i); return m ? +m[1] : null; };
export const minutesOf = (it, plan) => it.minutes || textMinutes(it.text) || plan.slots[it.slot]?.minutes || null;
export const skillOf = it => it.skill || tag(it.text) || 'General';
export const topicOf = it => cleanText(it.topic || it.text.replace(/\[[^\]]*\]|\(\d+\s*min[^)]*\)/gi, ''));

export function planFacts(plan, done) {
  const subjects = detectSubjects(plan.items);
  const work = plan.items.filter(it => !isExamItem(it));
  const tasks = work.map(it => ({
    key: itemKey(it), date: it.date, minutes: minutesOf(it, plan), done: !!done[itemKey(it)],
    doneOn: !done[itemKey(it)] ? null : typeof done[itemKey(it)] === 'string' ? done[itemKey(it)] : it.date,
    examId: it.examId, deadline: it.deadline, subject: subjectOf(it.text, subjects) || '',
  }));
  const exams = plan.items.filter(it => isExamItem(it)).map(it => ({
    examId: it.examId, date: it.date, subject: (!it.examId && subjectOf(it.text, subjects)) || cleanText(it.topic || stripEmoji(it.text)),
  }));
  // A plan with no exam in it still has to fit before its last day ends.
  if (!exams.length && work.length) exams.push({ date: addDays(work.map(i => i.date).sort().pop(), 1), subject: 'the end of your plan', end: true });
  const tests = plan.items.filter(it => it.activity === 'test').map(it => ({ key: itemKey(it), date: it.date, topic: it.topic, skill: it.skill, subjectId: it.subjectId, scored: !!done[scoreKey(it)] }));
  return { tasks, exams, tests };
}

// Past tasks with no tick and no "Not done" answer yet.
export const unanswered = (plan, done, missed, today) => plan.items.filter(it => it.date < today && !isExamItem(it) && it.activity !== 'test' && !done[itemKey(it)] && !missed[itemKey(it)]);

// Puts a new timetable in place of the old one. Ticks follow a task only if it is the same task.
export function replacePlan(oldPlan, newPlan, done, keepFinished) {
  if (!oldPlan) return { plan: newPlan, done };
  const old = new Map(oldPlan.items.map(it => [itemKey(it), it]));
  const next = {}; const plan = { ...newPlan, slots: newPlan.slots.map(s => ({ ...s })), items: [...newPlan.items] };
  for (const it of newPlan.items) {
    const was = old.get(itemKey(it));
    if (!was || was.text !== it.text) continue;
    for (const k of [itemKey(it), scoreKey(it)]) if (done[k]) next[k] = done[k];
  }
  if (keepFinished) {
    const taken = new Set(newPlan.items.map(itemKey));
    for (let it of oldPlan.items) {
      // Finished work from a file without subjects takes its subject from the new file.
      if (!it.subjectId) { const twin = newPlan.items.find(n => n.subjectId && n.examId === it.examId && topicOf(n) === topicOf(it)); if (twin) it = { ...it, subjectId: twin.subjectId }; }
      const key = itemKey(it);
      if (!done[key] || next[key]) continue;
      const label = oldPlan.slots[it.slot].label;
      let slot = plan.slots.findIndex(s => s.label === label);
      if (slot < 0) slot = plan.slots.push({ ...oldPlan.slots[it.slot] }) - 1;
      const kept = taken.has(key) ? `${key}|finished ${it.text}` : key;
      if (taken.has(kept)) continue;
      taken.add(kept);
      plan.items.push({ ...it, slot, key: kept });
      next[kept] = done[key];
      if (done[`score|${key}`]) next[`score|${kept}`] = done[`score|${key}`];
    }
  }
  plan.items = plan.items.sort((a, b) => a.date.localeCompare(b.date)).map((it, id) => ({ ...it, id }));
  return { plan, done: next };
}

// Topics in the timetable, for the score and test pickers. A topic with planned tests keeps the test's skill.
// `key` is its oldest test that is due and has no score yet. Topics with one come first, then the most recent.
export function planTopics(plan, done, today) {
  if (!plan) return [];
  const names = {}, codes = detectSubjects(plan.items);
  for (const it of plan.items) if (isExamItem(it) && it.examId) names[it.examId] = cleanText(it.topic);
  const all = new Map(), tested = new Set();
  const exam = it => (it.examId ? names[it.examId] || it.examId : '');
  const subject = it => it.subjectId || (it.examId ? '' : subjectOf(it.text, codes) || '');
  const id = it => `${it.examId || ''}|${subject(it)}|${topicOf(it).toLowerCase()}`;
  for (const it of plan.items) if (it.activity === 'test') tested.add(id(it));
  for (const it of plan.items) {
    if (isExamItem(it) || !topicOf(it) || (tested.has(id(it)) && it.activity !== 'test')) continue;
    const k = `${id(it)}|${skillOf(it)}`;
    const t = all.get(k) || { id: k, exam: exam(it), examId: it.examId || '', subject: subject(it), subjectId: it.subjectId || '', topic: topicOf(it), skill: skillOf(it), last: '', next: '' };
    if (it.date <= today) t.last = it.date > t.last ? it.date : t.last;
    else if (!t.next || it.date < t.next) t.next = it.date;
    if (it.activity === 'test' && it.date <= today && !done[scoreKey(it)] && (!t.due || it.date < t.due)) { t.due = it.date; t.key = itemKey(it); }
    all.set(k, t);
  }
  const rank = t => (t.key ? 0 : t.last ? 1 : 2);
  return [...all.values()].sort((a, b) => rank(a) - rank(b)
    || (a.key ? a.due.localeCompare(b.due) : a.last ? b.last.localeCompare(a.last) : a.next.localeCompare(b.next)) || a.topic.localeCompare(b.topic));
}

const pct = r => `${Math.round((r.marks / r.total) * 100)}%`;

// What the outside AI needs to know to make a new timetable.
export function statusText({ plan, done, scores, today, reason }) {
  const line = it => [it.tid || itemKey(it), it.examId || '-', it.subjectId || '-', topicOf(it), skillOf(it), it.activity || 'study', it.date, `${minutesOf(it, plan) || '?'} min`].join(' | ');
  const work = plan.items.filter(it => !isExamItem(it));
  const part = (title, list) => `${title} (${list.length}):\n${list.length ? list.join('\n') : 'none'}`;
  return [
    `Today: ${today}`, reason && `Why I need a new timetable: ${reason}`,
    'Each task is: ID | exam_id | subject_id | topic | skill | activity | date | minutes',
    part('FINISHED', work.filter(it => done[itemKey(it)]).map(line)),
    part('MISSED', work.filter(it => !done[itemKey(it)] && it.date < today).map(line)),
    part('STILL PLANNED', work.filter(it => !done[itemKey(it)] && it.date >= today).map(line)),
    part('SCORES as subject_id | topic | skill | results, oldest first', groupScores(scores).map(g => `${g.subjectId || '-'} | ${g.topic} | ${g.skill} | ${g.results.map(r => `${r.date} ${r.marks}/${r.total} (${pct(r)})`).join(', ')}`)),
  ].filter(Boolean).join('\n');
}

export function fillPrompt(name, values) {
  const text = PROMPTS[name] || PROMPTS.General;
  return text.replace(/\{([^{}\n]+)\}/g, (_, k) => values[k.split(',')[0].trim()] ?? (k === 'Grammar or Vocabulary' ? name : ''))
    .replace(/^Exam: , {2}?\( ?days left\)$/m, 'Exam:').replace(/^Exam: ,.*\( days left\)$/m, 'Exam:');
}

// Fills in what the phone knows. Anything it does not know stays blank for the student.
export function promptFor({ name, topic, reason, plan, done = {}, scores = [], today, hoursPerDay, examId, subjectId }) {
  if (name === 'timetable') {
    const exams = plan ? plan.items.filter(it => isExamItem(it)) : [];
    return fillPrompt(name, {
      topics: plan ? 'see STATUS below' : '', hours_per_day: hoursPerDay ? String(hoursPerDay) : 'unknown (provisional only)',
      exam_dates: exams.map(it => `${cleanText(it.topic || it.text)} ${it.date}`).join('; '),
      status: plan ? `\n${statusText({ plan, done, scores, today, reason })}\n` : 'none',
    });
  }
  const exams = plan ? planFacts(plan, done).exams.filter(e => !e.end && e.date > today).sort((a, b) => a.date.localeCompare(b.date)) : [];
  const exam = exams.find(e => examId && e.examId === examId) || exams[0];
  const last = groupScores(scores).find(g => g.skill === name && g.topic.trim().toLowerCase() === (topic || '').trim().toLowerCase() && (!subjectId || !g.subjectId || g.subjectId === subjectId))?.last;
  return fillPrompt(name, {
    topic: topic || '', subject: subjectId || '', exam: exam?.subject || '', exam_date: exam?.date || '',
    days_left: exam ? String(Math.round((Date.parse(exam.date) - Date.parse(today)) / 864e5)) : '',
    last_score: last ? `${last.marks}/${last.total} (${pct(last)}) on ${last.date}` : 'none yet',
  });
}

const hours = min => { const h = Math.round(min / 6) / 10; return `${h} hour${h === 1 ? '' : 's'}`; };
const days = n => `${n} day${n === 1 ? '' : 's'}`;

export function alertText(a) {
  if (a.kind === 'load') {
    const sum = `${hours(a.work)} of work, ${hours(a.time)} left before ${a.exam.end ? a.exam.subject : `${a.exam.subject} (${nice(a.exam.date)})`}.`;
    if (a.level === 'ok') return ['Your plan fits', sum];
    if (a.level === 'light') return ['Your plan is getting tight', sum];
    if (a.level === 'replan') return ['Time to redo your timetable', `${sum} There is almost no room left for missed work.`];
    return ['The work no longer fits', `${sum} Get a new timetable, or choose what comes first.`];
  }
  if (a.kind === 'missed-days') return [`${days(a.days)} missed in a row`, 'If this keeps happening, get a lighter timetable.'];
  if (a.kind === 'weak-score') return [`${a.topic} needs more practice`, `Your last ${a.skill} score was ${a.last.marks} out of ${a.last.total}. A new timetable can bring the next review sooner.`];
  if (a.kind === 'test-today') return [`Test yourself today: ${a.topic}`, 'Take the test in any AI chat, then add your score.'];
  return [`No score yet: ${a.topic}`, `This test was planned for ${nice(a.date)}. Take it now, or add your score.`];
}

// What the app and the widget tell the student now, without the alerts they closed.
export function currentAlerts({ plan, done, check, hoursPerDay, today, facts = planFacts(plan, done) }) {
  const asking = unanswered(plan, done, check.missed || {}, today).length > 0;
  const all = alerts({ ...facts, scores: check.scores || [], today, since: plan.importedAt, limits: { ...LIMITS, hoursPerDay } })
    .filter(a => !(a.kind === 'missed-days' && asking));   // ask first, then warn
  return { all, open: all.filter(a => !(check.closed || []).includes(a.id)) };
}

// Exams still to come, nearest first, with the work left for each.
export function upcomingExams(plan, done, today) {
  const work = plan.items.filter(it => !isExamItem(it)), linked = work.some(it => it.examId);
  return plan.items.filter(it => isExamItem(it) && it.date >= today).map(it => {
    // Without exam IDs, everything planned up to the exam counts for it.
    const mine = work.filter(w => (linked && it.examId ? w.examId === it.examId : !linked && w.date <= it.date));
    return {
      key: itemKey(it), name: cleanText(it.topic || it.text).replace(/^EXAM\s*[:–-]?\s*/i, '') || 'Exam', date: it.date, time: it.time || '',
      review: mine.filter(w => w.activity === 'test' && w.date < it.date).map(w => w.date).sort().pop() || null,
      days: Math.round((Date.parse(it.date) - Date.parse(today)) / 864e5), total: mine.length, left: mine.filter(w => !done[itemKey(w)]),
    };
  }).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
}

const FIT = { ok: 'The plan fits', light: 'Getting tight', replan: 'Redo your timetable', critical: 'It no longer fits' };

// The Adaptive view: how full the plan is, and what to do next and why. It only reads.
// Only explicit score and missed-session actions trigger local rescheduling.
export function adaptive({ plan, done, check, hoursPerDay, today, now = '00:00', facts = planFacts(plan, done) }) {
  const timed = facts.tasks.every(t => t.done || t.minutes > 0);
  const worst = timed && hoursPerDay > 0 ? examLoads(facts.tasks, facts.exams, today, { ...LIMITS, hoursPerDay }).sort((a, b) => (b.load > a.load ? 1 : b.load < a.load ? -1 : 0))[0] : null;
  const status = !hoursPerDay ? { level: 'none', load: null, title: 'Provisional plan', text: 'Confirm daily study time in Plan to check workload.' } : worst ? { level: worst.level, load: worst.load, title: FIT[worst.level], text: alertText({ kind: 'load', ...worst })[1] }
    : timed ? { level: 'none', load: null, title: facts.exams.some(e => e.date === today) ? 'Exam today' : 'No upcoming exams', text: 'There is no later exam to plan for.' }
      : { level: 'none', load: null, title: 'Task times missing', text: 'Set the minutes for your tasks to see if the plan fits.' };

  const rows = [], used = new Set();
  const add = r => { if (r.key && used.has(r.key)) return; if (r.key) used.add(r.key); rows.push(r); };
  const { open } = currentAlerts({ plan, done, check, hoursPerDay, today, facts });
  for (const a of open.filter(x => x.level !== 'info')) { const [title, why] = alertText(a); add({ id: a.id, kind: a.kind === 'load' ? 'load' : 'warn', title, why }); }
  const time = it => it.time || plan.slots[it.slot]?.time || '';
  const work = plan.items.filter(it => !isExamItem(it) && !done[itemKey(it)]).sort((a, b) => a.date.localeCompare(b.date) || time(a).localeCompare(time(b)));
  const ahead = work.filter(it => it.date >= today);
  const next = ahead.find(it => it.date === today && time(it) >= now) || ahead[0];
  if (next) add({ id: 'next', kind: 'next', key: itemKey(next), title: topicOf(next), why: (next.moveReason ? next.moveReason + ' · ' : '') + `Next session: ${next.date === today ? 'today' : nice(next.date)}${time(next) ? `, ${time(next)}` : ''}` });
  for (const a of open.filter(x => x.level === 'info')) add({ id: a.id, kind: 'test', key: a.key, title: a.topic, why: a.kind === 'test-today' ? 'Test planned for today' : `Test from ${nice(a.date)} has no score yet` });
  for (const it of work.filter(x => x.date < today).reverse()) add({ id: `late|${itemKey(it)}`, kind: 'late', key: itemKey(it), title: topicOf(it), why: `Missed on ${nice(it.date)}` });
  return { status, rows };
}
