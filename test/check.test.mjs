// Run: npm test   (plain Node 22.15 or later; the phone parts are replaced by small stand-ins)
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const phone = { list: new Map(), failOn: null, log: [], store: {} };
globalThis.__phone = phone;
const stub = code => 'data:text/javascript,' + encodeURIComponent(code);
const STUBS = {
  'react-native': stub('export const Platform = { OS: "android" };'),
  '@react-native-async-storage/async-storage': stub('const s = __phone.store; export default { getItem: async k => { if (__phone.readFail && __phone.readFail(k)) throw new Error("disk busy"); return s[k] ?? null; }, setItem: async (k, v) => { s[k] = v; }, removeItem: async k => { delete s[k]; } };'),
  'expo-notifications': stub(`const p = __phone;
    export const setNotificationHandler = () => {}, setNotificationChannelAsync = async () => {};
    export const AndroidImportance = {}, AndroidNotificationVisibility = {}, AndroidNotificationPriority = {}, SchedulableTriggerInputTypes = { DATE: 'date' };
    export const scheduleNotificationAsync = async r => { p.log.push('add ' + r.identifier); if (p.failOn && p.failOn(r.identifier)) throw new Error('phone said no'); p.list.set(r.identifier, r); };
    export const getAllScheduledNotificationsAsync = async () => [...p.list.values()].map(r => ({ identifier: r.identifier, content: r.content }));
    export const cancelScheduledNotificationAsync = async id => { p.log.push('drop ' + id); p.list.delete(id); };
    export const cancelAllScheduledNotificationsAsync = async () => p.list.clear();`),
};
registerHooks({ resolve(spec, ctx, next) {
  if (STUBS[spec]) return { url: STUBS[spec], shortCircuit: true };
  if (spec.startsWith('.') && !/\.m?js$/.test(spec) && existsSync(fileURLToPath(new URL(spec + '.js', ctx.parentURL)))) return next(spec + '.js', ctx);
  return next(spec, ctx);
} });

const { parseCSV, buildFromTable, buildEvents, withKeys, itemKey, iso, progressStats } = await import('../src/parse.js');
const { LIMITS, addDays, examLoads, loadLevel, missedStreak, readiness, groupScores, alerts } = await import('../src/planCheck.js');
const { planFacts, planTopics, upcomingExams, adaptive, unanswered, replacePlan, promptFor } = await import('../src/planState.js');
const { widgetModel } = await import('../src/widget/model.js');
const { applySchedule, topUp, clearAll } = await import('../src/scheduler.js');
const { KEYS, tick, widgetState, chooseTab, chooseView, forgetWidget } = await import('../src/widget/state.js');
const { createRequests } = await import('../src/requests.js');
const { readSaved, setAside } = await import('../src/store.js');
const { VIEWS, stepView, viewLink, viewFromLink, swipeStep } = await import('../src/views.js');

const T = '2027-01-01';
const mk = (n, minutes, extra = {}) => ({ date: addDays(T, n), minutes, done: false, ...extra });
const exam = [{ subject: 'A', date: addDays(T, 10) }];   // 10 days x 2 h = 20 h

/* load: 80 / 90 / 100 */
assert.deepEqual([0.8, 0.81, 0.89, 0.9, 1, 1.01].map(x => loadLevel(x)), ['ok', 'light', 'light', 'replan', 'replan', 'critical']);
const ex = b => examLoads([mk(-1, b * 60), mk(1, 900)], exam, T)[0];
assert.equal(ex(1).level, 'ok'); assert.equal(ex(2).level, 'light'); assert.equal(ex(3).level, 'replan'); assert.equal(ex(6).level, 'critical');
assert.equal(examLoads([mk(0, 60)], [{ subject: 'A', date: addDays(T, 1) }], T, { ...LIMITS, hoursPerDay: 0 })[0].load, Infinity);
assert.equal(examLoads([], exam, T)[0].level, 'ok');
const plan80 = Array.from({ length: 30 }, (_, i) => mk(i, 96));
const at = k => examLoads(plan80, [{ subject: 'A', date: addDays(T, 30) }], addDays(T, k))[0].level;
assert.deepEqual([0, 1, 3, 4, 6, 7].map(at), ['ok', 'light', 'light', 'replan', 'replan', 'critical']);
const two = [{ subject: 'A', date: addDays(T, 1) }, { subject: 'B', date: addDays(T, 20) }];
const l2 = examLoads([mk(-1, 600, { subject: 'B' }), mk(0, 60, { subject: 'A' })], two, T);
assert.equal(l2[0].level, 'ok'); assert.equal(l2[1].backlog, 600);
assert.equal(examLoads([mk(0, 120, { done: true, doneOn: T })], exam, T)[0].time, 1080);

