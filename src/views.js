// The three views of the dashboard, in swipe order. The app and the widget share this, so they always match.
export const VIEWS = ['progress', 'countdown', 'adaptive'];
export const VIEW_NAMES = { progress: 'Progress', countdown: 'Countdown', adaptive: 'Adaptive' };

// One step forward (1) or back (-1). After the last view comes the first.
export const stepView = (view, by) => VIEWS[(Math.max(0, VIEWS.indexOf(view)) + by + VIEWS.length) % VIEWS.length];

// Tapping the widget opens the app with one of these links. Anything else is ignored.
export const viewLink = view => `studyreminders://${view}`;
export const viewFromLink = url => VIEWS.find(v => new RegExp(`^studyreminders://${v}/?$`, 'i').test(url || '')) || null;

// A finished swipe moves one view. A short, slow or mostly vertical one moves nothing.
export const isSwipe = g => Math.abs(g.dx) > 16 && Math.abs(g.dx) > 2 * Math.abs(g.dy);
export const swipeStep = g => (Math.abs(g.dx) < 42 || !isSwipe(g) ? 0 : g.dx < 0 ? 1 : -1);
