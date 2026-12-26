// Schedules the plan as local phone notifications. The phone's OS fires them even when the app is closed.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';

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

async function scheduleOne(ev, date) {
  await Notifications.scheduleNotificationAsync({
    identifier: ev.id,
    content: { title: ev.title, body: ev.body, sound: 'default', priority: Notifications.AndroidNotificationPriority.MAX, data: { id: ev.id } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, ...triggerChannel() },
  });
}

// Replace everything scheduled with the next batch of `events`. Returns { scheduled, total, lastAt }.
export async function applySchedule(events, source, done = {}) {
  await AsyncStorage.setItem(KEY, JSON.stringify({ events, source, savedAt: Date.now() }));
  return topUp(done);
}

// `done` = { [taskKey]: true }. Finished tasks don't get reminders.
export async function topUp(done = {}) {
  const saved = await loadSaved();
  if (Platform.OS === 'web') return { scheduled: 0, total: saved.events.filter(e => !(e.key && done[e.key])).length, web: true };
  await ensureChannel();
  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = Date.now() + 30 * 1000;
  const future = saved.events.filter(e => !(e.key && done[e.key])).map(e => ({ e, d: toDate(e.when) })).filter(x => x.d.getTime() > now);
  const batch = future.slice(0, LIMIT);
  for (const { e, d } of batch) await scheduleOne(e, d);
  // If the batch ends before the plan does, remind the user to open the app so it can schedule the rest.
  if (future.length > batch.length && batch.length) {
    const last = batch[batch.length - 1].d;
    await scheduleOne({ id: 'open-app', title: 'Open Study Reminders', body: 'Tap to load your next study reminders.' }, new Date(last.getTime() - 60 * 60 * 1000));
  }
  return { scheduled: batch.length, total: future.length, lastAt: batch.length ? batch[batch.length - 1].e.when : null };
}

export async function loadSaved() {
  try { return JSON.parse(await AsyncStorage.getItem(KEY)) || { events: [] }; } catch { return { events: [] }; }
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
