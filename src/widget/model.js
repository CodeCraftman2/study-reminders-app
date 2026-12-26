// Everything the home screen widget shows, worked out from what the app saved. Pure JavaScript.
import { itemKey, isExamItem, nice, progressStats } from '../parse';
import { planFacts, currentAlerts, alertText, topicOf, upcomingExams, adaptive } from '../planState';
import { groupScores } from '../planCheck';

const share = (done, total) => (total ? done / total : 0);

/** @param {{ plan: any, done?: object, check?: any, opts?: any, today: string, now?: string, tab?: string, view?: string }} input */
export function widgetModel({ plan, done = {}, check = {}, opts = {}, today, now = '00:00', tab = 'today', view = 'progress' }) {
  if (!plan?.items?.length) return { empty: true };
  const st = progressStats(plan, done, today);
  const time = it => it.time || plan.slots[it.slot]?.time || '';
  const row = it => ({ key: itemKey(it), title: it.activity === 'test' ? `Test: ${topicOf(it)}` : topicOf(it), time: time(it), date: it.date, done: !!done[itemKey(it)], test: it.activity === 'test' });
  const work = plan.items.filter(it => !isExamItem(it)).sort((a, b) => a.date.localeCompare(b.date) || time(a).localeCompare(time(b)));
  const count = list => ({ done: list.filter(it => done[itemKey(it)]).length, total: list.length });
  const mine = work.filter(it => it.date === today), past = work.filter(it => it.date < today);
  const c = { today: count(mine), past: count(past), overall: count(work) };
  for (const x of Object.values(c)) x.share = share(x.done, x.total);

  // Next: the first open task from now on today, else any open one today, else the next planned day.
  // With only overdue work left, it is the latest overdue task, so nothing says "All done" too early.
  const open = work.filter(it => !done[itemKey(it)] && it.date >= today);
  const next = open.find(it => it.date === today && time(it) >= now) || open[0];
  const missed = past.filter(it => !done[itemKey(it)]), late = !next && missed.length > 0;
  const show = next || missed[missed.length - 1];
  const facts = planFacts(plan, done), exams = upcomingExams(plan, done, today);
  const near = exams[0], exam = near && { name: near.name, days: near.days };
  const hoursPerDay = opts.hoursConfirmed ? opts.hoursPerDay : null;
  // Tests waiting for a score are left out: the task list already shows them.
  const alert = currentAlerts({ plan, done, check, hoursPerDay, today, facts }).open.find(a => a.level !== 'info');
  const groups = st.subjects.length ? st.subjects : st.examGroups;
  const head = {
    today: c.today.total ? [`Day ${st.daysSoFar} / ${st.studyDays}`, `${c.today.done} / ${c.today.total} tasks complete`] : ['No tasks today', `${c.overall.done} / ${c.overall.total} of the plan done`],
    past: ['Past days', c.past.total ? `${c.past.done} / ${c.past.total} tasks complete` : 'Nothing planned before today'],
    overall: ['Whole plan', `${c.overall.done} / ${c.overall.total} tasks complete`],
  };
  const shown = tab === 'today' && !c.today.total ? c.overall : c[tab] || c.today;
  return {
    view, tab, title: head[tab]?.[0] || head.today[0], sub: head[tab]?.[1] || head.today[1], share: shown.share,
    todayCount: c.today, overall: c.overall,
    tasks: { today: mine.map(row), past: past.filter(it => !done[itemKey(it)]).reverse().map(row), overall: [] }[tab] || mine.map(row),
    today: mine.map(row),
    late: [...missed].reverse().map(row),
    exams: exams.map(e => ({ ...e, left: e.left.length })),
    examTasks: near ? [...near.left].sort((a, b) => a.date.localeCompare(b.date) || time(a).localeCompare(time(b))).map(row) : [],
    adapt: adaptive({ plan, done, check, hoursPerDay, today, now, facts }),
    // Layouts without tabs always show this, whatever tab was chosen at a larger size.
    compact: c.today.total ? { share: c.today.share, scope: 'today' } : { share: c.overall.share, scope: 'plan' },
    next: show && { ...row(show), day: show.date === today ? '' : nice(show.date), late, others: late ? missed.length - 1 : 0 },
    exam, noExam: facts.exams.some(e => !e.end) ? 'No upcoming exams' : 'No exam in this plan',
    streak: st.streak, fullDays: st.fullDays, studyDays: st.studyDays, fullSoFar: st.fullSoFar, daysSoFar: st.daysSoFar,
    behind: missed.length, ready: groupScores(check.scores || []).filter(g => g.state === 'ready').length,
    groups: groups.map(g => ({ name: g.name, done: g.done, total: g.total })),
    alert: alert ? { title: alertText(alert)[0], urgent: alert.level === 'critical' || alert.level === 'replan' } : null,
  };
}
