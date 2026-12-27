'use no memo';
// Draws the widget. One widget, any size: the layout follows the space it gets, and both themes share it.
// Android's widget canvas has no shrinking: anything that can be long gets width 0 + flex and a line limit.
import React from 'react';
import { FlexWidget as Box, ListWidget, OverlapWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { ICONS } from './icons';
import { VIEWS, VIEW_NAMES, stepView, viewLink } from '../views';

const LOOK = {
  dark: { ink: '#eef5ef', mute: '#a3b5a9', accent: '#a6f39c', onAccent: '#07120b', warn: '#ffb38a', fire: '#ffb066', star: '#ffe27a', track: '#2b4335',
    card: 'rgba(214,255,226,0.07)', line: 'rgba(190,255,210,0.18)', bg: ['#12402a', '#0a2116', '#050f0a'], glow: '#4fd486', edge: '#8ff0ae' },
  light: { ink: '#0c1d13', mute: '#53675a', accent: '#1e8a4c', onAccent: '#ffffff', warn: '#a84a14', fire: '#c25a10', star: '#9a7200', track: '#cfe3d4',
    card: 'rgba(255,255,255,0.72)', line: 'rgba(12,60,32,0.13)', bg: ['#ffffff', '#eef7f0', '#d9efdf'], glow: '#8fdca4', edge: '#ffffff' },
};
const FONT = { 400: 'Inter_400Regular', 500: 'Inter_500Medium', 600: 'Inter_600SemiBold' };
const row = /** @type {const} */ ({ flexDirection: 'row', alignItems: 'center' });
const wide = /** @type {const} */ ({ width: 'match_parent' });
const SCOPES = { plan: 'of plan', load: 'of time' };   // what a ring is about, when it is not today's tasks
const pct = x => `${Math.round(x * 100)}%`;

function make(look, scale) {
  const c = LOOK[look];
  const T = ({ text, size = 13, weight = 400, color = c.ink, lines = 1, style = {} }) => {
    const { flex, width, ...rest } = /** @type {any} */ (style);
    const draw = more => <TextWidget text={String(text)} maxLines={lines} truncate="END" allowFontScaling={false} style={{ fontSize: Math.round(size * scale * 10) / 10, fontFamily: FONT[weight], fontWeight: /** @type {any} */ (String(weight)), color, ...more }} />;
    if (!flex) return draw(style);
    // Only a box can take the remaining width on Android. Text ignores `flex`: with width 0 it would be invisible.
    const { textAlign, ...outer } = rest;
    return <Box style={{ ...outer, width, flex }}>{draw({ width: 'match_parent', ...(textAlign ? { textAlign } : {}) })}</Box>;
  };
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
  const Ring = ({ value, size, icon = false, scope = 'today', text = '', color = c.accent }) => {
    const v = Math.max(0, Math.min(1, value)), k = size < 70 ? 7 : 8, r = 50 - k / 2 - 1, a = 2 * Math.PI * Math.min(v, 0.9999);
    const arc = v > 0 ? `<path d="M50 ${50 - r} A${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${50 + r * Math.sin(a)} ${50 - r * Math.cos(a)}" fill="none" stroke="${color}" stroke-width="${k}" stroke-linecap="round"/>` : '';
    return (
      <OverlapWidget style={{ width: size, height: size }}>
        <SvgWidget style={{ width: size, height: size }} svg={`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><circle cx="50" cy="50" r="${r}" fill="none" stroke="${c.track}" stroke-width="${k}"/>${arc}</svg>`} />
        <Box style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          {icon && scope === 'today' && <Ic name="book" size={Math.round(size * 0.22)} />}
          <T text={text || pct(v)} size={(size * 0.23) / scale} weight={600} />
          {SCOPES[scope] && <T text={SCOPES[scope]} size={Math.max(9.5, size * 0.12) / scale} color={c.mute} />}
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
    <Box clickAction="TICK" clickActionData={{ key: t.key }} accessibilityLabel={`${t.done ? 'Untick' : 'Tick'} ${[t.title, t.phase].filter(Boolean).join(', ')}`} style={{ width: 40, height, alignItems: 'center', justifyContent: 'center' }}>
      <SvgWidget style={{ width: size, height: size }} svg={`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">${t.done
        ? `<circle cx="12" cy="12" r="11" fill="${c.accent}"/><path d="M7 12.4l3.4 3.4L17 9" stroke="${c.onAccent}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`
        : `<circle cx="12" cy="12" r="10.4" stroke="${c.mute}" stroke-width="1.7"/>`}</svg>`} />
    </Box>
  );
  const TaskRow = ({ t, height = 36, dated = false, link = null }) => (
    <Box {...link} style={{ ...row, ...wide, height }}>
      <Tick t={t} height={height} />
      <Box style={{ width: 0, flex: 1, paddingRight: 4 }}>
        <T text={t.title} size={12.5} weight={500} lines={t.phase || dated ? 1 : 2} color={t.done ? c.mute : c.ink} />
        {(!!t.phase || dated) && <T text={[t.phase, dated && shortDate(t.date)].filter(Boolean).join(' · ')} size={11} color={t.late ? c.warn : c.mute} />}
      </Box>
    </Box>
  );
  return { c, T, Ic, Background, Ring, Bar, card, Tick, TaskRow };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDate = d => `${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1]}`;
// When and why this is the task shown.
const when = t => [t.phase, t.late ? 'Overdue ' + shortDate(t.date) : t.day || (!t.phase && 'Today')].filter(Boolean).join(' · ');
const daysLeft = (n, short) => (n === 0 ? 'today' : short ? `${n} d` : n === 1 ? '1 day left' : `${n} days left`);

// When not every task fits, the open ones come first.
const openFirst = list => [...list.filter(t => !t.done), ...list.filter(t => t.done)];
const fit = (list, n) => (list.length <= n ? list : openFirst(list).slice(0, n));

/* ---------- one column ---------- */
function Tiny({ k, m, w, h }) {
  const focus = m.today.length && m.todayCount.done === m.todayCount.total ? m.today[m.today.length - 1] : m.next;
  const label = focus && (focus.phase || focus.title);
  const showExam = h >= 150 && m.exam;
  const size = Math.floor(Math.min(w - 12, h - (showExam ? 46 : 0) - (label ? 26 : 12), 110));
  return (
    <Box style={{ ...wide, height: 'match_parent', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}>
      {size >= 36 && <k.Ring value={m.compact.share} scope={m.compact.scope} size={size} icon={size >= 56} />}
      {!!label && <k.T text={label} size={11.5} weight={600} lines={size < 36 ? 2 : 1} style={{ ...wide, textAlign: 'center' }} />}
      {showExam && <k.T text={m.exam.days === 0 ? 'Exam today' : `Exam in ${m.exam.days}d`} size={11} color={k.c.accent} />}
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
        {list.length ? <Box style={{ ...wide, marginLeft: -9 }}>{fit(list, n).map(t => <k.TaskRow key={t.key} t={t} height={line} />)}</Box>
          : <k.T text={!m.next ? 'No tasks today.' : m.next.late ? `No tasks today. Catch up on ${m.next.phase || m.next.title}` : `No tasks today. Next: ${m.next.phase || m.next.title}`} size={13} color={k.c.mute} lines={3} style={{ marginTop: 6 }} />}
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

const ExamInside = ({ k, m, short, lines = 1 }) => [
  <k.Ic key="i" name="exam" size={20} />,
  <k.T key="t" text={m.exam ? m.exam.name : m.noExam} size={lines > 1 ? 12 : 13.5} lines={lines} weight={600} style={{ marginLeft: 10, width: 0, flex: 1 }} />,
  m.exam && <k.T key="d" text={daysLeft(m.exam.days, short)} size={13} weight={600} color={k.c.accent} style={{ marginLeft: 8 }} />,
];
const ExamLine = ({ k, m, height, style = {}, short = false }) => <Box style={{ ...k.card, ...row, ...wide, height, paddingHorizontal: 12, ...style }}>{ExamInside({ k, m, short })}</Box>;

/* ---------- full width, one row ---------- */
function Strip({ k, m, h }) {
  const t = m.next;
  return (
    <Box style={{ ...row, width: 'match_parent', height: 'match_parent', paddingHorizontal: 12 }}>
      <k.Ring value={m.compact.share} scope={m.compact.scope} size={Math.floor(Math.min(h - 18, 64))} />
      <Box style={{ width: 0, flex: 1, marginLeft: 12 }}>
        <k.T text={t ? t.title : 'All done'} size={14.5} weight={600} />
        <k.T text={[t && when(t), m.exam && `exam ${m.exam.days === 0 ? 'today' : `in ${m.exam.days} d`}`].filter(Boolean).join(' · ') || 'Nothing left to do'} size={12} color={t?.late ? k.c.warn : k.c.mute} style={{ marginTop: 2 }} />
      </Box>
      {t && <k.Tick t={t} size={26} height={48} />}
    </Box>
  );
}

/* ---------- medium and large: three views, changed with the arrows ---------- */
// Android keeps sideways swipes for moving between home screens, so the widget uses arrows.
// Swiping up or down scrolls the list. A scroll never ticks anything: Android cancels the tap.
const HEAD = 36, MAX_ROWS = 30;
const open = (view, scope = '') => ({ clickAction: 'OPEN_URI', clickActionData: { uri: viewLink(view, scope) } });

function ViewHead({ k, m, w }) {
  const arrow = (by, icon) => {
    const to = stepView(m.view, by);
    return <Box clickAction="VIEW" clickActionData={{ view: to }} accessibilityLabel={`Show ${VIEW_NAMES[to]}`} style={{ width: w < 270 ? 42 : 48, height: HEAD, alignItems: 'center', justifyContent: 'center' }}><k.Ic name={icon} size={20} color={k.c.ink} /></Box>;
  };
  return (
    <Box style={{ ...row, ...wide, height: HEAD }}>
      {arrow(-1, 'prev')}
      <Box {...open(m.view, m.tab)} accessibilityLabel={`${VIEW_NAMES[m.view]}, view ${VIEWS.indexOf(m.view) + 1} of ${VIEWS.length}. Open it in the app`} style={{ ...row, width: 0, flex: 1, height: HEAD, justifyContent: 'center' }}>
        <k.T text={VIEW_NAMES[m.view]} size={w < 270 ? 13 : 14.5} weight={600} />
        <k.T text={`${VIEWS.indexOf(m.view) + 1}${w < 270 ? '/' : ' of '}${VIEWS.length}`} size={w < 270 ? 10.5 : 11.5} color={k.c.mute} style={{ marginLeft: w < 270 ? 5 : 7 }} />
      </Box>
      {arrow(1, 'next')}
    </Box>
  );
}

// A list that scrolls. Each row has a fixed height, and the last one says when there is more in the app.
// `before` and `after` are ready-made rows, such as the exam, that scroll with the list.
// It fills its box: the home screen can give a little less height than it reported, so the box is never a fixed size.
function Scroll({ k, m, items, line, height, empty, children, before = [], after = [] }) {
  if (!items.length && !before.length && !after.length) return <Box style={{ ...wide, height: 'match_parent', justifyContent: 'center', paddingHorizontal: 10 }}><k.T text={empty} size={13} color={k.c.mute} lines={height >= 40 ? 2 : 1} /></Box>;
  const rest = items.length - MAX_ROWS;
  return (
    <ListWidget style={{ width: 'match_parent', height: 'match_parent' }}>
      {before}
      {items.slice(0, MAX_ROWS).map(children)}
      {!items.length && <Box key="none" {...open(m.view, m.tab)} style={{ ...wide, height: 40, justifyContent: 'center', paddingHorizontal: 10 }}><k.T text={empty} size={12.5} color={k.c.mute} lines={2} /></Box>}
      {rest > 0 && <Box key="rest" {...open(m.view, m.tab)} style={{ ...row, ...wide, height: line, paddingHorizontal: 10 }}><k.T text={`+ ${rest} more in the app`} size={12} color={k.c.mute} style={{ width: 0, flex: 1 }} /></Box>}
      {after}
    </ListWidget>
  );
}

const Two = ({ k, m, line, title, sub, icon = '', iconColor = '', end = '', warn = false }) => (
  <Box {...open(m.view, m.tab)} style={{ ...row, ...wide, height: line, paddingHorizontal: 8 }}>
    {!!icon && <k.Ic name={icon} size={17} color={iconColor || k.c.accent} style={{ marginRight: 9 }} />}
    <Box style={{ width: 0, flex: 1 }}>
      <k.T text={title} size={13.5} weight={500} />
      <k.T text={sub} size={11.5} color={warn ? k.c.warn : k.c.mute} />
    </Box>
    {!!end && <k.T text={end} size={13} weight={600} color={k.c.accent} style={{ marginLeft: 8 }} />}
  </Box>
);

const TWO = 42;
const examSub = e => `${shortDate(e.date)}${e.total ? ` · ${e.left ? `${e.left} task${e.left === 1 ? '' : 's'} left` : 'all tasks done'}` : ''}`;
const Exams = ({ k, m, items, height }) => (
  <Scroll k={k} m={m} items={items} line={TWO} height={height} empty={m.noExam}>
    {e => <Two key={e.key} k={k} m={m} line={TWO} title={e.name} sub={e.review ? "Review " + shortDate(e.review) : examSub(e)} end={e.days ? `${e.days} d` : 'Today'} />}
  </Scroll>
);
const KIND = { load: 'warn', warn: 'warn', next: 'clock', test: 'pencil', late: 'behind' };
const Steps = ({ k, m, items, height }) => (
  <Scroll k={k} m={m} items={items} line={TWO} height={height} empty="Nothing to do now. All done.">
    {r => <Two key={r.id} k={k} m={m} line={TWO} title={r.title} sub={r.why} icon={KIND[r.kind]} warn={r.kind === 'late'} iconColor={r.kind === 'next' || r.kind === 'test' ? k.c.accent : k.c.warn} />}
  </Scroll>
);
const Load = ({ k, m, size }) => {
  const { load, level } = m.adapt.status;
  if (load == null) return <Box style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}><k.Ic name="adapt" size={Math.round(size * 0.5)} /></Box>;
  return <k.Ring value={load} size={size} scope="load" text={load > 9.99 ? '>999%' : pct(load)} color={level === 'ok' ? k.c.accent : k.c.warn} />;
};
const freeText = m => (!m.next ? 'All done.' : `No tasks today. Next: ${m.next.phase || m.next.title}, ${m.next.day}`);

const AlertInside = ({ k, m, lines = 1 }) => [
  <k.Ic key="i" name="warn" size={18} color={k.c.warn} />,
  <k.T key="t" text={m.alert.title} size={lines > 1 ? 12 : 13} lines={lines} weight={600} style={{ marginLeft: 10, width: 0, flex: 1 }} />,
  <k.Ic key="n" name="next" size={16} color={k.c.mute} />,
];

// The exam countdown at the top of the medium Progress list; the tasks follow when it is scrolled.
const ExamTop = ({ k, m, w, height }) => (
  <Box {...open('countdown')} style={{ ...wide, height, paddingHorizontal: 8, justifyContent: 'center' }}>
    <Box style={{ ...row, ...wide }}>
      <k.Ic name="exam" size={19} /><k.T text={m.exam.name} size={13.5} weight={600} style={{ marginLeft: 8, width: 0, flex: 1 }} />
      {height < 60 && <k.T text={daysLeft(m.exam.days, true)} size={13} weight={600} color={k.c.accent} style={{ marginLeft: 6 }} />}
    </Box>
    {height >= 60 && <Box style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      <k.T text={m.exam.days || 'Today'} size={m.exam.days ? 28 : 21} weight={600} color={k.c.accent} />
      {m.exam.days > 0 && <k.T text={w < 300 || m.exam.days > 99 ? 'days' : m.exam.days === 1 ? 'day left' : 'days left'} size={12.5} style={{ marginLeft: 5, marginBottom: 5 }} />}
    </Box>}
  </Box>
);

/* ---------- full width, two rows ---------- */
function Medium({ k, m, w, h }) {
  const room = h - 4 - HEAD - 12, size = Math.floor(Math.min(room, w * 0.29, 118)), line = 34;
  // Today's tasks, then the missed ones, so overdue work stays in sight.
  const tasks = [...openFirst(m.today), ...m.late.map(t => ({ ...t, late: true }))];
  const left = {
    progress: () => <k.Ring value={m.compact.share} scope={m.compact.scope} size={size} icon={size >= 74} />,
    countdown: () => <Box style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {m.exam ? <k.T text={m.exam.days || 'Today'} size={m.exam.days ? Math.min(38, size * 0.46) : 17} weight={600} color={k.c.accent} /> : <k.Ic name="exam" size={30} />}
      {m.exam?.days > 0 && <k.T text={m.exam.days === 1 ? 'day left' : 'days left'} size={11.5} color={k.c.mute} />}
    </Box>,
    adaptive: () => <Load k={k} m={m} size={size} />,
  }[m.view];
  const list = {
    progress: () => <Box style={{ ...k.card, ...wide, height: 'match_parent', padding: 4 }}>
      <Scroll k={k} m={m} items={tasks} line={line} height={room - 8} empty={freeText(m)} before={m.exam ? [<ExamTop key="exam" k={k} m={m} w={w} height={room >= 100 ? 66 : 30} />] : []}>
        {t => <k.TaskRow key={t.key} t={t} height={line} dated={!!t.late} link={open('progress', m.tab)} />}
      </Scroll>
    </Box>,
    countdown: () => <Exams k={k} m={m} items={m.exams} height={room} />,
    adaptive: () => <Steps k={k} m={m} items={m.adapt.status.load == null ? [{ id: 'status', kind: 'warn', title: m.adapt.status.title, why: m.adapt.status.text }, ...m.adapt.rows] : m.adapt.rows} height={room} />,
  }[m.view];
  return (
    <Box style={{ width: 'match_parent', height: 'match_parent', paddingTop: 4, paddingHorizontal: 12, paddingBottom: 12 }}>
      <ViewHead k={k} m={m} w={w} />
      <Box style={{ ...row, ...wide, height: 0, flex: 1 }}>
        {left()}
        <Box style={{ width: 0, flex: 1, height: 'match_parent', marginLeft: 8 }}>{list()}</Box>
        {m.view === 'progress' && w >= 320 && <Box style={{ width: 58, height: 'match_parent', marginLeft: 8 }}>
          <Stat k={k} icon="flame" color={k.c.fire} value={m.streak} label={room >= 124 || room < 106 ? 'streak' : ''} style={{ height: 0, flex: 1, width: 'match_parent' }} />
          {room >= 106 && <Box style={{ height: 8, width: 1 }} />}
          {room >= 106 && <Stat k={k} icon="list" value={`${m.todayCount.done}/${m.todayCount.total}`} label={room >= 124 ? 'today' : ''} style={{ height: 0, flex: 1, width: 'match_parent' }} />}
        </Box>}
      </Box>
    </Box>
  );
}

const Stat = ({ k, icon, color = undefined, value, label, style, flat = false }) => (flat ? (
  <Box style={{ ...k.card, ...row, paddingHorizontal: 10, ...style }}>
    <k.Ic name={icon} size={18} color={color || k.c.accent} />
    <Box style={{ width: 0, flex: 1, marginLeft: 8 }}>
      <k.T text={value} size={14} weight={600} />
      <k.T text={label} size={10.5} color={k.c.mute} />
    </Box>
  </Box>
) : (
  <Box style={{ ...k.card, alignItems: 'center', justifyContent: 'center', ...style }}>
    <k.Ic name={icon} size={18} color={color || k.c.accent} />
    <k.T text={value} size={14.5} weight={600} style={{ marginTop: 2 }} />
    {!!label && <k.T text={label} size={11} color={k.c.mute} />}
  </Box>
));

/* ---------- full width, three rows or more ---------- */
const GAP = 10, TABS = 38, TILES = 68, FLAT = 44, EXAM = 46, ALERT = 42, LINE = 36, LIST_HEAD = 32, PAD = 8;
const PAIR = 420;   // from this width the exam and the alert stand side by side
export function plannedParts(m, h, w = 345) {
  let left = h - 4 - 14 - HEAD - GAP - 92 - TABS - GAP; const on = {};
  const cards = EXAM + GAP + (m.alert && w < PAIR ? ALERT + GAP : 0), list = 2 * LINE + PAD + LIST_HEAD + GAP;
  const tiles = w < PAIR ? TILES : FLAT;   // wide widgets have room for the label beside the icon
  if (left >= tiles + GAP + 60 + GAP) { on.tiles = tiles; left -= tiles + GAP; }
  if (left < cards + list) { on.mix = left - GAP; on.ring = 92; return on; }   // exam, alert and tasks share one scrolling list
  left -= cards + list;
  const count = m.tab === 'overall' ? m.groups.length : m.tasks.length;
  on.rows = Math.max(2, Math.min(count, 2 + left / LINE));   // a part of a row shows that the list goes on
  left -= Math.floor((on.rows - 2) * LINE);
  on.ring = Math.floor(Math.min(132, 92 + Math.max(0, left)));
  return on;
}

function Progress({ k, m, w, h }) {
  const on = plannedParts(m, h, w), pair = w >= PAIR && m.alert, { c } = k, slim = w < 290;
  on.ring = Math.floor(Math.min(on.ring, w * 0.38));
  const tabs = [['past', 'clock', 'Past'], ['today', 'calendar', 'Today'], ['overall', 'chart', 'Overall']];
  const bar = Math.max(40, Math.floor(w - 28 - on.ring - 14 - 4));
  const list = m.tab === 'overall' ? m.groups : m.tasks, items = m.tab === 'overall' || list.length <= on.rows ? list : openFirst(list), height = Math.floor((on.rows || 0) * LINE);
  const empty = { past: 'Nothing to catch up on.', overall: 'No subjects in this plan.' }[m.tab] || (m.next?.late ? `Nothing new today. Catch up on ${m.next.phase || m.next.title}` : freeText(m));
  const line = m.tab === 'overall' ? g => (
    <Box key={g.name} {...open('progress', m.tab)} style={{ ...row, ...wide, height: LINE, paddingHorizontal: 10 }}>
      <k.T text={g.name} size={13} weight={500} style={{ width: 0, flex: 1 }} />
      <k.Bar value={g.total ? g.done / g.total : 0} width={Math.floor(w * 0.34)} height={7} />
      <k.T text={`${g.done}/${g.total}`} size={12} color={c.mute} style={{ width: 46, textAlign: 'right' }} />
    </Box>
  ) : t => <k.TaskRow key={t.key} t={t} height={LINE} dated={m.tab === 'past'} link={open('progress', m.tab)} />;
  const edge = m.alert?.urgent ? c.warn : c.line;
  const exam = style => <Box style={{ ...k.card, ...row, height: EXAM, paddingHorizontal: 12, ...style }}>{ExamInside({ k, m, short: w < 290 || !!pair, lines: pair ? 2 : 1 })}</Box>;
  const alert = style => <Box style={{ ...k.card, ...row, height: pair ? EXAM : ALERT, paddingHorizontal: 12, borderColor: edge, ...style }}>{AlertInside({ k, m, lines: pair ? 2 : 1 })}</Box>;
  const half = { width: 0, flex: 1 }, both = pair && <Box style={{ ...row, ...wide }}>{exam(half)}{alert({ ...half, marginLeft: GAP })}</Box>;
  const card = (key, height, inside) => <Box key={key} {...open(m.view, m.tab)} style={{ ...wide, height: height + GAP }}>{inside}</Box>;
  const cards = pair ? [card('both', EXAM, both)] : [card('exam', EXAM, exam(wide)), m.alert && card('alert', ALERT, alert(wide))].filter(Boolean);
  const gap = { marginTop: GAP };
  return (
    <Box style={{ ...wide, height: 0, flex: 1 }}>
      <Box style={{ ...k.card, ...row, ...wide, height: TABS, borderRadius: 19, padding: 3 }}>
        {tabs.map(([id, icon, label]) => {
          const sel = m.tab === id;
          return (
            <Box key={id} clickAction="TAB" clickActionData={{ tab: id }} accessibilityLabel={`Show ${label}`} style={{ ...row, width: 0, flex: 1, height: 'match_parent', justifyContent: 'center', borderRadius: 16, ...(sel ? { backgroundColor: c.accent } : {}) }}>
              {!slim && <k.Ic name={icon} size={15} color={sel ? c.onAccent : c.mute} />}
              <k.T text={label} size={13} weight={600} color={sel ? c.onAccent : c.ink} style={{ marginLeft: slim ? 0 : 6 }} />
            </Box>
          );
        })}
      </Box>
      <Box style={{ ...row, ...wide, ...gap }}>
        <k.Ring value={m.share} size={on.ring} icon />
        <Box style={{ width: 0, flex: 1, marginLeft: 14 }}>
          <k.T text={m.title} size={slim ? 16 : 19} weight={600} />
          <k.T text={m.sub} size={13} color={c.mute} lines={slim ? 2 : 1} style={{ marginTop: 2, marginBottom: 9 }} />
          <k.Bar value={m.share} width={bar} height={10} />
        </Box>
      </Box>
      {on.tiles && <Box style={{ ...row, ...wide, ...gap }}>
        {[['flame', c.fire, m.streak, 'Streak'], ['trophy', c.accent, `${m.fullSoFar}/${m.daysSoFar}`, slim ? 'Full' : 'Full days'], ['behind', m.behind ? c.warn : c.accent, m.behind, 'Behind'], ['star', c.star, m.ready, 'Ready']].map(([icon, color, value, label], i) =>
          <Stat key={label} k={k} icon={icon} color={color} value={value} label={label} flat={on.tiles === FLAT} style={{ width: 0, flex: 1, height: on.tiles, ...(i ? { marginLeft: 8 } : {}) }} />)}
      </Box>}
      {on.mix ? <Box style={{ ...wide, height: 0, flex: 1, ...gap }}><Scroll k={k} m={m} items={items} line={LINE} height={on.mix} empty={empty} {...(m.tab === 'today' ? { before: cards } : { after: cards })}>{line}</Scroll></Box>
        : <Box style={{ ...k.card, ...wide, padding: 4, height: 0, flex: 1, ...gap }}>
          <ListHead k={k} icon={m.tab === 'overall' ? 'chart' : 'list'} text={{ past: 'Catch up', overall: 'By subject' }[m.tab] || 'Today’s tasks'} count={items.length > on.rows ? items.length : 0} />
          <Box style={{ ...wide, height: 0, flex: 1 }}><Scroll k={k} m={m} items={items} line={LINE} height={height} empty={empty}>{line}</Scroll></Box>
        </Box>}
      {!on.mix && <Box style={{ ...wide, ...gap }}>{both || exam(wide)}</Box>}
      {!on.mix && m.alert && !pair && <Box style={{ ...wide, ...gap }}>{alert(wide)}</Box>}
    </Box>
  );
}

const ListHead = ({ k, icon, text, count = 0 }) => (
  <Box style={{ ...row, ...wide, height: LIST_HEAD, paddingHorizontal: 8 }}>
    <k.Ic name={icon} size={17} />
    <k.T text={text} size={14} weight={600} style={{ marginLeft: 8, width: 0, flex: 1 }} />
    {count > 0 && <k.T text={`${count} · scroll`} size={12} color={k.c.mute} />}
  </Box>
);

// Countdown and Adaptive: what matters most on top, and a scrolling list in the rest of the space.
function TopAndList({ k, m, h, top, topHeight, icon, title, count, line, list }) {
  const room = h - 4 - 14 - HEAD - GAP - topHeight - GAP - LIST_HEAD - PAD;
  return (
    <Box style={{ ...wide, height: 0, flex: 1 }}>
      <Box style={{ ...row, ...wide, height: topHeight }}>{top}</Box>
      <Box style={{ ...k.card, ...wide, padding: 4, marginTop: GAP, height: 0, flex: 1 }}>
        <ListHead k={k} icon={icon} text={title} count={count * line > room ? count : 0} />
        <Box style={{ ...wide, height: 0, flex: 1 }}>{list(room)}</Box>
      </Box>
    </Box>
  );
}

function CountdownView({ k, m, w, h }) {
  const near = m.exams[0], others = m.exams.slice(1), size = Math.floor(Math.min(h < 270 ? 64 : 104, w * 0.32));
  const top = <Box style={{ ...row, ...wide, height: size }}>
    <Box style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {near ? <k.T text={near.days || 'Today'} size={near.days ? size * 0.46 : 20} weight={600} color={k.c.accent} /> : <k.Ic name="exam" size={36} />}
      {near?.days > 0 && <k.T text={near.days === 1 ? 'day left' : 'days left'} size={12} color={k.c.mute} />}
    </Box>
    <Box style={{ width: 0, flex: 1, marginLeft: 14 }}>
      <k.T text={near ? near.name : m.noExam} size={w < 290 ? 15 : 17} weight={600} lines={size >= 80 ? 2 : 1} />
      {near && <k.T text={examSub(near)} size={12.5} color={k.c.mute} style={{ marginTop: 2 }} />}
      {near && <k.T text={near.review ? "Final review " + shortDate(near.review) : "No review scheduled"} size={12} color={k.c.mute} />}
      {size >= 94 && near?.total > 0 && <Box style={{ marginTop: 8 }}><k.Bar value={(near.total - near.left) / near.total} width={Math.max(40, Math.floor(w - 28 - size - 14 - 4))} height={8} /></Box>}
    </Box>
  </Box>;
  if (others.length || !near) return <TopAndList k={k} m={m} h={h} top={top} topHeight={size} icon="exam" title="Next exams" count={others.length} line={TWO} list={height => <Exams k={k} m={m} items={others} height={height} />} />;
  return <TopAndList k={k} m={m} h={h} top={top} topHeight={size} icon="list" title="Before this exam" count={m.examTasks.length} line={LINE} list={height => (
    <Scroll k={k} m={m} items={m.examTasks} line={LINE} height={height} empty="No open tasks for this exam.">
      {t => <k.TaskRow key={t.key} t={t} height={LINE} dated link={open('countdown')} />}
    </Scroll>)} />;
}

function AdaptiveView({ k, m, w, h }) {
  const { status, rows } = m.adapt, items = rows.filter(r => r.kind !== 'load'), size = Math.floor(Math.min(h < 270 ? 64 : 104, w * 0.32));
  const top = <Box style={{ ...row, ...wide, height: size }}>
    <Load k={k} m={m} size={size} />
    <Box style={{ width: 0, flex: 1, marginLeft: 14 }}>
      <k.T text={status.title} size={w < 290 ? 15 : 17} weight={600} color={['replan', 'critical'].includes(status.level) ? k.c.warn : k.c.ink} />
      <k.T text={status.text} size={12.5} color={k.c.mute} lines={size >= 80 ? 3 : 2} style={{ marginTop: 3 }} />
    </Box>
  </Box>;
  return <TopAndList k={k} m={m} h={h} top={top} topHeight={size} icon="adapt" title="What to do next" count={items.length} line={TWO} list={height => <Steps k={k} m={m} items={items} height={height} />} />;
}

function Large({ k, m, w, h }) {
  const View = { progress: Progress, countdown: CountdownView, adaptive: AdaptiveView }[m.view];
  return (
    <Box style={{ width: 'match_parent', height: 'match_parent', paddingTop: 4, paddingHorizontal: 14, paddingBottom: 14 }}>
      <ViewHead k={k} m={m} w={w} />
      <Box style={{ width: 1, height: GAP }} />
      <View k={k} m={m} w={w} h={h} />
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

// `view` matters only where the arrows are shown. Progress needs more height before its list fits below the tabs.
export function pickLayout(w, h, view = 'progress') {
  if (w < 120) return Tiny;
  if (h < 116) return w < 230 ? Next : Strip;
  if (w < 230) return Today;
  return h < (view === 'progress' ? 294 : 214) ? Medium : Large;
}

export function Widget({ model, width, height, look, fontScale = 1 }) {
  const w = Math.max(40, Math.round(width)), h = Math.max(40, Math.round(height));
  const k = make(look, Math.min(1.15, Math.max(0.9, fontScale)));   // larger text settings help up to where it still fits
  const Layout = model.empty ? Empty : pickLayout(w, h, model.view);
  const link = model.empty ? { clickAction: 'OPEN_APP' } : open(model.view, model.tab);
  return (
    <OverlapWidget {...link} accessibilityLabel="Study Reminders. Open the app" style={{ width: 'match_parent', height: 'match_parent' }}>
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
