// The three views of the dashboard, in swipe order. The app and the widget share this, so they always match.
export const VIEWS = ['progress', 'countdown', 'adaptive'];
export const VIEW_NAMES = { progress: 'Progress', countdown: 'Countdown', adaptive: 'Adaptive' };

// One step forward (1) or back (-1). After the last view comes the first.
export const stepView = (view, by) => VIEWS[(Math.max(0, VIEWS.indexOf(view)) + by + VIEWS.length) % VIEWS.length];

// Tapping the widget opens the app with one of these links. Anything else is ignored.
export const viewLink = (view, scope = '') => 'studyreminders://' + view +
  (view === 'progress' && ['past', 'today', 'overall'].includes(scope) ? '/' + scope : '');
const route = url => /^studyreminders:\/\/(progress|countdown|adaptive)(?:\/(past|today|overall))?\/?$/i.exec(url || '');
export const viewFromLink = url => {
  const match = route(url);
  return match && (!match[2] || match[1].toLowerCase() === 'progress') ? match[1].toLowerCase() : null;
};
export const scopeFromLink = url => viewFromLink(url) === 'progress' ? route(url)[2]?.toLowerCase() || 'today' : null;

// A finished swipe moves one view. A short, slow or mostly vertical one moves nothing.
export const isSwipe = g => Math.abs(g.dx) > 16 && Math.abs(g.dx) > 2 * Math.abs(g.dy);
export const swipeStep = g => (Math.abs(g.dx) < 42 || !isSwipe(g) ? 0 : g.dx < 0 ? 1 : -1);
