// Turns an uploaded plan (Excel / CSV / PDF text) into dated tasks and notification events.
// Pure JavaScript: no React Native imports, so it can be tested with plain Node.
import * as XLSX from 'xlsx';

export const norm = s => String(s ?? '').replace(/\s+/g, ' ').trim();
export const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const nice = s => { const d = new Date(s + 'T00:00'); return `${WD[d.getDay()]} ${d.getDate()} ${MN[d.getMonth()]}`; };
export const EMOJI_RE = /(?:\p{Extended_Pictographic}|\p{Regional_Indicator})️?(?:‍\p{Extended_Pictographic}️?)*/gu;
export const stripEmoji = s => norm(String(s ?? '').replace(EMOJI_RE, ''));
// Display/notification text without emojis: an emoji between words becomes a ' · ' separator.
export const cleanText = s => norm(String(s ?? '').replace(EMOJI_RE, ' · '))
  .replace(/(\s*·\s*)+/g, ' · ').replace(/^\s*·\s*|\s*·\s*$/g, '').trim();
export const isExam = t => /📝|\bEXAM\b/.test(t);
// Exams are dates to work towards, not study tasks. Every count in the app and the widget leaves them out.
export const isExamItem = it => (it.activity ? it.activity === 'exam' : isExam(it.text));

