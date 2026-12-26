// Progress dashboard: half-circle gauge, stat tiles, today's checklist, calendar, exam countdown, subject & phase bars.
import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Animated, PanResponder, AccessibilityInfo, AppState } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Glass } from './Glass';
import { Icon, slotIconName } from './Icons';
import { withFonts } from './theme';
import { progressStats, itemKey, isExamItem, nice, cleanText, iso } from './parse';
import { upcomingExams, adaptive } from './planState';
import { VIEWS, VIEW_NAMES, stepView, isSwipe, swipeStep } from './views';

const alpha = (hex, a) => hex + Math.round(a * 255).toString(16).padStart(2, '0');
const pct = x => `${Math.round(x * 100)}`;

export function CheckBox({ checked, onPress, c, size = 24 }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked }}
      style={{ width: size, height: size, borderRadius: 8, alignItems: 'center', justifyContent: 'center',
        backgroundColor: checked ? c.accent : 'transparent', borderWidth: checked ? 0 : 1.5, borderColor: c.faint }}>
      {checked && <Icon name="check" size={size * 0.62} color={c.onAccent} strokeWidth={2.6} />}
    </Pressable>
  );
}

// Half-circle gauge with a big thin number, like a dashboard dial.
function Gauge({ value, c, s, width = 240, stroke = 12 }) {
  const r = (width - stroke) / 2, cx = width / 2, cy = r + stroke / 2;
  const arc = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  const len = Math.PI * r;
  return (
    <View style={{ width, height: cy + 8, alignItems: 'center', justifyContent: 'flex-end' }}>
      <Svg width={width} height={cy + stroke / 2} style={StyleSheet.absoluteFill}>
        <Path d={arc} stroke={c.track} strokeWidth={stroke} fill="none" strokeLinecap="round" />
        {value > 0 && <Path d={arc} stroke={c.accent} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${len * value} ${len}`} />}
      </Svg>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
        <Text style={s.gaugeNum}>{pct(value)}</Text><Text style={s.gaugeUnit}>%</Text>
      </View>
    </View>
  );
}

function Bar({ label, done, total, s }) {
  const v = total ? done / total : 0;
  return (
    <View style={s.barRow}>
      <Text style={s.barLabel} numberOfLines={1}>{label}</Text>
      <View style={s.track}><View style={[s.fill, { width: `${v * 100}%` }]} /></View>
      <Text style={s.barValue}>{done}/{total}</Text>
    </View>
  );
}

function TaskRow({ it, plan, done, onToggle, c, s }) {
  const key = itemKey(it), on = !!done[key], sl = plan.slots[it.slot];
  return (
    <View style={s.task}>
      <CheckBox checked={on} onPress={() => onToggle(key)} c={c} />
      <Icon name={isExamItem(it) ? 'exam' : slotIconName(it.slot)} size={18} color={c.mute} />
      <Text style={s.taskTime}>{it.time || sl.time}</Text>
      <Text style={[s.taskText, on && s.taskDone]}>{cleanText(it.text)}</Text>
    </View>
  );
}

const Head = ({ icon, title, s, c, right = undefined }) => (
  <View style={s.head}>
    <View style={s.headIcon}><Icon name={icon} size={16} color={c.ink} /></View>
    <Text style={s.h2}>{title}</Text>
    {right}
  </View>
);

// Exam rows are calendar milestones, never unfinished study sessions.
function summary(plan, done, today) {
  const work = plan.items.filter(it => !isExamItem(it)), exams = upcomingExams(plan, done, today);
  const finished = work.filter(it => done[itemKey(it)]).length;
  const daily = work.filter(it => it.date === today);
  const past = work.filter(it => it.date < today);
  return { pastTotal: past.length, pastDone: past.filter(it => done[itemKey(it)]).length, exams, finished, total: work.length, todayTotal: daily.length,
    todayDone: daily.filter(it => done[itemKey(it)]).length };
}

const STEP_ICON = { warn: 'warn', next: 'time', test: 'score', late: 'behind' };
// Viewing the dashboard never changes the schedule.
function Adaptive({ adapt, onRedo, c, s }) {
  const { status, rows } = adapt, tight = ['replan', 'critical'].includes(status.level);
  const steps = rows.filter(r => r.kind !== 'load');
  return <View style={s.overview}>
    <Text style={s.eyebrow}>What to do next</Text>
    {status.load != null && <Text style={[s.gaugeNum, { color: tight ? c.bad : c.accent }]}>{status.load > 9.99 ? '>999' : pct(status.load)}<Text style={s.gaugeUnit}>%</Text></Text>}
    {status.load != null && <Text style={s.muted}>of your study time is needed</Text>}
    <Text style={s.focusTitle}>{status.title}</Text>
    <Text style={s.heroSub}>{status.text}</Text>
    <View style={s.steps}>
      {steps.slice(0, 5).map(r => <View key={r.id} style={s.step}>
        <Icon name={STEP_ICON[r.kind]} size={18} color={r.kind === 'warn' || r.kind === 'late' ? c.bad : c.accent} />
        <View style={{ flex: 1 }}><Text style={s.stepTitle}>{r.title}</Text><Text style={s.muted}>{r.why}</Text></View>
      </View>)}
      {!steps.length && <Text style={s.muted}>Nothing to do now. All done.</Text>}
      {steps.length > 5 && <Text style={s.muted}>and {steps.length - 5} more in the calendar below</Text>}
    </View>
    <Text style={[s.heroSub, { marginTop: 14 }]}>After you confirm daily study time, marking missed work or saving a score can move a session. Swiping only changes the view.</Text>
    {(tight || rows.some(r => r.kind === 'warn')) && <Pressable onPress={() => onRedo(tight ? `${status.title}. ${status.text}` : rows.filter(r => r.kind === 'warn').map(r => `${r.title}. ${r.why}`).join(' '))} accessibilityRole="button" style={[s.segment, { flex: 0, backgroundColor: c.chip, marginTop: 12, paddingHorizontal: 18 }]}>
      <Text style={s.segmentText}>Get a new timetable</Text>
    </Pressable>}
  </View>;
}

function Overview({ scope, onScope, data, adapt, view, onView, onRedo, c, s }) {
  const [index, setIndex] = useState(0);
  const { exams, todayDone, todayTotal } = data;
  const selected = scope === 'today' && !todayTotal ? 'overall' : scope;
  const [finished, total] = selected === 'past' ? [data.pastDone, data.pastTotal] :
    selected === 'today' ? [todayDone, todayTotal] : [data.finished, data.total];
  const pos = Math.min(index, Math.max(0, exams.length - 1));
  const e = exams[pos];
  const move = step => setIndex((pos + step + exams.length) % exams.length);
  const fade = React.useRef(new Animated.Value(1)).current;
  const reduced = React.useRef(true);
  React.useEffect(() => {
    let active = true;
    const update = on => { if (active) reduced.current = on; };
    AccessibilityInfo.isReduceMotionEnabled().then(update).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', update);
    return () => { active = false; sub.remove(); };
  }, []);
  React.useEffect(() => {
    if (reduced.current) { fade.setValue(1); return; }
    fade.setValue(0);
    const animation = Animated.timing(fade, { toValue: 1, duration: 190, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [view, pos, fade]);
  // One responder for the life of the card, and each swipe is measured from its own first touch.
  // A new responder on every redraw would mix in where the last swipe ended.
  const latest = React.useRef(null);
  latest.current = { view, onView };
  const swipe = React.useRef(null);
  if (!swipe.current) {
    let x = 0, y = 0;
    const moved = e => ({ dx: e.nativeEvent.pageX - x, dy: e.nativeEvent.pageY - y });
    swipe.current = PanResponder.create({
      onStartShouldSetPanResponderCapture: e => { x = e.nativeEvent.pageX; y = e.nativeEvent.pageY; return false; },
      // Taking over the touch cancels any button under the finger, so a swipe never presses one.
      onMoveShouldSetPanResponder: (e, g) => g.numberActiveTouches === 1 && isSwipe(moved(e)),
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: e => {
        const by = swipeStep(moved(e));
        if (!by) return;
        const to = stepView(latest.current.view, by);
        latest.current.onView(to);
        AccessibilityInfo.announceForAccessibility(`${VIEW_NAMES[to]}, view ${VIEWS.indexOf(to) + 1} of ${VIEWS.length}`);
      },
    });
  }
  return <Glass style={s.card} radius={28}>
    <View style={s.switcher} accessibilityRole="tablist">
      {VIEWS.map(v =>
        <Pressable key={v} accessibilityRole="tab" accessibilityState={{ selected: view === v }}
          onPress={() => onView(v)} style={[s.segment, view === v && { backgroundColor: c.accent }]}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[s.segmentText, { color: view === v ? c.onAccent : c.ink }]}>{VIEW_NAMES[v]}</Text>
        </Pressable>)}
    </View>
    <Animated.View {...swipe.current.panHandlers} style={{ opacity: fade, transform: [{ perspective: 800 },
      { rotateX: fade.interpolate({ inputRange: [0, 1], outputRange: ['-8deg', '0deg'] }) }] }}>
      {view === 'progress' ? <View style={s.overview}>
        <View style={s.switcher}>
          {['past', 'today', 'overall'].map(id => <Pressable key={id} accessibilityRole="button"
            accessibilityState={{ selected: scope === id }} onPress={() => onScope(id)}
            style={[s.segment, scope === id && { backgroundColor: c.accent }]}>
            <Text style={[s.segmentText, { color: scope === id ? c.onAccent : c.ink }]}>{id[0].toUpperCase() + id.slice(1)}</Text>
          </Pressable>)}
        </View>
        <Text style={s.eyebrow}>{scope !== selected ? 'No tasks today · full plan' : 'Study tasks · ' + selected}</Text>
        {total ? <Gauge value={finished / total} c={c} s={s} width={210} /> : null}
        <Text style={s.heroSub}>{total ? finished + ' of ' + total + ' complete' : 'No study tasks in this period'}</Text>
        <View style={s.daily}>
          <Text style={s.h2}>Today</Text><Text style={s.examName}>{todayTotal ? todayDone + ' / ' + todayTotal : 'No study tasks'}</Text>
        </View>
        {todayTotal > 0 && <View style={s.dailyTrack} accessibilityRole="progressbar"
          accessibilityLabel="Study tasks completed today" accessibilityValue={{ min: 0, max: todayTotal, now: todayDone }}>
          <View style={[s.fill, { width: (100 * todayDone / todayTotal) + '%' }]} />
        </View>}
        {e && <Pressable onPress={() => onView('countdown')} accessibilityRole="button" style={s.shortcut}>
          <Icon name="exam" size={18} color={c.accent} />
          <Text numberOfLines={2} style={s.h2}>{exams[0].name}</Text>
          <Text style={s.examName}>{exams[0].days ? exams[0].days + 'd  ›' : 'Today  ›'}</Text>
        </Pressable>}
      </View> : view === 'adaptive' ? <Adaptive adapt={adapt} onRedo={onRedo} c={c} s={s} /> : e ? <View style={s.overview} accessibilityLiveRegion="polite">
        <Text style={s.eyebrow}>Exam {pos + 1} of {exams.length}</Text>
        <Text style={[s.gaugeNum, { color: c.accent }]}>{e.days || 'Today'}</Text>
        {e.days > 0 && <Text style={s.muted}>{e.days === 1 ? 'day left' : 'days left'}</Text>}
        <Text style={s.focusTitle}>{e.name}</Text>
        <Text style={s.heroSub}>{nice(e.date)} · {e.date.slice(0,4)}{e.time ? ' · ' + e.time : ''}{e.total ? ` · ${e.left.length} of ${e.total} tasks left` : ''}</Text>
        <Text style={s.heroSub}>{e.review ? "Final review · " + nice(e.review) : "No review scheduled"}</Text>
        {exams.length > 1 && <View style={s.daily}>
          {[-1, 1].map(step => <Pressable key={step} onPress={() => move(step)} accessibilityRole="button"
            style={[s.segment, { backgroundColor: c.chip }]}>
            <Text style={s.segmentText}>{step < 0 ? '‹ Previous' : 'Next ›'}</Text>
          </Pressable>)}
        </View>}
      </View> : <Text style={[s.heroSub, { paddingVertical: 32 }]}>No upcoming exams in this plan.</Text>}
    </Animated.View>
    <View style={s.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {VIEWS.map(v => <View key={v} style={[s.dot, view === v && { width: 18, backgroundColor: c.accent }]} />)}
    </View>
  </Glass>;
}

export default function Dashboard({ scope, onScope, plan, done, onToggle, today: initialDate, c, check, scores, hoursPerDay, view, onView, onRedo }) {
  const [today, setToday] = useState(initialDate);
  React.useEffect(() => {
    let timer;
    const refresh = () => {
      clearTimeout(timer);
      const now = new Date(), next = new Date(now);
      next.setHours(24, 0, 0, 50);
      setToday(iso(now));
      timer = setTimeout(refresh, next.getTime() - now.getTime());
    };
    refresh();
    const sub = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => { clearTimeout(timer); sub.remove(); };
  }, [initialDate]);
  const data = useMemo(() => summary(plan, done, today), [plan, done, today]);
  const now = new Date(), clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const adapt = useMemo(() => adaptive({ plan, done, check: scores, hoursPerDay, today, now: clock }), [plan, done, scores, hoursPerDay, today, clock]);
  const s = useMemo(() => makeStyles(c), [c]);
  const st = useMemo(() => progressStats(plan, done, today), [plan, done, today]);
  const [sel, setSel] = useState(today);

  const weeks = useMemo(() => {
    if (!st.days.length) return [];
    const first = new Date(st.days[0].date + 'T00:00'), last = new Date(st.days[st.days.length - 1].date + 'T00:00');
    const start = new Date(first); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    const byDate = Object.fromEntries(st.days.map(d => [d.date, d]));
    // Only weeks with something planned: a far-off exam must not push the task list down by a year of blank rows.
    const out = []; let empty = 0, month = '';
    for (let d = new Date(start); d <= last; ) {
      const wk = [];
      for (let i = 0; i < 7; i++, d.setDate(d.getDate() + 1)) {
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        wk.push({ key, n: d.getDate(), day: byDate[key] });
      }
      const first = wk.find(x => x.day);
      if (!first) { empty++; continue; }
      const m = `${nice(first.key).split(' ')[2]} ${first.key.slice(0, 4)}`;
      out.push({ key: wk[0].key, days: wk, gap: empty, month: m !== month ? m : '' });
      month = m; empty = 0;
    }
    return out;
  }, [st.days]);

  const selDay = st.days.find(d => d.date === sel);
  const overdue = st.overdue;
  const behind = overdue.length;
  const { todayDone, todayTotal } = data;

  return (
    <View>
      <Overview scope={scope} onScope={onScope} data={data} adapt={adapt} view={view} onView={onView} onRedo={onRedo} c={c} s={s} />

      {check}

      {/* Tiles */}
      <View style={s.tiles}>
        <Tile s={s} c={c} icon="streak" value={`${st.streak}`} unit={st.streak === 1 ? 'day' : 'days'} label="Streak" />
        <Tile s={s} c={c} icon="today" value={`${todayDone}/${todayTotal}`} label="Today" />
        <Tile s={s} c={c} icon="trophy" value={`${st.fullSoFar}`} unit={`/ ${st.daysSoFar}`} label="Days complete" />
        <Tile s={s} c={c} icon="behind" value={`${behind}`} label="Behind" warn={behind > 0} />
      </View>

      {/* Today */}
      <Glass style={s.card}>
        <Head icon="list" title={`Today · ${nice(today)}`} s={s} c={c} />
        {st.today ? st.today.items.map(it => <TaskRow key={it.id} it={it} plan={plan} done={done} onToggle={onToggle} c={c} s={s} />)
          : <Text style={s.muted}>No tasks today.</Text>}
        {behind > 0 && (
          <>
            <Text style={[s.eyebrow, { marginTop: 14 }]}>Catch up</Text>
            {overdue.slice(0, 5).map(it => (
              <View key={it.id}><Text style={s.overdueDate}>{nice(it.date)}</Text><TaskRow it={it} plan={plan} done={done} onToggle={onToggle} c={c} s={s} /></View>
            ))}
            {behind > 5 && <Text style={s.muted}>and {behind - 5} more in the calendar below</Text>}
          </>
        )}
      </Glass>

      {/* Calendar */}
      <Glass style={s.card}>
        <Head icon="calendar" title="Daily progress" s={s} c={c} />
        <View style={s.weekRow}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Text key={i} style={s.wd}>{d}</Text>)}</View>
        {weeks.map(wk => (
          <View key={wk.key}>
          {wk.gap > 0 && <Text style={s.gap}>Nothing planned for {wk.gap} week{wk.gap > 1 ? 's' : ''}</Text>}
          {!!wk.month && <Text style={s.month}>{wk.month}</Text>}
          <View style={s.weekRow}>
            {wk.days.map(cell => {
              const d = cell.day;
              if (!d) return <View key={cell.key} style={s.cellEmpty} />;
              const future = d.date > today, frac = d.total ? d.done / d.total : 0;
              const bg = frac === 1 ? c.accent : frac > 0 ? alpha(c.accent, 0.35) : future ? 'transparent' : c.chip;
              return (
                <Pressable key={cell.key} onPress={() => setSel(d.date)}
                  style={[s.cell, { backgroundColor: bg }, future && frac === 0 && s.cellFuture, d.date === today && s.cellToday, d.date === sel && s.cellSel]}>
                  <Text style={[s.cellN, frac === 1 && { color: c.onAccent }]}>{cell.n}</Text>
                  {d.exam && <View style={[s.cellExam, { backgroundColor: c.dark ? '#0b1a12' : '#ffffff' }]}><Icon name="exam" size={10} color={c.accent} strokeWidth={2} /></View>}
                </Pressable>
              );
            })}
          </View>
          </View>
        ))}
        <View style={s.legend}>
          <Swatch s={s} color={c.chip} label="Not done" />
          <Swatch s={s} color={alpha(c.accent, 0.35)} label="Partly" />
          <Swatch s={s} color={c.accent} label="All done" />
          <View style={s.legendItem}><Icon name="exam" size={13} color={c.accent} /><Text style={s.legendText}>Exam</Text></View>
        </View>
        {selDay && (
          <View style={s.selBox}>
            <Text style={s.selTitle}>{nice(selDay.date)}{selDay.date === today ? ' · Today' : ''}</Text>
            <Text style={[s.muted, { marginBottom: 4 }]}>{selDay.total ? `${selDay.done}/${selDay.total} done` : 'Exam day'}{selDay.phase ? ` · ${selDay.phase}` : ''}</Text>
            {selDay.items.map(it => <TaskRow key={it.id} it={it} plan={plan} done={done} onToggle={onToggle} c={c} s={s} />)}
          </View>
        )}
      </Glass>

      {st.examGroups.length > 0 && (
        <Glass style={s.card}>
          <Head icon="exam" title="By exam" s={s} c={c} />
          {st.examGroups.map(x => <Bar key={x.name} label={x.name} done={x.done} total={x.total} s={s} />)}
        </Glass>
      )}
      {st.subjects.length > 0 && (
        <Glass style={s.card}>
          <Head icon="subjects" title="By subject" s={s} c={c} />
          {st.subjects.map(x => <Bar key={x.name} label={x.name} done={x.done} total={x.total} s={s} />)}
        </Glass>
      )}
      {st.phases.length > 0 && (
        <Glass style={s.card}>
          <Head icon="layers" title="By phase" s={s} c={c} />
          {st.phases.map(x => <Bar key={x.name} label={x.name} done={x.done} total={x.total} s={s} />)}
        </Glass>
      )}
    </View>
  );
}

const Tile = ({ s, c, icon, value, unit = undefined, label, warn = false }) => (
  <Glass style={s.tile} radius={20}>
    <View style={s.tileTop}><Text style={s.tileLabel}>{label}</Text><Icon name={icon} size={16} color={warn ? c.bad : c.mute} /></View>
    <Text style={[s.tileValue, warn && { color: c.bad }]}>{value}{unit ? <Text style={s.tileUnit}> {unit}</Text> : null}</Text>
  </Glass>
);
const Swatch = ({ s, color, label }) => (
  <View style={s.legendItem}><View style={[s.swatch, { backgroundColor: color }]} /><Text style={s.legendText}>{label}</Text></View>
);

const makeStyles = c => StyleSheet.create(withFonts({
  card: { padding: 18, marginBottom: 12 },
  switcher: { flexDirection: 'row', backgroundColor: c.chip, padding: 4, borderRadius: 20, marginBottom: 16 },
  segment: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, paddingHorizontal: 4 },
  segmentText: { fontSize: 14, fontWeight: '600', color: c.ink },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 16 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.track },
  steps: { alignSelf: 'stretch', marginTop: 16, gap: 12 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepTitle: { color: c.ink, fontSize: 14, fontWeight: '500' },
  daily: { flexDirection: 'row', alignItems: 'center', marginTop: 18, alignSelf: 'stretch', gap: 8 },
  dailyTrack: { height: 8, borderRadius: 5, backgroundColor: c.track, overflow: 'hidden', marginTop: 10, alignSelf: 'stretch' },
  shortcut: { flexDirection: 'row', gap: 10, backgroundColor: c.exam, borderRadius: 16, padding: 14, marginTop: 18, alignItems: 'center', alignSelf: 'stretch' },
  focusTitle: { color: c.ink, fontSize: 22, textAlign: 'center', fontWeight: '600', marginTop: 12 },
  overview: { alignItems: 'center', paddingTop: 4, paddingBottom: 4 },
  eyebrow: { color: c.mute, fontSize: 12, fontWeight: '500', letterSpacing: 0.4, textTransform: 'uppercase', marginBottom: 10, alignSelf: 'flex-start' },
  gaugeNum: { color: c.ink, fontSize: 64, fontWeight: '300', letterSpacing: -2.5, lineHeight: 68, fontVariant: ['tabular-nums'] },
  gaugeUnit: { color: c.mute, fontSize: 22, fontWeight: '300', marginTop: 8, marginLeft: 2 },
  heroSub: { color: c.mute, fontSize: 13, marginTop: 6, textAlign: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.chip, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: c.line },
  chipText: { fontSize: 13, fontWeight: '500' },
  muted: { color: c.mute, fontSize: 13 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  headIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: c.chip, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth * 2, borderColor: c.line },
  h2: { fontSize: 16, fontWeight: '600', color: c.ink, flex: 1, letterSpacing: -0.2 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  tile: { flexGrow: 1, flexBasis: '45%', padding: 16, gap: 10 },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tileValue: { fontSize: 32, fontWeight: '300', color: c.ink, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  tileUnit: { fontSize: 14, fontWeight: '400', color: c.mute, letterSpacing: 0 },
  tileLabel: { color: c.mute, fontSize: 12, fontWeight: '500' },
  task: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  taskTime: { color: c.ink, fontWeight: '500', width: 42, fontSize: 13, fontVariant: ['tabular-nums'] },
  taskText: { flex: 1, color: c.ink, fontSize: 14, lineHeight: 20 },
  taskDone: { color: c.faint, textDecorationLine: 'line-through' },
  overdueDate: { color: c.bad, fontSize: 12, fontWeight: '500', marginTop: 6 },
  weekRow: { flexDirection: 'row', gap: 6, marginBottom: 8, paddingTop: 2 },
  month: { color: c.mute, fontSize: 12, fontWeight: '600', marginTop: 4, marginBottom: 6 },
  gap: { color: c.faint, fontSize: 12, textAlign: 'center', paddingVertical: 8 },
  wd: { flex: 1, textAlign: 'center', color: c.faint, fontSize: 11, fontWeight: '500' },
  cell: { flex: 1, aspectRatio: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  cellEmpty: { flex: 1, aspectRatio: 1 },
  cellFuture: { borderWidth: StyleSheet.hairlineWidth * 2, borderColor: c.line },
  cellToday: { borderWidth: 1.5, borderColor: c.ink },
  cellSel: { transform: [{ scale: 1.08 }] },
  cellN: { color: c.ink, fontSize: 13, fontWeight: '500', fontVariant: ['tabular-nums'] },
  cellExam: { position: 'absolute', top: -6, right: -5, zIndex: 2, width: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth * 2, borderColor: c.line },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { color: c.mute, fontSize: 12 },
  swatch: { width: 12, height: 12, borderRadius: 4, borderWidth: StyleSheet.hairlineWidth * 2, borderColor: c.line },
  selBox: { marginTop: 14, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: c.line },
  selTitle: { color: c.ink, fontWeight: '600', fontSize: 15 },
  exam: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: c.line },
  examName: { color: c.ink, fontWeight: '600', fontSize: 15 },
  countBox: { alignItems: 'flex-end', minWidth: 56 },
  countN: { color: c.ink, fontSize: 30, fontWeight: '300', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  countL: { color: c.mute, fontSize: 11 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7 },
  barLabel: { color: c.ink, fontWeight: '500', fontSize: 13, width: 104 },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: c.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3, backgroundColor: c.accent },
  barValue: { color: c.mute, fontSize: 12, width: 44, textAlign: 'right', fontVariant: ['tabular-nums'] },
}));
