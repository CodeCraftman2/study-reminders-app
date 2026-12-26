// The Android home screen widget: reads what the app saved, draws it, and saves ticks made on it.
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { iso, pad, withKeys } from '../parse';
import { topUp } from '../scheduler';
import { widgetModel } from './model';
import { themed } from './layout';

export const WIDGET = 'StudyWidget';
export const KEYS = { plan: 'study-reminders/plan', done: 'study-reminders/done', check: 'study-reminders/check', theme: 'study-reminders/theme' };
const tabKey = id => `study-reminders/widget-tab/${id}`;
const lib = () => (Platform.OS === 'android' ? require('react-native-android-widget') : null);
const read = async key => { try { return JSON.parse(await AsyncStorage.getItem(key)); } catch { return null; } };

const listeners = new Set();
export const onWidgetTick = fn => { listeners.add(fn); return () => listeners.delete(fn); };

async function draw(info) {
  const [saved, done, check, theme, tab] = await Promise.all([read(KEYS.plan), read(KEYS.done), read(KEYS.check),
    AsyncStorage.getItem(KEYS.theme).catch(() => null), AsyncStorage.getItem(tabKey(info.widgetId)).catch(() => null)]);
  const now = new Date();
  const model = widgetModel({ plan: saved?.plan && withKeys(saved.plan), opts: saved?.opts || {}, done: done || {}, check: check || {}, today: iso(now), now: `${pad(now.getHours())}:${pad(now.getMinutes())}`, tab: tab || 'today' });
  return themed(theme || 'system', { model, width: info.width, height: info.height, fontScale: info.screenInfo?.fontScale || 1 });
}

// Quick taps wait for each other, so none is lost.
let queue = Promise.resolve();
const inTurn = fn => { const run = queue.then(fn); queue = run.catch(() => {}); return run; };

async function tick(key) {
  const done = { ...(await read(KEYS.done) || {}) };
  if (done[key]) delete done[key]; else done[key] = iso(new Date());
  await AsyncStorage.setItem(KEYS.done, JSON.stringify(done));
  listeners.forEach(fn => fn(done));
  return done;
}

async function handle({ widgetInfo, widgetAction, clickAction, clickActionData, renderWidget }) {
  if (widgetAction === 'WIDGET_DELETED') return AsyncStorage.removeItem(tabKey(widgetInfo.widgetId));
  let done = null;
  if (widgetAction === 'WIDGET_CLICK' && clickAction === 'TICK' && clickActionData?.key) done = await inTurn(() => tick(clickActionData.key));
  if (widgetAction === 'WIDGET_CLICK' && clickAction === 'TAB') await AsyncStorage.setItem(tabKey(widgetInfo.widgetId), clickActionData.tab);
  renderWidget(await draw(widgetInfo));
  if (!done) return;
  await refreshWidget();   // other copies of the widget
  try { await topUp(done); } catch (e) { console.warn('[Study Reminders] could not update reminders from the widget:', e?.message); }
}

export function registerWidget() {
  try { lib()?.registerWidgetTaskHandler(handle); } catch (e) { console.warn('[Study Reminders] widget is not available here:', e?.message); }
}

export async function refreshWidget() {
  try { await lib()?.requestWidgetUpdate({ widgetName: WIDGET, renderWidget: draw }); } catch (e) { console.warn('[Study Reminders] could not refresh the widget:', e?.message); }
}

// Asks the launcher to place the widget. False when it cannot, and the student adds it by hand.
export async function addWidget() {
  try { return !!(await lib()?.requestPinWidget({ widgetName: WIDGET })); } catch { return false; }
}