/* streak and readiness */
assert.equal(missedStreak([mk(-4, 30, { done: true, doneOn: addDays(T, -4) }), mk(-3, 30), mk(-1, 30)], T), 2);
const s = (n, marks, total = 10, questions = 10) => ({ date: addDays(T, n), marks, total, questions });
assert.equal(readiness([]), 'untested'); assert.equal(readiness([s(0, 9), s(0, 9)]), 'almost');
assert.equal(readiness([s(0, 9), s(3, 8.5)]), 'ready'); assert.equal(readiness([s(0, 9), s(3, 8)]), 'almost');
assert.equal(readiness([s(0, 9), s(3, 4)]), 'not-ready'); assert.equal(readiness([s(0, 9, 10, 2), s(3, 9, 10, 2)]), 'too-few');            // 10 marks, but only 2 questions
assert.equal(readiness([s(0, 4, 4, 8), s(3, 4, 4, 8)]), 'ready');                  // 4 marks over 8 questions
assert.equal(readiness([s(0, 9), s(3, 5), s(3, 9)]), 'almost');                    // a same-day retake does not hide the 5
assert.equal(readiness([s(0, 9), s(3, 9), s(3, 9)]), 'ready');
assert.equal(readiness([s(0, 9), s(2, 6), s(3, 9)]), 'almost');
assert.equal(readiness([s(0, 9, 10, null), s(3, 9, 10, null)], 'Writing'), 'ready');

/* the new one-row-per-task file */
const csv = `task_id,exam_id,deadline,date,start_local,minutes,topic,skill,activity
t1,PHY,2027-01-11,2026-12-31,18:00,45,Optics,General,study
t2,PHY,2027-01-11,2026-12-31,18:00,30,Waves,General,study
t3,PHY,2027-01-11,2027-01-02,07:30,30,Optics,Objective,test
t4,ENG,2027-01-15,2027-01-03,,60,Policy essay,Writing,study
x1,PHY,2027-01-11,2027-01-11,10:00,180,Physics,General,exam
x2,ENG,2027-01-15,2027-01-15,10:00,180,English,General,exam
bad,,,soon,,10,Nope,General,study`;
const p = buildFromTable(parseCSV(csv), 'new.csv');
assert.equal(p.items.length, 6); assert.deepEqual(p.skipped, [8]);
assert.deepEqual(p.items.map(itemKey), ['id:t1', 'id:t2', 'id:t3', 'id:t4', 'id:x1', 'id:x2']);
const f = planFacts(p, {});
assert.equal(f.tasks.length, 4); assert.equal(f.exams.length, 2); assert.equal(f.tests.length, 1);
assert.equal(examLoads(f.tasks, f.exams, T)[0].work, 105);      // the essay belongs to the later exam
/* subjects come from exam_id, not from capital letters in a topic */
assert.deepEqual(progressStats(p, {}, T).examGroups.map(x => [x.name, x.total]), [['PHY', 3], ['ENG', 1]]);
assert.deepEqual(progressStats(p, {}, T).subjects, []);
/* the bug: two tasks at the same date and time are ticked separately */
assert.deepEqual(unanswered(p, { 'id:t1': T }, {}, T).map(i => i.topic), ['Waves']);