/* ---------- dates & times ---------- */
const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const ymd = (y, m, d) => { const t = new Date(y, m, d); return t.getMonth() === m && t.getDate() === d ? t : null; };
function guessYear(m, now = new Date()) { let y = now.getFullYear(); if (m < now.getMonth() - 6) y++; else if (m > now.getMonth() + 6) y--; return y; }
export function parseDate(v) {
  if (v instanceof Date && !isNaN(v.getTime())) return new Date(v.getFullYear(), v.getMonth(), v.getDate());
  if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 864e5)); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); }
  const s = norm(v).toLowerCase(); if (!s) return null;
  const wd = '(?:[a-z]{3,9}\\.?,?\\s+)?';
  let m;
  if ((m = s.match(new RegExp('^' + wd + '(\\d{4})[-/.](\\d{1,2})[-/.](\\d{1,2})\\b')))) return ymd(+m[1], +m[2] - 1, +m[3]);
  if ((m = s.match(new RegExp('^' + wd + '(\\d{1,2})[-/.](\\d{1,2})[-/.](\\d{2,4})\\b')))) { let y = +m[3]; if (y < 100) y += 2000; return ymd(y, +m[2] - 1, +m[1]); }
  if ((m = s.match(new RegExp('^' + wd + '(\\d{1,2})(?:st|nd|rd|th)?[\\s\\-]+([a-z]{3,9})\\.?,?(?:[\\s\\-]+(\\d{4}))?(?![a-z])')))) {
    const mo = MON[m[2].slice(0, 3)]; if (mo != null) return ymd(m[3] ? +m[3] : guessYear(mo), mo, +m[1]);
  }
  if ((m = s.match(/^(?:[a-z]{3,9}\.?,?\s+)?([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?(?:\s+(\d{4}))?\b/))) {
    const mo = MON[m[1].slice(0, 3)]; if (mo != null) return ymd(m[3] ? +m[3] : guessYear(mo), mo, +m[2]);
  }
  return null;
}
export function parseTime(v) {
  if (typeof v === 'number' && v >= 0 && v < 1) { const mins = Math.round(v * 1440); return `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`; }
  const s = String(v ?? '');
  const m = s.match(/\b(\d{1,2}):(\d{2})\s*([ap])?\.?\s*m?\b/i) || s.match(/\b(\d{1,2})()\s*([ap])\.?\s*m\b/i);
  if (!m) return null;
  let h = +m[1]; const mi = +(m[2] || 0); const ap = (m[3] || '').toLowerCase();
  if (ap === 'p' && h < 12) h += 12; if (ap === 'a' && h === 12) h = 0;
  return h < 24 && mi < 60 ? `${pad(h)}:${pad(mi)}` : null;
}
export function addMinutes(time, delta) {
  const [h, m] = time.split(':').map(Number); const t = ((h * 60 + m + delta) % 1440 + 1440) % 1440;
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
}

/* ---------- table -> schedule ---------- */
const isText = v => typeof v === 'string' && !!norm(v) && !/^(true|false|yes|no|[✓✔✗✘x☐☑-])$/i.test(norm(v));
const SKIP = /^(done|notes?|status|progress|completed?|tick|check(ed)?|remarks?|s\.?\s*no\.?|sr\.?\s*no\.?|#|no\.?|day\s*#?|week\s*#?)$/i;
function defaultTime(label, i) {
  if (/warm|morning|start/i.test(label)) return '09:00';
  if (/main|core|deep|tough|block/i.test(label)) return '10:00';
  if (/finish|evening|night|end|wind/i.test(label)) return '19:00';
  return ['09:00', '11:00', '14:00', '17:00', '19:00', '21:00'][i] || '09:00';
}
export function buildFromTable(rows, source) {
  rows = rows.map(r => (r || []).map(c => (typeof c === 'string' ? norm(c) : c)));
  const byTask = buildFromTaskRows(rows, source);
  if (byTask) return byTask;
  let h = -1, dateCol = -1;
  for (let i = 0; i < Math.min(rows.length, 40) && h < 0; i++) {
    const j = rows[i].findIndex(c => /^(date|day|dates|day\s*\/\s*date)\b/i.test(String(c)) && !parseDate(c));
    if (j >= 0) { h = i; dateCol = j; }
  }
  if (h < 0) {
    const width = Math.max(...rows.map(r => r.length));
    let best = 0;
    for (let j = 0; j < width; j++) { const n = rows.filter(r => parseDate(r[j])).length; if (n > best) { best = n; dateCol = j; } }
    if (best === 0) throw new Error('Could not find any dates in this file.');
  }
  const header = h >= 0 ? rows[h] : [];
  const width = Math.max(...rows.map(r => r.length));
  const phaseCol = header.findIndex(c => /^(phase|stage|week|module)$/i.test(String(c)));
  const timeCol = header.findIndex(c => /^(time|timing|start|start time|slot|at)$/i.test(String(c)));
  const slotCols = [];
  for (let j = 0; j < width; j++) {
    if ([dateCol, phaseCol, timeCol].includes(j)) continue;
    const label = norm(header[j]);
    if (label && (SKIP.test(label) || label.split(/\s+/).every(w => SKIP.test(w)))) continue;
    const hasText = rows.slice(h + 1).some(r => parseDate(r[dateCol]) && isText(r[j]) && !parseDate(r[j]));
    if (hasText) slotCols.push({ j, label: label || 'Task' });
  }
  if (!slotCols.length) throw new Error('Found dates but no task columns next to them.');
  const slots = slotCols.map((c, i) => ({
    label: c.label, short: norm(c.label.replace(/\([^)]*\)/g, '')) || c.label, time: defaultTime(c.label, i), on: true,
  }));
  const items = [];
  for (const r of rows.slice(h + 1)) {
    const d = parseDate(r[dateCol]); if (!d) continue;
    const rowTime = timeCol >= 0 ? parseTime(r[timeCol]) : null;
    slotCols.forEach((c, si) => {
      if (!isText(r[c.j])) return;
      const text = norm(r[c.j]);
      items.push({ id: items.length, date: iso(d), phase: phaseCol >= 0 ? norm(r[phaseCol]) : '', slot: si, text, time: rowTime || parseTime(text), on: true });
    });
  }
  if (!items.length) throw new Error('Found a table but no dated tasks in it.');
  return withKeys({ source, slots, items });
}

// One row per task: task_id, exam_id, subject_id, deadline, date, start_local, minutes, topic, skill, activity
// (the format the timetable prompt asks for). Returns null when the file is not in this format.
function buildFromTaskRows(rows, source) {
  const name = c => norm(c).toLowerCase().replace(/[\s-]+/g, '_');
  const h = rows.slice(0, 40).findIndex(r => { const n = r.map(name); return ['task_id', 'date', 'topic'].every(x => n.includes(x)); });
  if (h < 0) return null;
  const head = rows[h].map(name);
  const at = (r, n) => { const j = head.indexOf(n); return j < 0 ? '' : r[j] ?? ''; };
  // "Quant" and "QUANT" are one subject: keep the first spelling.
  const spelled = new Map();
  const subjectAt = r => { const v = norm(at(r, 'subject_id') || at(r, 'subject')); if (v && !spelled.has(v.toLowerCase())) spelled.set(v.toLowerCase(), v); return v ? spelled.get(v.toLowerCase()) : ''; };
  const slots = [], items = [], bad = [];
  rows.slice(h + 1).forEach((r, i) => {
    if (!r.some(c => norm(c))) return;
    const d = parseDate(at(r, 'date')), topic = norm(at(r, 'topic'));
    if (!d || !topic) { if (r.filter(c => norm(c)).length > 2) bad.push(h + i + 2); return; }
    const act = norm(at(r, 'activity')).toLowerCase();
    const activity = /^exam/.test(act) ? 'exam' : /test|quiz|review/.test(act) ? 'test' : 'study';
    const skill = SKILLS.find(x => x.toLowerCase() === norm(at(r, 'skill')).toLowerCase()) || 'General';
    const label = activity === 'exam' ? 'Exam' : skill === 'General' ? 'Study' : skill;
    let slot = slots.findIndex(x => x.label === label);
    if (slot < 0) slot = slots.push({ label, short: label, time: defaultTime(label, slots.length), on: true }) - 1;
    const min = Number(at(r, 'minutes')), due = parseDate(at(r, 'deadline'));
    items.push({
      id: items.length, tid: norm(at(r, 'task_id')), date: iso(d), phase: norm(at(r, 'phase') || at(r, 'stage') || at(r, 'module') || at(r, 'week')), slot, topic, skill, activity,
      text: activity === 'exam' ? `EXAM: ${topic}` : activity === 'test' ? `Test: ${topic}` : topic,
      time: parseTime(at(r, 'start_local')), minutes: min > 0 ? Math.round(min) : null,
      examId: norm(at(r, 'exam_id')), subjectId: subjectAt(r), deadline: due ? iso(due) : '', on: true,
    });
  });
  if (!items.length) throw new Error('Found the task columns but no dated tasks in them.');
  return withKeys({ source, slots, items, skipped: bad });
}

export const SKILLS = ['General', 'Objective', 'Grammar', 'Vocabulary', 'Comprehension', 'Reading', 'Writing', 'Typing'];

// Gives every task its own key. A task alone in its day and column keeps the key older versions used,
// so its tick survives the update. Tasks that shared a key get separate ones and start unticked.
export function withKeys(plan) {
  const seen = {}, shared = {};
  const old = it => `${it.date}|${it.slot}`;
  plan.items.forEach(it => { shared[old(it)] = (shared[old(it)] || 0) + 1; });
  return { ...plan, items: plan.items.map(it => {
    if (it.key) return it;
    const base = it.tid ? `id:${it.tid}` : shared[old(it)] === 1 ? old(it) : `${old(it)}|${it.text}`;
    seen[base] = (seen[base] || 0) + 1;
    return { ...it, key: seen[base] === 1 ? base : `${base}#${seen[base]}` };
  }) };
}

/* ---------- readers ---------- */
export function parseCSV(text) {
  const first = text.split('\n')[0];
  const delim = (first.match(/\t/g) || []).length > (first.match(/,/g) || []).length ? '\t' : ',';
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
export function readSheet(bytes) {
  const wb = XLSX.read(bytes, { type: 'array' });
  let fallback = null;
  for (const name of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: true, defval: '' });
    if (!fallback) fallback = rows;
    if (rows.slice(0, 40).some(r => r.some(c => /^(date|day|dates)\b/i.test(String(c))))) return rows;
  }
  return fallback || [];
}

