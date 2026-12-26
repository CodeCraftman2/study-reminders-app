import { isExamItem, itemKey } from './parse';
import { addDays, LIMITS } from './planCheck';
import { minutesOf, skillOf, topicOf } from './planState';

const lower = s => (s || '').trim().toLowerCase();
const sameTopic = (a, b) => lower(topicOf(a)) === lower(topicOf(b)) &&
  lower(a.subjectId) === lower(b.subjectId) && lower(a.examId) === lower(b.examId);
const byDate = (a, b) => a.date.localeCompare(b.date);

// Only explicit student actions can move a session. Keep its key and clock time.
export function adjustPlan(plan, done, today, hours, missed = [], score = null) {
  const items = [...plan.items];
  const exams = items.filter(isExamItem).sort(byDate);
  const work = items.filter(it => !isExamItem(it));
  const changed = [], blocked = [];
  const start = it => {
    const [h, m] = (it.time || plan.slots[it.slot]?.time || '').split(':').map(Number);
    return h * 60 + m;
  };
  const fits = (it, date) => {
    const duration = minutesOf(it, plan), from = start(it);
    if (!hours || !duration || !Number.isFinite(from) || from + duration > 1440) return false;
    let used = duration;
    for (const other of items) {
      if (other === it || other.date !== date) continue;
      const n = minutesOf(other, plan), at = start(other);
      if (isExamItem(other) || !n || !Number.isFinite(at) || sameTopic(it, other)) return false;
      if (at < from + duration && from < at + n) return false;
      used += n;
    }
    return used <= hours * 60 * LIMITS.lightLoad;
  };
  const move = (it, first, direction, limit, reason) => {
    const exam = exams.find(e => it.examId ? lower(e.examId) === lower(it.examId) : e.date > it.date);
    const deadline = [exam?.date, it.deadline, limit].filter(Boolean).sort()[0];
    // Do not infer an unlimited planning horizon from a missing exam.
    if (hours && deadline && /^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
      for (let d = first; d > today && d < deadline; d = addDays(d, direction)) {
        if (direction < 0 && d <= it.date) break;
        if (fits(it, d)) {
          items[items.indexOf(it)] = { ...it, date: d, movedFrom: it.date, moveReason: reason };
          changed.push(topicOf(it) + ' → ' + d);
          return;
        }
        if (Math.abs(Date.parse(d) - Date.parse(first)) >= 365 * 86400000) break;
      }
    }
    blocked.push(topicOf(it));
  };
  for (const it of [...missed].sort(byDate)) {
    if (!work.includes(it) || it.date >= today || done[itemKey(it)]) continue;
    const next = work.filter(w => sameTopic(w, it) && w.date >= today).sort(byDate)[0];
    move(it, addDays(today, 1), 1, next?.date, 'Missed session');
  }
  if (score && score.total > 0) {
    const source = work.find(w => itemKey(w) === score.key);
    const candidates = work.filter(w => w.activity === 'test' && w.date > today && !done[itemKey(w)] &&
      lower(topicOf(w)) === lower(score.topic) && skillOf(w) === score.skill &&
      (!score.subjectId || lower(w.subjectId) === lower(score.subjectId)) &&
      (!score.examId || lower(w.examId) === lower(score.examId)) &&
      (!source || sameTopic(w, source))).sort(byDate);
    const [next, later] = candidates;
    const ratio = score.marks / score.total;
    if (next && candidates.every(w => sameTopic(w, next))) {
      const gap = Math.round((Date.parse(next.date) - Date.parse(today)) / 86400000);
      const prior = work.filter(w => sameTopic(w, next) && w.date < next.date && w.date > today).sort(byDate).pop();
      if (ratio < LIMITS.weakScore && gap > 1 && (later || !exams.some(e => e.date === addDays(next.date, 1) && (!next.examId || e.examId === next.examId)))) {
        const target = addDays(today, Math.max(1, Math.floor(gap / 2)));
        const first = prior && prior.date >= target ? addDays(prior.date, 1) : target;
        move(next, first, 1, next.date, 'Extra practice after a low score');
      } else if (ratio > LIMITS.strongScore && later) {
        // Never postpone the last review or pass another review.
        const last = [addDays(today, Math.ceil(gap * 1.5)), addDays(later.date, -1)].sort()[0];
        if (last > next.date) move(next, last, -1, later.date, 'Longer gap after a strong score');
      }
    }
  }
  return { plan: changed.length ? { ...plan, items } : plan, changed, blocked };
}