/* score picker: topics from the timetable, tests waiting for a score first */
const tp = planTopics(p, {}, '2027-01-02');
assert.deepEqual(tp.map(t => [t.exam, t.topic, t.skill, t.key]), [['Physics', 'Optics', 'Objective', 'id:t3'], ['Physics', 'Waves', 'General', undefined], ['English', 'Policy essay', 'Writing', undefined]]);
assert.equal(planTopics(p, { 'score|id:t3': T }, '2027-01-02').find(t => t.topic === 'Optics').key, undefined);
assert.deepEqual(planTopics(null, {}, T), []);

/* subject_id is separate from exam_id */
const sub = buildFromTable(parseCSV(`task_id,exam_id,subject_id,deadline,date,start_local,minutes,topic,skill,activity
a1,RBI,Quant,2027-01-20,2026-12-30,19:00,30,Sets,Objective,test
a2,RBI,REASONING,2027-01-20,2026-12-31,19:00,30,Sets,Objective,test
a3,BHEL,QUANT,2027-01-25,2027-01-03,19:00,30,Ratio,General,study
x1,RBI,,2027-01-20,2027-01-20,10:00,120,RBI Paper 1,Objective,exam
x2,BHEL,,2027-01-25,2027-01-25,10:00,120,BHEL CBT,Objective,exam`), 's');
const ss = progressStats(sub, { 'id:a1': T }, T);
assert.deepEqual(ss.subjects.map(x => [x.name, x.done, x.total]), [['Quant', 1, 2], ['REASONING', 0, 1]]);
assert.deepEqual(ss.examGroups.map(x => [x.name, x.done, x.total]), [['RBI', 1, 2], ['BHEL', 0, 1]]);
assert.deepEqual(planTopics(sub, {}, T).map(t => [t.exam, t.subject, t.topic, t.key]), [['RBI Paper 1', 'Quant', 'Sets', 'id:a1'], ['RBI Paper 1', 'REASONING', 'Sets', 'id:a2'], ['BHEL CBT', 'Quant', 'Ratio', undefined]]);
const sc = (subjectId, marks) => ({ topic: 'Sets', skill: 'Objective', subjectId, date: T, marks, total: 10, questions: 10 });
assert.equal(groupScores([sc('Quant', 9), sc('REASONING', 3)]).length, 2);       // same topic name, two subjects
assert.equal(groupScores([sc('Quant', 9), sc('', 8)]).length, 1);                 // an older score without a subject
assert.equal(groupScores([sc('Quant', 9), sc('REASONING', 3), sc('', 8)]).length, 3);
const sp = promptFor({ name: 'Objective', topic: 'Sets', subjectId: 'REASONING', examId: 'RBI', plan: sub, scores: [sc('Quant', 9), sc('REASONING', 3)], today: T });
assert.ok(sp.includes('Subject: REASONING') && sp.includes('Last score: 3/10') && sp.includes('Exam: RBI Paper 1'));
assert.ok(promptFor({ name: 'timetable', plan: sub, today: T, hoursPerDay: 2 }).includes('a2 | RBI | REASONING | Sets'));

/* old files: same ticks as before, separate ticks for tasks that shared a slot, no made-up minutes */
const oldPlan = withKeys({ slots: [{ label: 'Main', short: 'Main', time: '10:00', on: true }], items: [
  { id: 0, date: '2027-01-01', slot: 0, text: 'AAA', on: true }, { id: 1, date: '2027-01-02', slot: 0, text: 'BBB', on: true }, { id: 2, date: '2027-01-02', slot: 0, text: 'CCC', on: true }] });
assert.equal(itemKey(oldPlan.items[0]), '2027-01-01|0');
assert.equal(new Set(oldPlan.items.map(itemKey)).size, 3);
assert.deepEqual(withKeys(oldPlan), oldPlan);
const of = planFacts(oldPlan, {});
assert.equal(of.tasks[0].minutes, null); assert.equal(of.exams[0].end, true);
assert.ok(!alerts({ ...of, today: T }).some(a => a.kind === 'load'));

/* alerts */
const base = { ...f, today: '2027-01-04', scores: [{ topic: 'Optics', skill: 'Objective', date: '2027-01-03', marks: 3, total: 10, questions: 10 }] };
const a = alerts(base);
assert.deepEqual(a.map(x => x.kind), ['missed-days', 'weak-score', 'score-missing']);
assert.equal(a[2].prompt, 'Objective');
assert.ok(!alerts({ ...base, since: '2027-01-04' }).some(x => x.kind === 'weak-score'));
assert.deepEqual(alerts(base).map(x => x.id), a.map(x => x.id));   // same situation, same id