// PDF: `pages` = [[{x, y, w, s}, ...] per page] as extracted by pdf.js. Rebuilds the table.
export function pdfItemsToRows(pages) {
  const lines = [];
  pages.forEach(items => {
    const its = items.filter(i => i.s && i.s.trim()).sort((a, b) => b.y - a.y || a.x - b.x);
    let cur = null;
    for (const it of its) {
      if (!cur || Math.abs(cur.y - it.y) > 3) { cur = { y: it.y, items: [] }; lines.push(cur); }
      cur.items.push(it);
    }
  });
  for (const L of lines) {
    L.items.sort((a, b) => a.x - b.x);
    const cells = [];
    for (const it of L.items) {
      const last = cells[cells.length - 1];
      if (last && it.x - (last.x + last.w) < 6) { last.s += (it.x - (last.x + last.w) > 1 ? ' ' : '') + it.s; last.w = it.x + it.w - last.x; }
      else cells.push({ ...it });
    }
    L.cells = cells.map(c => ({ x: c.x, s: norm(c.s) })).filter(c => c.s);
  }
  const isPageNo = t => /^(page\s*)?\d+(\s*(of|\/)\s*\d+)?$/i.test(t);
  const hi = lines.findIndex(L => L.cells.some(c => /^(date|day|dates)$/i.test(c.s)));
  if (hi < 0) {
    const rows = [['Date', 'Task']];
    for (const L of lines) {
      const txt = L.cells.map(c => c.s).join(' ');
      const d = parseDate(txt);
      if (d) rows.push([iso(d), norm(txt.replace(/^\S+(\s+\S+){0,3}?\s*[-–:|]\s*/, '') || txt)]);
      else if (rows.length > 1 && !isPageNo(txt)) rows[rows.length - 1][1] += ' ' + txt;
    }
    return rows;
  }
  const body = lines.slice(hi + 1);
  const xs = body.flatMap(L => L.cells.map(c => c.x)).sort((a, b) => a - b);
  const clusters = [];
  for (const x of xs) { const c = clusters[clusters.length - 1]; if (c && x - c.last <= 4) { c.n++; c.last = x; } else clusters.push({ x, last: x, n: 1 }); }
  const minHits = Math.max(3, body.length * 0.08);
  const starts = clusters.filter(c => c.n >= minHits).map(c => c.x);
  const headerCells = lines[hi].cells;
  if (!starts.length || starts[0] > headerCells[0].x) starts.unshift(Math.min(headerCells[0].x, xs[0] ?? 0));
  const col = x => { let k = 0; starts.forEach((a, i) => { if (x >= a - 4) k = i; }); return k; };
  const split = L => {
    const out = new Array(starts.length).fill(''), end = [];
    for (const it of L.items) {
      const k = col(it.x), s = it.s.trim(); if (!s) continue;
      out[k] += (out[k] && it.x - (end[k] ?? 0) > 1 ? ' ' : '') + s; end[k] = it.x + it.w;
    }
    return out.map(norm);
  };
  const header = split(lines[hi]);
  const dateIdx = header.findIndex(x => /^(date|day|dates)\b/i.test(x));
  const rows = [header]; let current = null;
  for (const L of body) {
    const txt = L.cells.map(c => c.s).join(' ');
    if (isPageNo(txt)) continue;
    if (L.cells.some(c => /^(date|day|dates)$/i.test(c.s))) continue;
    const parts = split(L), dateText = parts[dateIdx];
    const startsRow = dateText && !/^\d{4}$/.test(dateText) && (!current || parseDate(current[dateIdx]));
    if (startsRow) { current = new Array(starts.length).fill(''); rows.push(current); }
    const target = current || (rows.length === 1 ? header : null);
    if (!target) continue;
    parts.forEach((s, k) => { if (s) target[k] = norm(target[k] + ' ' + s); });
  }
  return rows;
}

