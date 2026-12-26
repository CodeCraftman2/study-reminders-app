// Plan check: alerts, "Did you do these?", test scores, and the prompts for an outside AI.
// Everything runs on the phone. Nothing is sent unless the student copies or shares it.
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, Modal, ScrollView, Share, StyleSheet, Platform, KeyboardAvoidingView, Switch } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Glass } from './Glass';
import { Icon } from './Icons';
import { withFonts } from './theme';
import { nice, itemKey, SKILLS } from './parse';
import { groupScores } from './planCheck';
import { topicOf } from './planState';

const hours = min => { const h = Math.round(min / 6) / 10; return `${h} hour${h === 1 ? '' : 's'}`; };
const days = n => `${n} day${n === 1 ? '' : 's'}`;

export function alertText(a) {
  if (a.kind === 'load') {
    const sum = `${hours(a.work)} of work, ${hours(a.time)} left before ${a.exam.end ? a.exam.subject : `${a.exam.subject} (${nice(a.exam.date)})`}.`;
    if (a.level === 'light') return ['Your plan is getting tight', sum];
    if (a.level === 'replan') return ['Time to redo your timetable', `${sum} There is almost no room left for missed work.`];
    return ['The work no longer fits', `${sum} Get a new timetable, or choose what comes first.`];
  }
  if (a.kind === 'missed-days') return [`${days(a.days)} missed in a row`, 'If this keeps happening, get a lighter timetable.'];
  if (a.kind === 'weak-score') return [`${a.topic} needs more practice`, `Your last ${a.skill} score was ${a.last.marks} out of ${a.last.total}. A new timetable can bring the next review sooner.`];
  if (a.kind === 'test-today') return [`Test yourself today: ${a.topic}`, 'Take the test in any AI chat, then add your score.'];
  return [`No score yet: ${a.topic}`, `This test was planned for ${nice(a.date)}. Take it now, or add your score.`];
}

const STATES = { ready: 'Ready', almost: 'Almost there', 'not-ready': 'Not ready', untested: 'Not tested', 'too-few': 'Too few questions' };

export function PlanCheck({ alerts, ask, scores, noTimes, onMore, onScore, onAnswer, onClose, onSetTimes, c }) {
  const s = useMemo(() => makeStyles(c), [c]);
  const groups = useMemo(() => groupScores(scores), [scores]);
  const [all, setAll] = useState(false);
  const shown = all ? groups : groups.slice(0, 6);
  return (
    <>
      {ask.length > 0 && (
        <Glass style={s.card}>
          <Head s={s} c={c} icon="list" title="Did you do these?" />
          <Text style={[s.muted, { marginBottom: 6 }]}>They are past their date and not ticked.</Text>
          {ask.slice(0, 4).map(it => (
            <View key={itemKey(it)} style={s.askRow}>
              <View style={{ flex: 1 }}><Text style={s.text}>{topicOf(it)}</Text><Text style={s.muted}>{nice(it.date)}</Text></View>
              <Small s={s} label="Not done" onPress={() => onAnswer([it], false)} />
              <Small s={s} label="Done" primary onPress={() => onAnswer([it], true)} />
            </View>
          ))}
          {ask.length > 4 && <Text style={[s.muted, { marginTop: 8 }]}>and {ask.length - 4} more</Text>}
          {ask.length > 1 && (
            <View style={s.row}>
              <Small s={s} label="None of them" onPress={() => onAnswer(ask, false)} />
              <Small s={s} label="I did them all" onPress={() => onAnswer(ask, true)} />
            </View>
          )}
        </Glass>
      )}

      {alerts.map(a => {
        const [title, body] = alertText(a);
        const test = a.kind === 'test-today' || a.kind === 'score-missing';
        const urgent = a.level === 'critical' || a.level === 'replan';
        return (
          <Glass key={a.id} style={[s.card, urgent && { borderColor: c.bad }]}>
            <Head s={s} c={c} icon={test ? 'score' : 'warn'} tint={urgent ? c.bad : undefined} title={title} />
            <Text style={s.body}>{body}</Text>
            <View style={s.row}>
              {a.prompt && <Small s={s} label="View more" primary onPress={() => onMore(a, `${title}. ${body}`)} />}
              {test && <Small s={s} label="Add score" onPress={() => onScore({ topic: a.topic, skill: a.skill, subjectId: a.subjectId, key: a.key })} />}
              {!test && <Small s={s} label="Close" onPress={() => onClose(a.id)} />}
            </View>
          </Glass>
        );
      })}

      {noTimes && (
        <Glass style={s.card}>
          <Head s={s} c={c} icon="time" title="How long are your tasks?" />
          <Text style={s.body}>This plan gives no minutes. Set them once and the app can warn you before time runs short.</Text>
          <View style={s.row}><Small s={s} label="Set minutes" onPress={onSetTimes} /></View>
        </Glass>
      )}

      <Glass style={s.card}>
        <Head s={s} c={c} icon="score" title="Test scores" />
        {!groups.length && <Text style={s.body}>Test yourself in any AI chat, then add your score here. A topic is ready after tests on two different days, both above 80%. A test needs at least 5 questions to count.</Text>}
        {shown.map(g => (
          <Pressable key={g.id} style={s.scoreRow} onPress={() => onScore({ topic: g.topic, skill: g.skill, subjectId: g.subjectId })} accessibilityLabel={`Add a score for ${g.topic}`}>
            <View style={{ flex: 1 }}><Text style={s.text}>{g.topic}</Text><Text style={s.muted}>{[g.subjectId, g.skill, nice(g.last.date)].filter(Boolean).join(' · ')}</Text></View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={s.mark}>{g.last.marks}/{g.last.total}</Text>
              <Text style={[s.state, { color: g.state === 'ready' ? c.good : g.state === 'not-ready' ? c.bad : c.mute }]}>{STATES[g.state]}</Text>
            </View>
          </Pressable>
        ))}
        {groups.length > 6 && <View style={s.row}><Small s={s} label={all ? 'Show fewer' : `Show all ${groups.length}`} onPress={() => setAll(!all)} /></View>}
        <View style={s.row}>
          <Small s={s} label="Get a test prompt" onPress={() => onMore({ kind: 'test', prompt: 'General', pick: true, topic: '' })} />
          <Small s={s} label="Add score" onPress={() => onScore({ topic: '', skill: 'General' })} />
        </View>
      </Glass>
    </>
  );
}