/* a new timetable: finished work and scores stay, ticks follow only the same task */
const next = buildFromTable(parseCSV(csv.replace('t1,PHY,2027-01-11,2026-12-31', 't9,PHY,2027-01-11,2027-01-05').replace('Waves', 'Heat')), 'next.csv');
const r = replacePlan(p, next, { 'id:t1': T, 'id:t2': T, 'id:t3': T, 'score|id:t3': T }, true);
assert.equal(r.plan.items.length, 8);
assert.ok(!r.done['id:t2']); assert.ok(r.done['id:t2|finished Waves']); assert.ok(r.done['score|id:t3']);
assert.equal(new Set(r.plan.items.map(itemKey)).size, 8);
assert.equal(replacePlan(p, next, { 'id:t1': T }, false).plan.items.length, 6);

/* prompts */
const tt = promptFor({ name: 'timetable', plan: p, done: { 'id:t1': T }, scores: base.scores, today: T, hoursPerDay: 2.5, reason: 'Behind' });
for (const x of ['Hours per day: 2.5', 't1 | PHY | - | Optics', 'Why I need a new timetable: Behind', '3/10 (30%)', 'Physics 2027-01-11', 'MISSED (1)']) assert.ok(tt.includes(x), x);
const q = promptFor({ name: 'Vocabulary', topic: 'Policy words', plan: p, scores: [], today: T, examId: 'ENG' });
assert.ok(q.includes('Exam: English, 2027-01-15 (14 days left)')); assert.ok(q.includes('Test type: Vocabulary'));
for (const n of ['timetable', 'General', 'Objective', 'Grammar', 'Vocabulary', 'Comprehension', 'Reading', 'Writing', 'Typing']) {
  assert.ok(!/\{[^}]*\}|undefined|NaN/.test(promptFor({ name: n, plan: null, today: T, hoursPerDay: 2 })), n);
}

/* widget: numbers come from the same plan, ticks and scores as the app */
const wm = (o = {}) => widgetModel({ plan: p, done: {}, check: { scores: [] }, opts: { hoursPerDay: 2 }, today: '2027-01-02', now: '08:00', ...o });
assert.deepEqual(widgetModel({ plan: null, today: T }), { empty: true });
let w = wm();
assert.deepEqual([w.title, w.sub, w.share, w.behind], ['Day 2 / 3', '0 / 1 tasks complete', 0, 2]);
assert.deepEqual(w.exam, { name: 'Physics', days: 9 });
assert.deepEqual([w.next.title, w.next.time, w.next.day], ['Test: Optics', '07:30', '']);
w = wm({ done: { 'id:t3': '2027-01-02' } });
assert.deepEqual([w.share, w.next.title, w.next.day], [1, 'Policy essay', 'Sun 3 Jan']);
assert.deepEqual(wm({ tab: 'past' }).tasks.map(t => t.title).sort(), ['Optics', 'Waves']);
assert.deepEqual(wm({ tab: 'overall' }).groups.map(g => g.name), ['PHY', 'ENG']);
assert.equal(wm({ today: '2027-01-05' }).title, 'No tasks today');
assert.equal(wm({ today: '2027-01-11' }).exam.days, 0);
assert.equal(wm({ today: '2028-01-01' }).exam, undefined);