/* ---------- plan -> notifications ---------- */
// Notification text uses plain words (no emoji characters); the 3D emoji is shown in the app.
export function buildEvents(plan, { preMin = 10, brief = true, briefTime = '07:30' } = {}) {
  const events = []; const byDate = {};
  for (const it of plan.items) {
    const s = plan.slots[it.slot]; if (!it.on || !s.on) continue;
    const t = it.time || s.time; const name = stripEmoji(s.short) || 'Task';
    const exam = isExamItem(it);
    const body = cleanText(it.text);
    events.push({ id: `${it.date}-${t}-${itemKey(it)}`, ref: `main|${itemKey(it)}`, key: itemKey(it), slot: it.slot, date: it.date, time: t, icon: exam ? '📝' : firstEmoji(s.short),
      title: `${exam ? 'EXAM DAY · ' : ''}${name} · ${t}`, body });
    if (preMin > 0) {
      const pt = addMinutes(t, -preMin);
      const pdate = pt > t ? iso(new Date(new Date(it.date + 'T00:00').getTime() - 864e5)) : it.date;
      events.push({ id: `${it.date}-${t}-${itemKey(it)}-pre`, ref: `pre|${itemKey(it)}`, key: itemKey(it), date: pdate, time: pt, icon: '⏰', title: `In ${preMin} min: ${name}`, body });
    }
    if (it.activity === 'test') {
      const next = iso(new Date(new Date(it.date + 'T12:00').getTime() + 864e5));
      events.push({ id: `${next}-${itemKey(it)}-score`, ref: `score|${itemKey(it)}`, key: scoreKey(it), date: next, time: briefTime, icon: '', title: 'How did the test go?', body: `Add your score for ${cleanText(it.topic)}` });
    }
    (byDate[it.date] ||= []).push(`${t} ${name}: ${body}`);
  }
  if (brief) for (const [d, lines] of Object.entries(byDate)) {
    events.push({ id: `${d}-brief`, date: d, time: briefTime, icon: '📅', title: `Today's plan · ${nice(d)}`, body: lines.sort().join('\n') });
  }
  return events.map(e => ({ ...e, when: `${e.date}T${e.time}` })).sort((a, b) => a.when.localeCompare(b.when));
}
export const firstEmoji = s => (String(s ?? '').match(EMOJI_RE) || [''])[0];

