// Schedules the plan as local phone notifications. The phone's OS fires them even when the app is closed.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { readSaved } from './store';

const KEY = 'study-reminders/schedule';
const CHANNEL = 'study-reminders';
// iOS keeps at most 64 pending notifications per app; Android allows ~500 alarms.
// We schedule the next batch and top it up every time the app is opened.
const LIMIT = Platform.OS === 'ios' ? 60 : 400;

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

// Android needs a notification "channel". Never let a channel problem stop reminders:
// try the full setup, then a minimal one; if both fail, Android's default channel is used.
/** @type {boolean | 'default'} */
let channelReady = Platform.OS !== 'android';
async function ensureChannel() {
  if (channelReady) return;
  const attempts = [
    {
      name: 'Study reminders',
      importance: Notifications.AndroidImportance.MAX,
      // No `sound` key on purpose: leaving it out = the phone's default sound.
      // (A string is treated as a custom sound *file* name, and a missing file crashes on Android.)
      vibrationPattern: [0, 400, 250, 400],
      enableVibrate: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    },
    { name: 'Study reminders', importance: Notifications.AndroidImportance.HIGH },
  ];
  for (const opts of attempts) {
    try { await Notifications.setNotificationChannelAsync(CHANNEL, opts); channelReady = true; return; }
    catch (e) { console.warn('[Study Reminders] notification channel setup failed, trying a simpler one:', e?.message); }
  }
  channelReady = 'default';   // fall back to Android's default channel
}
const triggerChannel = () => (channelReady === 'default' || Platform.OS !== 'android' ? {} : { channelId: CHANNEL });

export async function ensurePermission() {
  if (Platform.OS === 'web') return false;
  await ensureChannel();
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
  return status === 'granted';
}

const toDate = when => { const [d, t] = when.split('T'); const [y, mo, da] = d.split('-').map(Number); const [h, mi] = t.split(':').map(Number); return new Date(y, mo - 1, da, h, mi); };

const refOf = ev => ev.ref || ev.id;
const signature = (ev, date) => `${date.getTime()}|${ev.title}|${ev.body}`;
async function scheduleOne(ev, date) {
  await Notifications.scheduleNotificationAsync({
    identifier: ev.id,
    content: { title: ev.title, body: ev.body, sound: 'default', priority: Notifications.AndroidNotificationPriority.MAX, data: { id: ev.id, ref: refOf(ev), sig: signature(ev, date) } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, ...triggerChannel() },
  });
}

// Replace everything scheduled with the next batch of `events`. Returns { scheduled, total, lastAt }.
export async function applySchedule(events, source, done = {}) {
  await AsyncStorage.setItem(KEY, JSON.stringify({ events, source, savedAt: Date.now() }));
  return topUp(done);
}

// `done` = { [taskKey]: date or true }. Finished tasks don't get reminders.
// Runs one at a time, so two quick ticks cannot mix up each other's reminders.
/** @type {Promise<any>} */
let queue = Promise.resolve();
export function topUp(done = {}) {
  const run = queue.then(() => sync(done));
  queue = run.catch(() => {});
  return run;
}

// Changes only what differs from the reminders already on the phone. New ones are added before old ones
// are removed, so one failure cannot wipe the rest.
async function sync(done) {
  // Throws when the saved schedule cannot be read. Then nothing on the phone is touched.
  const saved = await loadSaved();
  if (Platform.OS === 'web') return { scheduled: 0, total: saved.events.filter(e => !(e.key && done[e.key])).length, web: true };
  await ensureChannel();
  const now = Date.now() + 30 * 1000;
  const future = saved.events.filter(e => !(e.key && done[e.key])).map(e => ({ e, d: toDate(e.when) })).filter(x => x.d.getTime() > now);
  const batch = future.slice(0, LIMIT);
  const want = batch.map(({ e, d }) => [e, d]);
  // If the batch ends before the plan does, remind the user to open the app so it can schedule the rest.
  if (future.length > batch.length && batch.length) {
    const last = batch[batch.length - 1].d;
    want.push([{ id: 'open-app', title: 'Open Study Reminders', body: 'Tap to load your next study reminders.' }, new Date(last.getTime() - 60 * 60 * 1000)]);
  }
  // The app cannot check the plan while it is closed, so ask the student back after two quiet days.
  const quiet = new Date(); quiet.setDate(quiet.getDate() + 2); quiet.setHours(19, 0, 0, 0);
  if (future.some(x => x.d > quiet)) want.push([{ id: 'check-in', title: 'Still on track?', body: 'Two days without opening your plan. Tick what you finished.' }, quiet]);

  // `ref` names what a reminder is for (one task's main, early or score reminder), whatever its time.
  // An old reminder goes only after its own replacement is on the phone.
  const have = new Map((await Notifications.getAllScheduledNotificationsAsync()).map(n => [n.identifier, n.content?.data || {}]));
  const ids = new Set(want.map(([e]) => e.id)), refs = new Set(want.map(([e]) => refOf(e)));
  const add = want.filter(([e, d]) => have.get(e.id)?.sig !== signature(e, d));
  const old = [...have.keys()].filter(id => !ids.has(id) && !id.startsWith('test-'));
  const replaced = new Map(); const gone = [];
  for (const id of old) { const ref = have.get(id).ref; if (ref && refs.has(ref)) replaced.set(ref, [...(replaced.get(ref) || []), id]); else gone.push(id); }
  const cancel = async list => { for (const id of list) await Notifications.cancelScheduledNotificationAsync(id); };
  const roomForBoth = have.size + add.length <= (Platform.OS === 'ios' ? 64 : 450);
  if (!roomForBoth) await cancel(gone);
  let failed = 0, reason = '';
  for (const [e, d] of add) {
    try { await scheduleOne(e, d); } catch (err) { failed++; reason = err?.message || String(err); continue; }
    await cancel(replaced.get(refOf(e)) || []);
    replaced.delete(refOf(e));
  }
  if (add.length && failed === add.length) throw new Error(`Could not set the new reminders. ${roomForBoth ? 'Your earlier ones are still on.' : 'Please try again.'} ${reason}`);
  // Leftovers of finished or removed tasks. Reminders from before version 1.1 have no ref: keep them until all is well.
  if (roomForBoth) await cancel(gone.filter(id => !failed || have.get(id).ref));
  // A replacement that was already on the phone (after an interrupted run) still has to clear its old copy.
  const adding = new Set(add.map(([e]) => refOf(e)));
  for (const [ref, list] of replaced) if (!adding.has(ref)) await cancel(list);
  return { scheduled: batch.length - failed, failed, total: future.length, lastAt: batch.length ? batch[batch.length - 1].e.when : null };
}

export async function loadSaved() {
  return (await readSaved(KEY, v => Array.isArray(v?.events))) || { events: [] };
}
export async function clearAll() {
  await AsyncStorage.removeItem(KEY);
  if (Platform.OS !== 'web') await Notifications.cancelAllScheduledNotificationsAsync();
}
export async function sendTest() {
  if (!(await ensurePermission())) return false;
  await scheduleOne({ id: 'test-' + Date.now(), title: 'Study Reminders is working', body: 'Your study reminders will look like this.' }, new Date(Date.now() + 5000));
  return true;
}