/* reminders: change only what differs, survive a failure */
const far = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const mkPlan = (time2 = '10:00') => withKeys({ slots: [{ label: 'Main', short: 'Main', time: '10:00', on: true }], items: [3, 4, 5].map((n, id) => ({ id, tid: `r${n}`, date: far(n), slot: 0, text: `Task ${n}`, time: n === 4 ? time2 : null, on: true })) });
const ev = pl => buildEvents(pl, { preMin: 0, brief: false });
let res = await applySchedule(ev(mkPlan()), 'x', {});
assert.equal(res.scheduled, 3); assert.equal(phone.list.size, 4);   // 3 tasks + the two-day check-in
phone.log.length = 0; await topUp({}); assert.deepEqual(phone.log, []);
await topUp({ 'id:r3': true }); assert.equal(phone.log.length, 1); assert.match(phone.log[0], /^drop .*r3$/);
phone.log.length = 0; phone.failOn = () => true;
await assert.rejects(applySchedule(ev(mkPlan('12:00')), 'x', { 'id:r3': true }), /still on/);
assert.ok([...phone.list.keys()].some(k => k.includes('10:00-id:r4')));   // the old reminder is still there
phone.failOn = null; await topUp({ 'id:r3': true });
assert.ok([...phone.list.keys()].some(k => k.includes('12:00-id:r4')) && ![...phone.list.keys()].some(k => k.includes('10:00-id:r4')));
/* one replacement works and another fails: each task keeps exactly one reminder */
const both = t => withKeys({ slots: [{ label: 'Main', short: 'Main', time: t, on: true }], items: [3, 4].map((n, id) => ({ id, tid: `r${n}`, date: far(n), slot: 0, text: `Task ${n}`, on: true })) });
await applySchedule(ev(both('08:00')), 'x', {});
phone.failOn = id => id.includes('r4');
res = await applySchedule(ev(both('09:00')), 'x', {});
const ofTask = k => [...phone.list.keys()].filter(id => id.includes(k)).map(id => id.match(/\d\d:\d\d/)[0]);
assert.equal(res.failed, 1); assert.deepEqual(ofTask('r3'), ['09:00']); assert.deepEqual(ofTask('r4'), ['08:00']);
phone.failOn = null; await topUp({}); assert.deepEqual(ofTask('r4'), ['09:00']);
await Promise.all([topUp({}), topUp({ 'id:r3': true })]); assert.equal([...phone.list.keys()].filter(k => k.includes('r3')).length, 0);

/* #1 an unreadable schedule must not cancel anything */
const SCHEDULE = 'study-reminders/schedule';
const kept = [...phone.list.keys()], good = phone.store[SCHEDULE];
for (const bad of ['{oops', '[]', '{"events":5}']) {
  phone.store[SCHEDULE] = bad;
  await assert.rejects(topUp({}), { name: 'StoreError', damaged: true });
  assert.deepEqual([...phone.list.keys()], kept);
}
phone.store[SCHEDULE] = good; phone.readFail = k => k === SCHEDULE;
await assert.rejects(topUp({}), { name: 'StoreError', damaged: false });
assert.deepEqual([...phone.list.keys()], kept);
phone.readFail = null; await topUp({});                                   // it works again by itself
phone.store[SCHEDULE] = '{oops'; await clearAll(); assert.equal(phone.list.size, 0);   // "Remove all" still removes

/* #2 a widget tick never overwrites ticks it could not read */
const five = JSON.stringify({ a: T, b: T, c: T });
phone.store[KEYS.done] = five; phone.readFail = k => k === KEYS.done;
await assert.rejects(tick('d'), { name: 'StoreError' }); assert.equal(phone.store[KEYS.done], five);
phone.readFail = null; phone.store[KEYS.done] = '{"a":';
await assert.rejects(tick('d'), { damaged: true }); assert.equal(phone.store[KEYS.done], '{"a":');
await assert.rejects(widgetState(1), { damaged: true });
await setAside(KEYS.done); assert.equal(await readSaved(KEYS.done), null); assert.equal(phone.store[KEYS.done + '/damaged'], '{"a":');
await tick('d'); assert.deepEqual(Object.keys(JSON.parse(phone.store[KEYS.done])), ['d']);   // the first tick ever
await Promise.all([tick('e'), tick('f')]); assert.deepEqual(Object.keys(JSON.parse(phone.store[KEYS.done])), ['d', 'e', 'f']);