/* ---------- progress ---------- */
// Stable key for a task (survives re-uploading the same plan). Set by withKeys.
export const itemKey = it => it.key;
export const scoreKey = it => `score|${it.key}`;   // "done" once the test has a score

// Subjects = short ALL-CAPS codes that recur in the plan (AMIPT, PTCD, GE…).
export function detectSubjects(items) {
  const count = {};
  for (const it of items) for (const t of new Set(it.text.match(/\b[A-Z]{2,6}\b/g) || [])) {
    if (/^(EXAM|PYQ|[IVX]+|AM|PM|OK)$/.test(t)) continue;
    count[t] = (count[t] || 0) + 1;
  }
  return Object.keys(count).filter(t => count[t] >= 3);
}
export const subjectOf = (text, subjects) => (text.match(/\b[A-Z]{2,6}\b/g) || []).find(t => subjects.includes(t)) || null;

export function progressStats(plan, done, today) {
  const isDone = it => !!done[itemKey(it)];
  // Subject and exam are separate. Files without a subject_id show progress by exam; only files with neither
  // get subjects guessed from capital letters.
  const work = plan.items.filter(it => !isExamItem(it));
  const list = field => [...new Set(work.map(it => it[field]).filter(Boolean))];
  const subjectIds = list('subjectId'), examIds = list('examId');
  const guess = !subjectIds.length && !examIds.length;
  const subjects = guess ? detectSubjects(plan.items) : subjectIds;
  const subjectFor = it => (guess ? subjectOf(it.text, subjects) : it.subjectId || null);
  const count = (field, names) => names.map(name => { const of = work.filter(it => it[field] === name); return { name, total: of.length, done: of.filter(isDone).length }; });
  const byDate = new Map(), bySubject = new Map(subjects.map(s => [s, { name: s, total: 0, done: 0 }])), byPhase = new Map();
  for (const it of plan.items) {
    const d = byDate.get(it.date) || { date: it.date, total: 0, done: 0, exam: false, phase: it.phase, items: [] };
    d.items.push(it); byDate.set(it.date, d);
    if (isExamItem(it)) { d.exam = true; continue; }
    d.total++; if (isDone(it)) d.done++;
    const sub = subjectFor(it);
    if (sub && bySubject.has(sub)) { const s = bySubject.get(sub); s.total++; if (isDone(it)) s.done++; }
    if (it.phase) { const p = byPhase.get(it.phase) || { name: it.phase, total: 0, done: 0 }; p.total++; if (isDone(it)) p.done++; byPhase.set(it.phase, p); }
  }
  const days = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  const studyDays = days.filter(d => d.total > 0);   // a day with only an exam neither breaks nor adds to anything
  const total = work.length, doneCount = work.filter(isDone).length;
  const complete = d => d.total > 0 && d.done === d.total;
  // Streak: consecutive fully-completed days ending today (or yesterday, if today isn't finished yet).
  let streak = 0;
  const past = studyDays.filter(d => d.date <= today);
  let i = past.length - 1;
  if (i >= 0 && past[i].date === today && !complete(past[i])) i--;
  for (; i >= 0 && complete(past[i]); i--) streak++;
  const subjectPct = name => { const s = bySubject.get(name); return s && s.total ? s.done / s.total : 0; };
  const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00').getTime() - new Date(a + 'T00:00').getTime()) / 864e5);
  return {
    total, done: doneCount, pct: total ? doneCount / total : 0,
    today: byDate.get(today) || null,
    days, studyDays: studyDays.length, fullDays: studyDays.filter(complete).length,
    daysSoFar: past.length, fullSoFar: past.filter(complete).length,
    dueSoFar: work.filter(it => it.date <= today).length,
    overdue: work.filter(it => it.date < today && !isDone(it)),
    streak,
    subjects: [...bySubject.values()].filter(s => s.total),
    examGroups: count('examId', examIds),
    phases: [...byPhase.values()],
    exams: plan.items.filter(it => isExamItem(it) && it.date >= today).map(it => {
      const sub = subjectFor(it);
      return { date: it.date, subject: sub || stripEmoji(it.text), daysLeft: daysBetween(today, it.date), prep: sub ? subjectPct(sub) : null };
    }),
  };
}
