// Everything the home screen widget shows, worked out from what the app saved. Pure JavaScript.
import { itemKey, isExam, nice, progressStats, cleanText } from '../parse';
import { planFacts, currentAlerts, alertText, topicOf } from '../planState';
import { groupScores } from '../planCheck';

const share = (done, total) => (total ? done / total : 0);

export function widgetModel({ plan, done = {}, check = {}, opts = {}, today, now = '00:00', tab = 'today' }) {
  if (!plan?.items?.length) return { empty: true };
  const st = progressStats(plan, done, today);
  const time = it => it.time || plan.slots[it.slot]?.time || '';
  const row = it => ({ key: itemKey(it), title: it.activity === 'test' ? `Test: ${topicOf(it)}` : topicOf(it), time: time(it), date: it.date, done: !!done[itemKey(it)], test: it.activity === 'test' });
  const work = plan.items.filter(it => !isExam(it.text)).sort((a, b) => a.date.localeCompare(b.date) || time(a).localeCompare(time(b)));
  const count = list => ({ done: list.filter(it => done[itemKey(it)]).length, total: list.length });
  const mine = work.filter(it => it.date === today), past = work.filter(it => it.date < today);
  const c = { today: count(mine), past: count(past), overall: count(work) };
  for (const x of Object.values(c)) x.share = share(x.done, x.total);

  // Next: the first open task from now on today, else any open one today, else the next planned day.
  const open = work.filter(it => !done[itemKey(it)] && it.date >= today);
  const next = open.find(it => it.date === today && time(it) >= now) || open[0];
  const { exams } = planFacts(plan, done);
  const coming = exams.filter(e => !e.end && e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const exam = coming && { name: cleanText(coming.subject).replace(/^EXAM\s*[:–-]?\s*/i, '') || 'Exam', days: Math.round((Date.parse(coming.date) - Date.parse(today)) / 864e5) };
  // Tests waiting for a score are left out: the task list already shows them.
  const alert = currentAlerts({ plan, done, check, hoursPerDay: opts.hoursPerDay || 2, today }).open.find(a => a.level !== 'info');
  const planned = st.days.filter(d => d.items.some(it => !isExam(it.text)));
  const groups = st.subjects.length ? st.subjects : st.examGroups;
  const head = {
    today: c.today.total ? [`Day ${planned.filter(d => d.date <= today).length} / ${planned.length}`, `${c.today.done} / ${c.today.total} tasks complete`] : ['No tasks today', `${c.overall.done} / ${c.overall.total} of the plan done`],
    past: ['Past days', c.past.total ? `${c.past.done} / ${c.past.total} tasks complete` : 'Nothing planned before today'],
    overall: ['Whole plan', `${c.overall.done} / ${c.overall.total} tasks complete`],
  };
  const shown = tab === 'today' && !c.today.total ? c.overall : c[tab] || c.today;
  return {
    tab, title: head[tab]?.[0] || head.today[0], sub: head[tab]?.[1] || head.today[1], share: shown.share,
    todayCount: c.today, overall: c.overall,
    tasks: { today: mine.map(row), past: past.filter(it => !done[itemKey(it)]).reverse().map(row), overall: [] }[tab] || mine.map(row),
    today: mine.map(row),
    next: next && { ...row(next), day: next.date === today ? '' : nice(next.date) },
    exam, streak: st.streak, fullDays: st.days.filter(d => d.date <= today && d.total && d.done === d.total).length, daysSoFar: st.days.filter(d => d.date <= today).length,
    behind: past.length - c.past.done, ready: groupScores(check.scores || []).filter(g => g.state === 'ready').length,
    groups: groups.map(g => ({ name: g.name, done: g.done, total: g.total })),
    alert: alert ? { title: alertText(alert)[0], urgent: alert.level === 'critical' || alert.level === 'replan' } : null,
  };
}