/* #3 "All done" only when it is */
const everything = Object.fromEntries(p.items.map(i => [itemKey(i), T]));
const late = wm({ today: '2028-01-01' });
assert.deepEqual([late.next.late, late.next.title, late.next.others, late.behind], [true, 'Policy essay', 3, 4]);
assert.equal(wm({ today: '2028-01-01', done: everything }).next, undefined);
const soon = wm({ today: '2026-12-01' }); assert.deepEqual([soon.next.late, soon.behind], [false, 0]);

/* #4 one rule for totals in the app and the widget: exams are not tasks */
const only = keep => ({ ...p, items: p.items.filter(keep) }), isEx = i => i.activity === 'exam';
for (const [pl, total] of [[p, 4], [only(isEx), 0], [only(i => !isEx(i)), 4]]) for (const d of [{}, { 'id:t1': T, 'id:x1': T }, everything]) {
  const app = progressStats(pl, d, '2027-01-02'), wid = wm({ plan: pl, done: d });
  assert.equal(app.total, total);
  assert.deepEqual([app.done, app.total, app.pct], [wid.overall.done, wid.overall.total, wid.overall.share]);
  assert.deepEqual([app.streak, app.fullDays, app.studyDays, app.fullSoFar, app.daysSoFar], [wid.streak, wid.fullDays, wid.studyDays, wid.fullSoFar, wid.daysSoFar]);
}
assert.equal(progressStats(p, { 'id:t1': T, 'id:t2': T, 'id:t3': T, 'id:t4': T }, '2027-01-20').pct, 1);

/* #5 exam days neither break a streak nor count as study days */
const run3 = buildFromTable(parseCSV(`task_id,exam_id,date,minutes,topic,skill,activity
s1,E,2027-01-01,30,One,General,study
e1,E,2027-01-02,60,Paper 1,General,exam
s2,F,2027-01-03,30,Two,General,study
e2,F,2027-01-03,60,Paper 2,General,exam
s3,F,2027-01-04,30,Three,General,study`), 'r');
const ticks = { 'id:s1': T, 'id:s2': T, 'id:s3': T };
const st5 = progressStats(run3, ticks, '2027-01-04');
assert.deepEqual([st5.streak, st5.fullDays, st5.studyDays, st5.daysSoFar], [3, 3, 3, 3]);
assert.equal(progressStats(run3, { 'id:s1': T, 'id:s3': T }, '2027-01-04').streak, 1);

/* #6 past exams are not "no exam" */
assert.deepEqual(['2027-01-14', '2027-01-15', '2027-01-16'].map(today => { const m = wm({ today }); return m.exam ? m.exam.days : m.noExam; }), [1, 0, 'No upcoming exams']);
assert.equal(wm({ plan: only(i => !isEx(i)) }).noExam, 'No exam in this plan');

/* #7 layouts without tabs show today, or the whole plan by name, whatever tab is saved. Each widget keeps its own tab */
const some = { 'id:t1': T };
assert.deepEqual(['past', 'today', 'overall'].map(tab => wm({ tab, done: some }).compact), Array(3).fill({ share: 0, scope: 'today' }));
assert.notEqual(wm({ tab: 'past', done: some }).share, wm({ tab: 'today', done: some }).share);
assert.deepEqual(wm({ today: '2027-01-05', done: some }).compact, { share: 0.25, scope: 'plan' });
await chooseTab(1, 'past'); await chooseTab(2, 'overall');
assert.deepEqual([(await widgetState(1)).tab, (await widgetState(2)).tab, (await widgetState(3)).tab], ['past', 'overall', 'today']);

/* #8 PDF answers and timers belong to their own request */
const wait = ms => new Promise(r => setTimeout(r, ms));
const q8 = createRequests(60, 'timed out'), sent = [];
const first = q8.start(id => sent.push(id)); q8.settle({ id: sent[0], ok: true, pages: ['A'] }); assert.deepEqual(await first, ['A']);
await wait(35);
const second = q8.start(id => sent.push(id)); await wait(40);            // A's 60 ms are over, B's are not
assert.equal(q8.settle({ id: sent[0], ok: true, pages: ['late A'] }), false);
q8.settle({ id: sent[1], ok: true, pages: ['B'] }); assert.deepEqual(await second, ['B']);
const third = q8.start(id => sent.push(id)); await assert.rejects(third, /timed out/);
const fourth = q8.start(id => sent.push(id)); assert.equal(q8.settle({ id: sent[2], ok: true, pages: ['late C'] }), false);
q8.settle({ id: sent[3], ok: false, error: 'not a PDF' }); await assert.rejects(fourth, /not a PDF/);
await assert.rejects(q8.start(() => { throw new Error('not ready'); }), /not ready/);