function Sheet({ visible, onClose, title, icon, s, c, children, footer }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={s.sheet}>
          <Head s={s} c={c} icon={icon} title={title} />
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 2 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          <View style={[s.row, { justifyContent: 'flex-end' }]}>{footer}</View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const Pills = ({ s, value, onChange }) => (
  <View style={s.pills}>{SKILLS.map(k => (
    <Pressable key={k} onPress={() => onChange(k)} style={[s.pill, value === k && s.pillOn]} accessibilityRole="button" accessibilityState={{ selected: value === k }}>
      <Text style={[s.pillText, value === k && s.pillTextOn]}>{k}</Text>
    </Pressable>
  ))}</View>
);

const Choices = ({ s, label, names, value, onChange }) => (names.length < 2 && !value ? null : <>
  <Text style={s.label}>{label}</Text>
  <View style={s.pills}>{['', ...names].map(x => (
    <Pressable key={x || 'all'} onPress={() => onChange(x)} style={[s.pill, value === x && s.pillOn]} accessibilityRole="button" accessibilityState={{ selected: value === x }} accessibilityLabel={`${label}: ${x || 'All'}`}>
      <Text style={[s.pillText, value === x && s.pillTextOn]} numberOfLines={1}>{x || 'All'}</Text>
    </Pressable>
  ))}</View>
</>);

// Choose a topic from the timetable, or write another one. Writing also searches the list.
function TopicPicker({ s, c, topics, value, picked, onText, onPick }) {
  const [exam, setExam] = useState(''); const [subject, setSubject] = useState('');
  const names = (k, from) => [...new Set(from.map(t => t[k]).filter(Boolean))];
  const exams = names('exam', topics), subjects = names('subject', topics.filter(t => !exam || t.exam === exam));
  const [all, setAll] = useState(false);
  const q = value.trim().toLowerCase();
  const list = topics.filter(t => (!exam || t.exam === exam) && (!subject || t.subject === subject) && (!q || t.topic.toLowerCase().includes(q)));
  const shown = all ? list : list.slice(0, 5);
  if (picked) return (
    <>
      <Text style={s.label}>Topic</Text>
      <View style={[s.input, s.picked]}>
        <View style={{ flex: 1 }}><Text style={s.text}>{picked.topic}</Text><Text style={s.muted}>{[picked.subject, picked.skill, picked.exam].filter(Boolean).join(' · ')}</Text></View>
        <Small s={s} label="Change" onPress={() => onText('')} />
      </View>
    </>
  );
  return (
    <>
      <Choices s={s} label="Exam" names={exams} value={exam} onChange={x => { setExam(x); setSubject(''); setAll(false); }} />
      <Choices s={s} label="Subject" names={subjects} value={subject} onChange={x => { setSubject(x); setAll(false); }} />
      <Text style={s.label}>Topic</Text>
      <TextInput style={s.input} value={value} onChangeText={t => { setAll(false); onText(t); }} placeholder={topics.length ? 'Search, or write another topic' : 'For example, Optics'} placeholderTextColor={c.faint} accessibilityLabel="Topic" />
      {shown.length > 0 && <Text style={[s.muted, { marginTop: 10, marginBottom: 2 }]}>From your timetable</Text>}
      {shown.map(t => (
        <Pressable key={t.id} onPress={() => onPick(t)} style={({ pressed }) => [s.topicRow, pressed && { opacity: 0.6 }]} accessibilityRole="button" accessibilityLabel={`Choose ${t.topic}`}>
          <View style={{ flex: 1 }}><Text style={s.text} numberOfLines={2}>{t.topic}</Text>
            <Text style={s.muted} numberOfLines={1}>{[!subject && t.subject, t.skill, !exam && exams.length > 1 && t.exam].filter(Boolean).join(' · ')}</Text></View>
          {!!t.key && <Text style={[s.state, { color: c.good }]}>Score due</Text>}
        </Pressable>
      ))}
      {list.length > 5 && <View style={s.row}><Small s={s} label={all ? 'Show fewer' : `Show all ${list.length}`} onPress={() => setAll(!all)} /></View>}
      {!!q && !list.length && topics.length > 0 && <Text style={[s.muted, { marginTop: 8 }]}>Not in your timetable. It will be saved as a new topic.</Text>}
    </>
  );
}

// "View more": the prompt, filled in with what the phone knows. The student can edit it first.
export function PromptSheet({ open, build, onClose, topics = [], c }) {
  const s = useMemo(() => makeStyles(c), [c]);
  const [skill, setSkill] = useState('General');
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [topic, setTopic] = useState(''); const [picked, setPicked] = useState(null);
  useEffect(() => { if (open) { setSkill(open.prompt); setText(build(open.prompt)); setNote(''); setTopic(''); setPicked(null); } }, [open]);
  const use = (k, name, from) => { setSkill(k); setTopic(name); setPicked(from); setText(build(k, name, from)); setNote(''); };
  const copy = async () => { try { await Clipboard.setStringAsync(text); setNote('Copied. Paste it into your AI chat and attach your material.'); } catch { setNote('Could not copy. Try Share instead.'); } };
  const share = async () => { try { await Share.share({ message: text }); } catch (e) { setNote(e?.name === 'AbortError' ? '' : 'Could not open sharing. Try Copy instead.'); } };
  return (
    <Sheet visible={!!open} onClose={onClose} s={s} c={c} icon="copy" title={skill === 'timetable' ? 'New timetable prompt' : `${skill} test prompt`}
      footer={<><Small s={s} label="Close" onPress={onClose} /><Small s={s} label="Share" onPress={share} /><Small s={s} label="Copy" primary onPress={copy} /></>}>
      <Text style={[s.muted, { marginBottom: 10 }]}>Use this in ChatGPT, Gemini, Claude or any other AI. It leaves your phone only when you copy or share it.</Text>
      {open?.pick && <View style={{ marginBottom: 12 }}>
        <TopicPicker s={s} c={c} topics={topics} value={topic} picked={picked} onText={t => use(skill, t, null)} onPick={t => use(t.skill, t.topic, t)} />
        {!picked && <><Text style={s.label}>Type of test</Text><Pills s={s} value={skill} onChange={k => use(k, topic, null)} /></>}
      </View>}
      {!!note && <Text style={[s.text, { color: c.good, marginBottom: 8 }]}>{note}</Text>}
      <TextInput style={[s.input, s.prompt]} multiline scrollEnabled={false} value={text} onChangeText={setText} accessibilityLabel="Prompt" />
    </Sheet>
  );
}

const number = t => (/^\d+([.,]\d+)?$/.test(t.trim()) ? Number(t.trim().replace(',', '.')) : NaN);

export function ScoreSheet({ open, onClose, onSave, topics = [], c }) {
  const s = useMemo(() => makeStyles(c), [c]);
  const [f, setF] = useState({ topic: '', skill: 'General', marks: '', total: '', questions: '' });
  const [err, setErr] = useState('');
  const [picked, setPicked] = useState(null);
  useEffect(() => { if (open) { setPicked(open.topic ? topics.find(t => t.skill === open.skill && t.topic.toLowerCase() === open.topic.toLowerCase() && (!open.subjectId || t.subjectId === open.subjectId)) || null : null); setF({ topic: open.topic || '', skill: open.skill || 'General', marks: '', total: '', questions: '' }); setErr(''); } }, [open]);
  const set = k => v => setF(x => ({ ...x, [k]: v }));
  const oneTask = f.skill === 'Writing' || f.skill === 'Typing';
  const save = () => {
    const marks = number(f.marks), total = number(f.total);
    if (!f.topic.trim()) return setErr('Choose a topic, or write one.');
    if (isNaN(marks) || isNaN(total) || total <= 0) return setErr('Write both numbers, for example 7.5 and 10.');
    if (marks > total) return setErr('Your marks cannot be more than the total.');
    const questions = oneTask ? null : number(f.questions);
    if (!oneTask && !(questions >= 1 && Number.isInteger(questions))) return setErr('Write how many questions counted, for example 10.');
    onSave({ topic: f.topic.trim(), skill: f.skill, marks, total, questions, subjectId: open.subjectId || picked?.subjectId || '', examId: picked?.examId || '', key: open.key || picked?.key });
  };
  return (
    <Sheet visible={!!open} onClose={onClose} s={s} c={c} icon="score" title="Add a test score"
      footer={<><Small s={s} label="Cancel" onPress={onClose} /><Small s={s} label="Save" primary onPress={save} /></>}>
      {open?.key
        ? <Text style={s.text}>{[f.topic, open.subjectId, f.skill].filter(Boolean).join(' · ')}</Text>
        : <TopicPicker s={s} c={c} topics={topics} value={f.topic} picked={picked} onText={t => { setPicked(null); set('topic')(t); }}
            onPick={t => { setPicked(t); setErr(''); setF(x => ({ ...x, topic: t.topic, skill: t.skill })); }} />}
      {!open?.key && !picked && (!!f.topic.trim() || !topics.length) && <><Text style={s.label}>Type of test</Text><Pills s={s} value={f.skill} onChange={set('skill')} /></>}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}><Text style={s.label}>Your marks</Text><TextInput style={s.input} value={f.marks} onChangeText={set('marks')} keyboardType="decimal-pad" placeholder="7.5" placeholderTextColor={c.faint} accessibilityLabel="Your marks" /></View>
        <View style={{ flex: 1 }}><Text style={s.label}>Out of</Text><TextInput style={s.input} value={f.total} onChangeText={set('total')} keyboardType="decimal-pad" placeholder="10" placeholderTextColor={c.faint} accessibilityLabel="Total marks" /></View>
      </View>
      {!oneTask && <><Text style={s.label}>How many questions counted</Text><TextInput style={s.input} value={f.questions} onChangeText={set('questions')} keyboardType="number-pad" placeholder="10" placeholderTextColor={c.faint} accessibilityLabel="Questions counted" /></>}
      {!!err && <Text style={[s.text, { color: c.bad, marginTop: 10 }]}>{err}</Text>}
    </Sheet>
  );
}

