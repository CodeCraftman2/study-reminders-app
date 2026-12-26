// The Android home screen widget: reads what the app saved, draws it, and saves ticks made on it.
import { Platform } from 'react-native';
import { topUp } from '../scheduler';
import { readSaved } from '../store';
import { VIEWS } from '../views';
import { KEYS, widgetState, chooseTab, chooseView, forgetWidget, tick, onWidgetTick } from './state';
import { widgetModel } from './model';
import { themed } from './layout';

export { KEYS, onWidgetTick };
export const WIDGET = 'StudyWidget';
const lib = () => (Platform.OS === 'android' ? require('react-native-android-widget') : null);

async function draw(info) {
  const { theme, ...model } = await widgetState(info.widgetId);
  return themed(theme, { model: widgetModel(model), width: info.width, height: info.height, fontScale: info.screenInfo?.fontScale || 1 });
}

async function handle({ widgetInfo, widgetAction, clickAction, clickActionData, renderWidget }) {
  if (widgetAction === 'WIDGET_DELETED') { await forgetWidget(widgetInfo.widgetId); return; }
  let done = null;
  try {
    if (widgetAction === 'WIDGET_CLICK' && clickAction === 'TICK' && clickActionData?.key) done = await tick(clickActionData.key);
    if (widgetAction === 'WIDGET_CLICK' && clickAction === 'TAB') await chooseTab(widgetInfo.widgetId, clickActionData.tab);
    if (widgetAction === 'WIDGET_CLICK' && clickAction === 'VIEW' && VIEWS.includes(clickActionData?.view)) await chooseView(widgetInfo.widgetId, clickActionData.view);
    renderWidget(await draw(widgetInfo));
  } catch (e) {
    console.warn('[Study Reminders] widget left as it was:', e?.message);
    // A new widget has no last picture to keep.
    if (widgetAction === 'WIDGET_ADDED') renderWidget(themed('system', { model: { empty: true, text: 'Tap to open the app' }, width: widgetInfo.width, height: widgetInfo.height }));
    if (!done) return;
  }
  if (!done) return;
  await refreshWidget();   // other copies of the widget
  try { await topUp(done); } catch (e) { console.warn('[Study Reminders] could not update reminders from the widget:', e?.message); }
}

export function registerWidget() {
  try { lib()?.registerWidgetTaskHandler(handle); } catch (e) { console.warn('[Study Reminders] widget is not available here:', e?.message); }
}

export async function refreshWidget() {
  // The library does not catch a failed drawing, so check that the data can be read first.
  try { if (!lib()) return; await Promise.all([KEYS.plan, KEYS.done, KEYS.check].map(k => readSaved(k))); await lib().requestWidgetUpdate({ widgetName: WIDGET, renderWidget: draw }); } catch (e) { console.warn('[Study Reminders] could not refresh the widget:', e?.message); }
}

// Asks the launcher to place the widget. False when it cannot, and the student adds it by hand.
export async function addWidget() {
  try { return !!(await lib()?.requestPinWidget({ widgetName: WIDGET })); } catch { return false; }
}