/* views: Progress, Countdown, Adaptive and round again, in the app and on the widget */
assert.deepEqual([stepView('progress', 1), stepView('countdown', 1), stepView('adaptive', 1), stepView('progress', -1), stepView('unknown', 1)], ['countdown', 'adaptive', 'progress', 'adaptive', 'countdown']);
assert.deepEqual([[-80, 5], [80, 5], [-30, 0], [-80, 60], [5, 90]].map(([dx, dy]) => swipeStep({ dx, dy })), [1, -1, 0, 0, 0]);
assert.deepEqual(VIEWS.map(v => viewFromLink(viewLink(v))), VIEWS);
assert.deepEqual([null, '', 'https://x.y/countdown', 'studyreminders://other', 'studyreminders://countdown/x'].map(viewFromLink), Array(5).fill(null));

/* each widget remembers its own view and tab; changing them touches no saved study data */
const savedBefore = JSON.stringify([phone.store[KEYS.plan], phone.store[KEYS.done], phone.store[KEYS.check]]);
await chooseView(1, 'countdown'); await chooseView(2, 'adaptive'); await chooseTab(1, 'past');
assert.deepEqual((await Promise.all([1, 2, 3].map(id => widgetState(id)))).map(w => [w.view, w.tab]), [['countdown', 'past'], ['adaptive', 'overall'], ['progress', 'today']]);
await chooseView(1, 'progress'); assert.deepEqual([(await widgetState(1)).tab, (await widgetState(2)).view], ['past', 'adaptive']);
await forgetWidget(1); assert.deepEqual([(await widgetState(1)).tab, (await widgetState(1)).view, (await widgetState(2)).view], ['today', 'progress', 'adaptive']);
assert.equal(JSON.stringify([phone.store[KEYS.plan], phone.store[KEYS.done], phone.store[KEYS.check]]), savedBefore);

/* Countdown: upcoming exams with the work left for each */
assert.deepEqual(upcomingExams(run3, { 'id:s2': T }, '2027-01-02').map(e => [e.name, e.days, e.left.length, e.total]), [['Paper 1', 0, 1, 1], ['Paper 2', 1, 1, 2]]);
assert.deepEqual(upcomingExams(run3, {}, '2027-01-04'), []);

/* Adaptive: next session, then missed work, with reasons. It never changes the plan or the ticks */
const frozen = JSON.stringify([run3, { 'id:s1': T }]);
const ad = adaptive({ plan: run3, done: { 'id:s1': T }, check: {}, hoursPerDay: 2, today: '2027-01-04' });
assert.deepEqual(ad.rows.filter(r => r.key).map(r => [r.kind, r.title]), [['next', 'Three'], ['late', 'Two']]);
assert.equal(ad.status.title, 'No upcoming exams');
assert.equal(adaptive({ plan: run3, done: {}, check: {}, hoursPerDay: 2, today: '2027-01-02' }).status.title, 'The plan fits');
assert.equal(adaptive({ plan: run3, done: {}, check: {}, hoursPerDay: 0.5, today: '2027-01-02' }).status.level, 'critical');
assert.equal(adaptive({ plan: { ...run3, items: run3.items.map(i => ({ ...i, minutes: null })), slots: run3.slots.map(x => ({ ...x, minutes: null })) }, done: {}, check: {}, hoursPerDay: 2, today: T }).status.title, 'Task times missing');
const weak = adaptive({ plan: run3, done: {}, check: { scores: [{ topic: 'Three', skill: 'General', marks: 2, total: 10, questions: 10, date: '2027-01-02' }] }, hoursPerDay: 2, today: '2027-01-02' });
assert.ok(weak.rows.some(r => r.kind === 'warn' && r.title.includes('Three') && r.why.includes('2 out of 10')));
assert.equal(JSON.stringify([run3, { 'id:s1': T }]), frozen);

