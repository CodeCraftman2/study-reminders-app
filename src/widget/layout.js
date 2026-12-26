'use no memo';
// Draws the widget. One widget, any size: the layout follows the space it gets, and both themes share it.
// Android's widget canvas has no shrinking: anything that can be long gets width 0 + flex and a line limit.
import React from 'react';
import { FlexWidget as Box, OverlapWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { ICONS } from './icons';

const LOOK = {
  dark: { ink: '#eef5ef', mute: '#a3b5a9', accent: '#a6f39c', onAccent: '#07120b', warn: '#ffb38a', fire: '#ffb066', star: '#ffe27a', track: '#2b4335',
    card: 'rgba(214,255,226,0.07)', line: 'rgba(190,255,210,0.18)', bg: ['#12402a', '#0a2116', '#050f0a'], glow: '#4fd486', edge: '#8ff0ae' },
  light: { ink: '#0c1d13', mute: '#53675a', accent: '#1e8a4c', onAccent: '#ffffff', warn: '#a84a14', fire: '#c25a10', star: '#9a7200', track: '#cfe3d4',
    card: 'rgba(255,255,255,0.72)', line: 'rgba(12,60,32,0.13)', bg: ['#ffffff', '#eef7f0', '#d9efdf'], glow: '#8fdca4', edge: '#ffffff' },
};
const FONT = { 400: 'Inter_400Regular', 500: 'Inter_500Medium', 600: 'Inter_600SemiBold' };
const row = /** @type {const} */ ({ flexDirection: 'row', alignItems: 'center' });
const wide = /** @type {const} */ ({ width: 'match_parent' });
const pct = x => `${Math.round(x * 100)}%`;

function make(look, scale) {
  const c = LOOK[look];
  const T = ({ text, size = 13, weight = 400, color = c.ink, lines = 1, style = {} }) => (
    <TextWidget text={String(text)} maxLines={lines} truncate="END" allowFontScaling={false} style={{ fontSize: Math.round(size * scale * 10) / 10, fontFamily: FONT[weight], fontWeight: /** @type {any} */ (String(weight)), color, ...style }} />
  );
  const Ic = ({ name, size = 16, color = c.accent, style = {} }) => (
    <SvgWidget style={{ width: size, height: size, ...style }} svg={`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`} />
  );
  const Background = ({ w, h }) => {
    const r = Math.min(28, h * 0.32), wave = (y, up) => `M0 ${h * y} C${w * 0.3} ${h * (y - up)} ${w * 0.6} ${h * (y + up)} ${w} ${h * (y - up * 1.6)} L${w} ${h} L0 ${h} Z`;
    return <SvgWidget style={{ width: 'match_parent', height: 'match_parent' }} svg={`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.bg[0]}"/><stop offset="0.55" stop-color="${c.bg[1]}"/><stop offset="1" stop-color="${c.bg[2]}"/></linearGradient>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c.glow}" stop-opacity="0"/><stop offset="1" stop-color="${c.glow}" stop-opacity="0.22"/></linearGradient>
<linearGradient id="e" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.edge}" stop-opacity="0.75"/><stop offset="0.5" stop-color="${c.edge}" stop-opacity="0.12"/><stop offset="1" stop-color="${c.edge}" stop-opacity="0.45"/></linearGradient>
<clipPath id="c"><rect width="${w}" height="${h}" rx="${r}" ry="${r}"/></clipPath></defs>
<g clip-path="url(#c)"><rect width="${w}" height="${h}" fill="url(#b)"/><path d="${wave(0.72, 0.16)}" fill="url(#g)"/><path d="${wave(0.9, 0.1)}" fill="url(#g)"/></g>
<rect x="0.75" y="0.75" width="${w - 1.5}" height="${h - 1.5}" rx="${r - 0.75}" ry="${r - 0.75}" fill="none" stroke="url(#e)" stroke-width="1.5"/></svg>`} />;
  };
  // `scope` names what the percentage is about when it is not today's tasks.
  const Ring = ({ value, size, icon = false, scope = 'today' }) => {
    const v = Math.max(0, Math.min(1, value)), k = size < 70 ? 7 : 8, r = 50 - k / 2 - 1, a = 2 * Math.PI * Math.min(v, 0.9999);
    const arc = v > 0 ? `<path d="M50 ${50 - r} A${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${50 + r * Math.sin(a)} ${50 - r * Math.cos(a)}" fill="none" stroke="${c.accent}" stroke-width="${k}" stroke-linecap="round"/>` : '';
    return (
      <OverlapWidget style={{ width: size, height: size }}>
        <SvgWidget style={{ width: size, height: size }} svg={`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><circle cx="50" cy="50" r="${r}" fill="none" stroke="${c.track}" stroke-width="${k}"/>${arc}</svg>`} />
        <Box style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          {icon && scope === 'today' && <Ic name="book" size={Math.round(size * 0.22)} />}
          <T text={pct(v)} size={(size * 0.23) / scale} weight={600} />
          {scope === 'plan' && <T text="of plan" size={Math.max(9.5, size * 0.12) / scale} color={c.mute} />}
        </Box>
      </OverlapWidget>
    );
  };
  const Bar = ({ value, width, height = 8 }) => {
    const v = Math.max(0, Math.min(1, value));
    return <SvgWidget style={{ width, height }} svg={`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" rx="${height / 2}" ry="${height / 2}" fill="${c.track}"/>${v > 0 ? `<rect width="${Math.max(height, width * v)}" height="${height}" rx="${height / 2}" ry="${height / 2}" fill="${c.accent}"/>` : ''}</svg>`} />;
  };
  const card = { backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.line };
  // The circle's tap area is as tall as its row and at least 40 wide. The rest of the row opens the app.
  const Tick = ({ t, size = 20, height = 36 }) => (
    <Box clickAction="TICK" clickActionData={{ key: t.key }} accessibilityLabel={`${t.done ? 'Untick' : 'Tick'} ${t.title}`} style={{ width: 40, height, alignItems: 'center', justifyContent: 'center' }}>
      <SvgWidget style={{ width: size, height: size }} svg={`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">${t.done
        ? `<circle cx="12" cy="12" r="11" fill="${c.accent}"/><path d="M7 12.4l3.4 3.4L17 9" stroke="${c.onAccent}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`
        : `<circle cx="12" cy="12" r="10.4" stroke="${c.mute}" stroke-width="1.7"/>`}</svg>`} />
    </Box>
  );
  const TaskRow = ({ t, height = 36, dated = false, times = true }) => (
    <Box style={{ ...row, ...wide, height }}>
      <Tick t={t} height={height} />
      <T text={t.title} size={13.5} weight={500} color={t.done ? c.mute : c.ink} style={{ width: 0, flex: 1 }} />
      {times && <T text={dated ? shortDate(t.date) : t.time} size={12} color={c.mute} style={{ marginLeft: 8, marginRight: 4 }} />}
    </Box>
  );
  return { c, T, Ic, Background, Ring, Bar, card, Tick, TaskRow };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDate = d => `${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1]}`;
// When and why this is the task shown.
const when = t => (t.late ? ['Overdue', shortDate(t.date), t.others > 0 && `+${t.others} more`] : [t.day, t.time]).filter(Boolean).join(' · ');
const daysLeft = (n, short) => (n === 0 ? 'today' : short ? `${n} d` : n === 1 ? '1 day left' : `${n} days left`);

// When not every task fits, the open ones come first.
const fit = (list, n) => (list.length <= n ? list : [...list.filter(t => !t.done), ...list.filter(t => t.done)].slice(0, n));

/* ---------- one column ---------- */
function Tiny({ k, m, w, h }) {
  const size = Math.floor(Math.min(w - 14, h >= 120 ? h * 0.62 : h - 14, 110));
  return (
    <Box style={{ width: 'match_parent', height: 'match_parent', alignItems: 'center', justifyContent: 'center' }}>
      <k.Ring value={m.compact.share} scope={m.compact.scope} size={size} icon={size >= 56} />
      {h >= 120 && m.exam && <k.T text={m.exam.days === 0 ? 'Today' : `${m.exam.days} d`} size={16} weight={600} color={k.c.accent} style={{ marginTop: 6 }} />}
      {h >= 120 && m.exam && <k.T text="to exam" size={11} color={k.c.mute} />}
    </Box>
  );
}

/* ---------- two columns, one row ---------- */
function Next({ k, m, w, h }) {
  const t = m.next, tall = h >= 74;
  return (
    <Box style={{ width: 'match_parent', height: 'match_parent', paddingLeft: 14, paddingRight: 6, justifyContent: 'center' }}>
      <Box style={{ ...row, ...wide }}>
        <Box style={{ width: 0, flex: 1 }}>
          <k.T text={t ? t.title : 'All done'} size={14.5} weight={600} />
          <k.T text={t ? when(t) : 'Nothing left to do'} size={12} color={t?.late ? k.c.warn : k.c.mute} style={{ marginTop: 2 }} />
        </Box>
        {t ? <k.Tick t={t} size={24} height={44} /> : <k.Ic name="ok" size={24} style={{ marginRight: 8 }} />}
      </Box>
      {tall && m.todayCount.total > 0 && (
        <Box style={{ ...row, ...wide, marginTop: 4 }}>
          <k.Bar value={m.todayCount.share} width={Math.max(30, Math.floor(w - 74))} height={7} />
          <k.T text={`${m.todayCount.done}/${m.todayCount.total}`} size={12} weight={500} style={{ marginLeft: 8 }} />
        </Box>
      )}
    </Box>
  );
}

/* ---------- two columns, two rows or more ---------- */
function Today({ k, m, w, h }) {
  const line = 34, exam = h >= 260 && m.exam;
  const room = h - 28 - 30 - 24 - (exam ? 50 : 0);
  let n = Math.max(1, Math.floor(room / line));
  const list = m.today; const more = list.length > n;
  if (more && n > 1) n--;
  return (
    <Box style={{ width: 'match_parent', height: 'match_parent', padding: 14, justifyContent: 'space-between' }}>
      <Box style={{ ...wide }}>
        <Box style={{ ...row, ...wide, height: 30 }}>
          <k.Ic name="calendar" size={18} />
          <k.T text="Today" size={16} weight={600} style={{ marginLeft: 8, width: 0, flex: 1 }} />
          <k.Ic name="next" size={18} color={k.c.mute} />
        </Box>
        {list.length ? <Box style={{ ...wide, marginLeft: -9 }}>{fit(list, n).map(t => <k.TaskRow key={t.key} t={t} height={line} times={w >= 210} />)}</Box>
          : <k.T text={!m.next ? 'No tasks today.' : m.next.late ? `No tasks today. Catch up on ${m.next.title}` : `No tasks today. Next: ${m.next.title}`} size={13} color={k.c.mute} lines={3} style={{ marginTop: 6 }} />}
        {more && <k.T text={`+ ${list.length - n} more`} size={12} color={k.c.mute} style={{ marginLeft: 31 }} />}
      </Box>
      <Box style={{ ...wide }}>
        {exam && <ExamLine k={k} m={m} height={42} short style={{ marginBottom: 8 }} />}
        {m.todayCount.total > 0 && <Box style={{ ...row, ...wide, height: 18 }}>
          <k.Bar value={m.todayCount.share} width={Math.floor(w - 28 - 40)} height={7} />
          <k.T text={`${m.todayCount.done}/${m.todayCount.total}`} size={12} weight={500} style={{ marginLeft: 8 }} />
        </Box>}
      </Box>
    </Box>
  );
}

function ExamLine({ k, m, height, style = {}, short = false }) {
  return (
    <Box style={{ ...k.card, ...row, ...wide, height, paddingHorizontal: 12, ...style }}>
      <k.Ic name="exam" size={20} />
      <k.T text={m.exam ? m.exam.name : m.noExam} size={13.5} weight={600} style={{ marginLeft: 10, width: 0, flex: 1 }} />
      {m.exam && <k.T text={daysLeft(m.exam.days, short)} size={13} weight={600} color={k.c.accent} style={{ marginLeft: 8 }} />}
    </Box>
  );
}

/* ---------- full width, one row ---------- */
function Strip({ k, m, h }) {
  const t = m.next;
  return (
    <Box style={{ ...row, width: 'match_parent', height: 'match_parent', paddingHorizontal: 12 }}>
      <k.Ring value={m.compact.share} scope={m.compact.scope} size={Math.floor(Math.min(h - 18, 64))} />
      <Box style={{ width: 0, flex: 1, marginLeft: 12 }}>
        <k.T text={t ? t.title : 'All done'} size={14.5} weight={600} />
        <k.T text={[t && (t.late || t.day ? when(t) : `Today · ${t.time}`), m.exam && `exam ${m.exam.days === 0 ? 'today' : `in ${m.exam.days} d`}`].filter(Boolean).join(' · ') || 'Nothing left to do'} size={12} color={t?.late ? k.c.warn : k.c.mute} style={{ marginTop: 2 }} />
      </Box>
      {t && <k.Tick t={t} size={26} height={48} />}
    </Box>
  );
}

/* ---------- full width, two rows: progress + countdown ---------- */
function Countdown({ k, m, w, h }) {
  const inner = h - 28, side = w >= 320 ? 62 : 0, size = Math.floor(Math.min(inner, w * 0.31, 128));
  return (
    <Box style={{ ...row, width: 'match_parent', height: 'match_parent', padding: 14 }}>
      <k.Ring value={m.compact.share} scope={m.compact.scope} size={size} icon={size >= 74} />
      <Box style={{ ...k.card, width: 0, flex: 1, height: inner, marginLeft: 12, paddingHorizontal: 12, justifyContent: 'center' }}>
        <Box style={{ ...row, ...wide }}><k.Ic name={m.exam ? 'exam' : 'clock'} size={20} /><k.T text={m.exam ? m.exam.name : m.next?.late ? 'Catch up' : 'Next task'} size={13.5} weight={600} lines={inner >= 100 ? 2 : 1} style={{ marginLeft: 8, width: 0, flex: 1 }} /></Box>
        {m.exam ? <Box style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 4 }}>
          <k.T text={m.exam.days === 0 ? 'Today' : m.exam.days} size={m.exam.days === 0 ? 22 : 30} weight={600} color={k.c.accent} />
          {m.exam.days > 0 && <k.T text={w < 300 || m.exam.days > 99 ? 'days' : m.exam.days === 1 ? 'day left' : 'days left'} size={12.5} style={{ marginLeft: 5, marginBottom: 6 }} />}
        </Box> : <k.T text={m.next ? m.next.title : 'All done'} size={15} weight={600} lines={2} style={{ marginTop: 6 }} />}
        {!m.exam && m.next && <k.T text={when(m.next)} size={12} color={m.next.late ? k.c.warn : k.c.mute} style={{ marginTop: 2 }} />}
      </Box>
      {side > 0 && <Box style={{ width: side, height: inner, marginLeft: 10 }}>
        <Stat k={k} icon="flame" color={k.c.fire} value={m.streak} label={inner >= 124 ? 'streak' : ''} style={{ height: 0, flex: 1, width: 'match_parent' }} />
        <Box style={{ height: 8, width: 1 }} />
        <Stat k={k} icon="list" value={`${m.todayCount.done}/${m.todayCount.total}`} label={inner >= 124 ? 'today' : ''} style={{ height: 0, flex: 1, width: 'match_parent' }} />
      </Box>}
    </Box>
  );
}

const Stat = ({ k, icon, color = undefined, value, label, style }) => (
  <Box style={{ ...k.card, alignItems: 'center', justifyContent: 'center', ...style }}>
    <k.Ic name={icon} size={18} color={color || k.c.accent} />
    <k.T text={value} size={14.5} weight={600} style={{ marginTop: 2 }} />
    {!!label && <k.T text={label} size={11} color={k.c.mute} />}
  </Box>
);

/* ---------- full width, three rows or more: dashboard ---------- */
const GAP = 10, TABS = 38, TILES = 68, EXAM = 46, ALERT = 42, LINE = 36, LIST_HEAD = 34;
export function plannedParts(m, h) {
  // Add parts in order of use while they fit. What is left goes to task rows, then to a larger ring.
  let left = h - 28 - 92; const on = {};
  const add = (name, size) => { if (left >= size + GAP) { on[name] = true; left -= size + GAP; } };
  add('tabs', TABS); add('exam', EXAM); add('tiles', TILES);
  const count = m.tab === 'overall' ? m.groups.length : m.tasks.length;
  if (left >= LIST_HEAD + 2 * LINE + 8 + GAP) {
    const alertRoom = m.alert && left >= LIST_HEAD + 2 * LINE + 8 + GAP + ALERT + GAP;
    if (alertRoom) add('alert', ALERT);
    on.rows = Math.min(Math.max(count, 1), Math.floor((left - LIST_HEAD - 8 - GAP) / LINE));
    left -= LIST_HEAD + 8 + GAP + on.rows * LINE;
  } else if (m.alert) add('alert', ALERT);
  on.ring = Math.floor(Math.min(132, 92 + Math.max(0, left)));
  return on;
}

function Dashboard({ k, m, w, h }) {
  const on = plannedParts(m, h), { c } = k, slim = w < 290;
  on.ring = Math.floor(Math.min(on.ring, w * 0.38));
  const tabs = [['past', 'clock', 'Past'], ['today', 'calendar', 'Today'], ['overall', 'chart', 'Overall']];
  const bar = Math.max(40, Math.floor(w - 28 - on.ring - 14 - 4));
  const extra = (m.tab === 'overall' ? m.groups.length : m.tasks.length) - (on.rows || 0);
  return (
    <Box style={{ width: 'match_parent', height: 'match_parent', padding: 14, justifyContent: 'space-between' }}>
      {on.tabs && <Box style={{ ...k.card, ...row, ...wide, height: TABS, borderRadius: 19, padding: 3 }}>
        {tabs.map(([id, icon, label]) => {
          const sel = m.tab === id;
          return (
            <Box key={id} clickAction="TAB" clickActionData={{ tab: id }} accessibilityLabel={`Show ${label}`} style={{ ...row, width: 0, flex: 1, height: 'match_parent', justifyContent: 'center', borderRadius: 16, ...(sel ? { backgroundColor: c.accent } : {}) }}>
              {!slim && <k.Ic name={icon} size={15} color={sel ? c.onAccent : c.mute} />}
              <k.T text={label} size={13} weight={600} color={sel ? c.onAccent : c.ink} style={{ marginLeft: slim ? 0 : 6 }} />
            </Box>
          );
        })}
      </Box>}
      <Box style={{ ...row, ...wide }}>
        <k.Ring value={m.share} size={on.ring} icon />
        <Box style={{ width: 0, flex: 1, marginLeft: 14 }}>
          <k.T text={m.title} size={slim ? 16 : 19} weight={600} />
          <k.T text={m.sub} size={13} color={c.mute} lines={slim ? 2 : 1} style={{ marginTop: 2, marginBottom: 9 }} />
          <k.Bar value={m.share} width={bar} height={10} />
        </Box>
      </Box>
      {on.tiles && <Box style={{ ...row, ...wide }}>
        {[['flame', c.fire, m.streak, 'Streak'], ['trophy', c.accent, `${m.fullDays}/${m.studyDays}`, slim ? 'Full' : 'Full days'], ['behind', m.behind ? c.warn : c.accent, m.behind, 'Behind'], ['star', c.star, m.ready, 'Ready']].map(([icon, color, value, label], i) =>
          <Stat key={label} k={k} icon={icon} color={color} value={value} label={label} style={{ width: 0, flex: 1, height: TILES, ...(i ? { marginLeft: 8 } : {}) }} />)}
      </Box>}
      {on.rows > 0 && <Box style={{ ...k.card, ...wide, paddingHorizontal: 4, paddingBottom: 8, height: LIST_HEAD + 8 + on.rows * LINE }}>
        <Box style={{ ...row, ...wide, height: LIST_HEAD, paddingHorizontal: 10 }}>
          <k.Ic name={m.tab === 'overall' ? 'chart' : 'list'} size={17} />
          <k.T text={{ past: 'Catch up', overall: 'By subject' }[m.tab] || 'Today’s tasks'} size={14} weight={600} style={{ marginLeft: 8, width: 0, flex: 1 }} />
          {extra > 0 && <k.T text={`+ ${extra} more`} size={12} color={c.mute} />}
        </Box>
        {m.tab === 'overall' ? m.groups.slice(0, on.rows).map(g => (
          <Box key={g.name} style={{ ...row, ...wide, height: LINE, paddingHorizontal: 10 }}>
            <k.T text={g.name} size={13} weight={500} style={{ width: 0, flex: 1 }} />
            <k.Bar value={g.total ? g.done / g.total : 0} width={Math.floor(w * 0.34)} height={7} />
            <k.T text={`${g.done}/${g.total}`} size={12} color={c.mute} style={{ width: 46, textAlign: 'right' }} />
          </Box>
        )) : fit(m.tasks, on.rows).map(t => <k.TaskRow key={t.key} t={t} height={LINE} dated={m.tab === 'past'} />)}
        {m.tab !== 'overall' && !m.tasks.length && <k.T text={m.tab === 'past' ? 'Nothing to catch up on.' : !m.next ? 'No tasks today.' : m.next.late ? `Nothing new today. Catch up on ${m.next.title}` : `Free day. Next: ${m.next.title}, ${m.next.day}`} size={13} color={c.mute} lines={2} style={{ marginLeft: 12, marginRight: 12 }} />}
      </Box>}
      {on.exam && <ExamLine k={k} m={m} height={EXAM} short={w < 290} />}
      {on.alert && <Box style={{ ...k.card, ...row, ...wide, height: ALERT, paddingHorizontal: 12, borderColor: m.alert.urgent ? c.warn : c.line }}>
        <k.Ic name="warn" size={18} color={c.warn} />
        <k.T text={m.alert.title} size={13} weight={600} style={{ marginLeft: 10, width: 0, flex: 1 }} />
        <k.Ic name="next" size={16} color={c.mute} />
      </Box>}
    </Box>
  );
}

function Empty({ k, m, w, h }) {
  const small = w < 120 || h < 60;
  return (
    <Box style={{ width: 'match_parent', height: 'match_parent', alignItems: 'center', justifyContent: 'center', padding: 10 }}>
      <k.Ic name="book" size={small ? 26 : 30} />
      {!small && <k.T text={m.text || 'Upload your timetable'} size={14} weight={600} lines={2} style={{ marginTop: 6, textAlign: 'center' }} />}
    </Box>
  );
}

export function pickLayout(w, h) {
  if (w < 120) return Tiny;
  if (h < 116) return w < 230 ? Next : Strip;
  if (w < 230) return Today;
  return h < 214 ? Countdown : Dashboard;
}

export function Widget({ model, width, height, look, fontScale = 1 }) {
  const w = Math.max(40, Math.round(width)), h = Math.max(40, Math.round(height));
  const k = make(look, Math.min(1.15, Math.max(0.9, fontScale)));   // larger text settings help up to where it still fits
  const Layout = model.empty ? Empty : pickLayout(w, h);
  return (
    <OverlapWidget clickAction="OPEN_APP" accessibilityLabel="Study Reminders. Open the app" style={{ width: 'match_parent', height: 'match_parent' }}>
      <k.Background w={w} h={h} />
      <Layout k={k} m={model} w={w} h={h} />
    </OverlapWidget>
  );
}

// 'system' gives Android both versions, and it switches with the phone. Otherwise the app's own choice is drawn.
export function themed(theme, props) {
  if (theme === 'light' || theme === 'dark') return <Widget {...props} look={theme} />;
  return { light: <Widget {...props} look="light" />, dark: <Widget {...props} look="dark" /> };
}
