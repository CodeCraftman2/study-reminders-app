// What the widget reads and writes. Kept apart from the drawing, so it can be tested with plain Node.
// Every read throws when saved data cannot be read: the widget then keeps its last picture and saves nothing.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { iso, pad, withKeys } from '../parse';
import { readSaved } from '../store';

export const KEYS = { plan: 'study-reminders/plan', done: 'study-reminders/done', check: 'study-reminders/check', theme: 'study-reminders/theme' };
const tabKey = id => `study-reminders/widget-tab/${id}`;   // each copy of the widget keeps its own tab
const viewKey = id => `study-reminders/widget-view/${id}`; // and its own view
const text = key => AsyncStorage.getItem(key).catch(() => null);

export const chooseTab = (id, tab) => AsyncStorage.setItem(tabKey(id), tab);
export const chooseView = (id, view) => AsyncStorage.setItem(viewKey(id), view);
export const forgetWidget = id => Promise.all([tabKey(id), viewKey(id)].map(k => AsyncStorage.removeItem(k)));

export async function widgetState(id, now = new Date()) {
  const [saved, done, check] = await Promise.all([readSaved(KEYS.plan), readSaved(KEYS.done), readSaved(KEYS.check)]);
  return {
    theme: await text(KEYS.theme) || 'system', tab: await text(tabKey(id)) || 'today', view: await text(viewKey(id)) || 'progress',
    plan: saved?.plan && withKeys(saved.plan), opts: saved?.opts || {}, done: done || {}, check: check || {},
    today: iso(now), now: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
  };
}

const listeners = new Set();
export const onWidgetTick = fn => { listeners.add(fn); return () => { listeners.delete(fn); }; };

// Quick taps wait for each other, so none is lost.
/** @type {Promise<any>} */
let queue = Promise.resolve();
export function tick(key) {
  const run = queue.then(async () => {
    const done = { ...(await readSaved(KEYS.done) || {}) };
    if (done[key]) delete done[key]; else done[key] = iso(new Date());
    await AsyncStorage.setItem(KEYS.done, JSON.stringify(done));
    listeners.forEach(fn => fn(done));
    return done;
  });
  queue = run.catch(() => {});
  return run;
}