/* Widget routes, provisional capacity and local rescheduling */
const { adjustPlan } = await import('../src/adjustPlan.js');
const { scopeFromLink } = await import('../src/views.js');
for (const scope of ['past', 'today', 'overall']) {
  const url = viewLink('progress', scope);
  assert.equal(viewFromLink(url), 'progress');
  assert.equal(scopeFromLink(url), scope);
}
assert.equal(viewFromLink('studyreminders://adaptive/past'), null);
assert.equal(wm({ opts: { hoursPerDay: 2 } }).adapt.status.title, 'Provisional plan');
assert.equal(wm({ opts: {} }).adapt.status.load, null);
const local = buildFromTable(parseCSV(`task_id,exam_id,subject_id,date,start_local,minutes,topic,skill,activity
m,A,Science,2027-01-01,10:00,30,Heat,General,study
busy,A,Science,2027-01-03,10:15,30,Light,General,study
r,A,Science,2027-01-06,10:00,30,Heat,General,test
f,A,Science,2027-01-10,10:00,30,Heat,General,test
e,A,,2027-01-11,10:00,60,Science,General,exam`), 'local');
const day2 = '2027-01-02', missed = [local.items[0]];
const recover = (hours, done = {}) => adjustPlan(local, done, day2, hours, missed);
assert.equal(recover(null).plan, local);
assert.equal(recover(0.5).blocked.length, 1);
assert.equal(recover(2, { 'id:m': T }).plan, local);
const recovered = recover(2).plan;
assert.equal(recovered.items[0].date, '2027-01-04');
assert.equal(recovered.items[0].key, 'id:m');
assert.equal(local.items[0].date, T);
assert.ok(buildEvents(recovered).some(e => e.key === 'id:m' && e.date === '2027-01-04'));
const review = (marks, subjectId = 'Science', done = {}) => adjustPlan(local, done, day2, 2, [], {
  topic: 'Heat', skill: 'General', subjectId, marks, total: 10,
}).plan;
assert.equal(review(3).items[2].date, '2027-01-04');
assert.equal(review(9).items[2].date, '2027-01-08');
assert.equal(review(6), local);
assert.equal(review(3, 'Math'), local);
assert.equal(review(3, 'Science', { 'id:r': T }), local);
assert.equal(upcomingExams(review(9), {}, T)[0].review, '2027-01-10');

/* Widget labels keep the phase and task, including after a tick. */
const phased = buildFromTable(parseCSV(`task_id,date,start_local,phase,topic,activity
p1,2027-01-01,07:30,Foundation,07:30–08:30 · Fractions,study
p2,2027-01-01,10:00,Revision,Decimals,test
p3,2027-01-03,10:00,,Paper,exam`), 'phased');
const phaseView = wm({ plan: phased, today: T, now: '07:00' });
assert.deepEqual([phaseView.next.title, phaseView.next.phase, phaseView.next.time], ['Fractions', 'Foundation', '07:30']);
assert.equal(phaseView.examTasks[0].phase, 'Foundation');
const focusStep = phaseView.adapt.rows.find(r => r.kind === 'next');
assert.equal(focusStep.title, 'Fractions');
assert.match(focusStep.why, /^Foundation/);
assert.doesNotMatch(focusStep.why, /07:30/);
const afterTick = wm({ plan: phased, today: T, done: { 'id:p1': T } });
assert.deepEqual(afterTick.today.map(t => [t.title, t.phase, t.done]), [['Fractions', 'Foundation', true], ['Test: Decimals', 'Revision', false]]);
assert.equal(afterTick.next.phase, 'Revision');
const grid = buildFromTable(parseCSV('Date,Phase,Morning\n2027-01-01,Week 1,09:00 - Algebra'), 'grid');
assert.equal(wm({ plan: grid, today: T }).next.title, 'Algebra');
assert.equal(wm({ plan: grid, today: T }).next.phase, 'Week 1');
assert.equal(wm().next.phase, '');

console.log('all checks passed');