// Shown before a new file replaces the timetable already in the app.
export function ImportSheet({ next, finished, warning, onCancel, onUse, c }) {
  const s = useMemo(() => makeStyles(c), [c]);
  const [keep, setKeep] = useState(true);
  useEffect(() => { if (next) setKeep(true); }, [next]);
  const items = next?.items || [], dates = items.map(i => i.date).sort();
  const exams = items.filter(i => i.text.startsWith('EXAM')).length;
  return (
    <Sheet visible={!!next} onClose={onCancel} s={s} c={c} icon="upload" title="Use this timetable?"
      footer={<><Small s={s} label="Cancel" onPress={onCancel} /><Small s={s} label="Use it" primary onPress={() => onUse(keep)} /></>}>
      {next && <>
        <Text style={s.body}>{items.length} tasks, {nice(dates[0])} to {nice(dates[dates.length - 1])}{exams ? `, with ${exams} exam${exams > 1 ? 's' : ''}` : ''}. It replaces your current timetable.</Text>
        {!!warning && <Text style={[s.body, { color: c.bad, marginTop: 8 }]}>{warning}</Text>}
        {items.slice(0, 5).map(it => <View key={itemKey(it)} style={s.askRow}><Text style={[s.muted, { width: 82 }]}>{nice(it.date)}</Text><Text style={[s.text, { flex: 1 }]} numberOfLines={2}>{it.text}</Text></View>)}
        {items.length > 5 && <Text style={[s.muted, { marginTop: 8 }]}>and {items.length - 5} more</Text>}
        {finished > 0 && (
          <View style={[s.askRow, { marginTop: 8 }]}>
            <Text style={[s.text, { flex: 1 }]}>Keep my {finished} finished task{finished > 1 ? 's' : ''}</Text>
            <Switch value={keep} onValueChange={setKeep} trackColor={{ false: c.track, true: c.accent }} thumbColor="#fff" activeThumbColor="#fff" />
          </View>
        )}
        <Text style={[s.muted, { marginTop: 8 }]}>Your test scores always stay.</Text>
      </>}
    </Sheet>
  );
}

const Head = ({ s, c, icon, title, tint }) => (
  <View style={s.head}><View style={s.headIcon}><Icon name={icon} size={16} color={tint || c.ink} /></View><Text style={s.h2}>{title}</Text></View>
);
const Small = ({ s, label, onPress, primary }) => (
  <Pressable onPress={onPress} accessibilityRole="button" hitSlop={4} style={({ pressed }) => [s.btn, primary && s.btnOn, pressed && { opacity: 0.6 }]}><Text style={[s.btnText, primary && s.btnTextOn]}>{label}</Text></Pressable>
);

const hair = StyleSheet.hairlineWidth * 2;
const makeStyles = c => StyleSheet.create(withFonts({
  card: { padding: 18, marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  headIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: c.chip, alignItems: 'center', justifyContent: 'center', borderWidth: hair, borderColor: c.line },
  h2: { fontSize: 16, fontWeight: '600', color: c.ink, flex: 1, letterSpacing: -0.2 },
  body: { color: c.ink, fontSize: 14, lineHeight: 20 },
  text: { color: c.ink, fontSize: 14, lineHeight: 20 },
  muted: { color: c.mute, fontSize: 13, lineHeight: 18 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  askRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9, borderTopWidth: hair, borderTopColor: c.line },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: hair, borderTopColor: c.line },
  topicRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, minHeight: 48, borderBottomWidth: hair, borderBottomColor: c.line },
  picked: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { color: c.ink, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  state: { fontSize: 12, fontWeight: '500' },
  btn: { borderWidth: hair, borderColor: c.line, backgroundColor: c.chip, borderRadius: 999, minHeight: 40, justifyContent: 'center', paddingHorizontal: 14 },
  btnOn: { backgroundColor: c.button, borderColor: c.button },
  btnText: { color: c.ink, fontWeight: '500', fontSize: 13 },
  btnTextOn: { color: c.buttonInk },
  pills: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 12 },
  pill: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999, borderWidth: hair, borderColor: c.line, backgroundColor: c.chip },
  pillOn: { backgroundColor: c.button, borderColor: c.button },
  pillText: { color: c.mute, fontSize: 12, fontWeight: '500' },
  pillTextOn: { color: c.buttonInk },
  label: { color: c.mute, fontSize: 12, fontWeight: '500', marginBottom: 6, marginTop: 10 },
  input: { color: c.ink, fontSize: 15, borderWidth: hair, borderColor: c.faint, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: c.chip },
  prompt: { fontSize: 13, lineHeight: 19, textAlignVertical: 'top', minHeight: 260 },
  backdrop: { flex: 1, backgroundColor: c.dark ? 'rgba(0,0,0,0.6)' : 'rgba(10,30,20,0.3)', justifyContent: 'center', padding: 16 },
  sheet: { padding: 18, borderRadius: 24, backgroundColor: c.dark ? '#0a160f' : '#ffffff', borderWidth: hair, borderColor: c.line, maxHeight: '88%', width: '100%', maxWidth: 520, alignSelf: 'center' },
}));
