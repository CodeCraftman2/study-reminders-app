// Checks the widget as Android gets it. Android does not lay out like a browser: only a box can stretch
// to the remaining space, so a text given `flex` and no width is drawn 0 wide and cannot be seen.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const lib = new URL('../node_modules/react-native-android-widget/src/', import.meta.url).href;
const js = code => 'data:text/javascript,' + encodeURIComponent(code);
const NAMES = ['FlexWidget', 'ListWidget', 'OverlapWidget', 'SvgWidget', 'TextWidget'];
const STUBS = {
  'react-native': js('export const Platform = { OS: "android" }, Image = {};'),
  'react-native-android-widget': js(NAMES.map(n => `export { ${n} } from '${lib}widgets/${n}.tsx';`).join('')),
};
registerHooks({
  resolve(spec, ctx, next) {
    if (STUBS[spec]) return { url: STUBS[spec], shortCircuit: true };
    if (spec.startsWith('.') && ctx.parentURL?.startsWith('file:')) {
      const found = ['', '.js', '.ts', '.tsx'].map(x => new URL(spec + x, ctx.parentURL)).find(u => /\.\w+$/.test(u.pathname) && existsSync(fileURLToPath(u)));
      if (found) return { url: found.href, shortCircuit: true };
    }
    return next(spec, ctx);
  },
  load(url, ctx, next) {
    if (!/^file:.*(\.tsx?|\/src\/widget\/layout\.js)$/.test(url)) return next(url, ctx);
    const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), 'utf8'), { fileName: 'x.tsx', compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext, jsx: ts.JsxEmit.ReactJSX } });
    return { format: 'module', source: outputText, shortCircuit: true };
  },
});
const { buildWidgetTree } = await import(lib + 'api/build-widget-tree.ts');
const { themed } = await import('../src/widget/layout.js');
const { widgetModel } = await import('../src/widget/model.js');
const { parseCSV, buildFromTable } = await import('../src/parse.js');

// Android's width rules: a number, all of the parent, a share of what is left (boxes only), or as wide as the text.
const side = (p, k) => (p[k]?.left || 0) + (p[k]?.right || 0);
const natural = n => (n.type === 'TextWidget' ? n.props.text.length * n.props.fontSize * 0.55 : typeof n.props.width === 'number' ? n.props.width
  : (n.children || []).map(natural).reduce((a, b) => (n.props.orientation === 'HORIZONTAL' ? a + b : Math.max(a, b)), 0) + side(n.props, 'padding'));
function check(n, room, across, where, seen) {
  const p = n.props;
  for (const d of ['width', 'height']) assert.ok(p[d] !== 0 || p.weight > 0, `${where}: ${n.type} "${p.text || ''}" has ${d} 0 and cannot be seen`);
  if (n.type === 'TextWidget') { seen.push(p.text); assert.ok(room >= Math.min(20, natural(n)), `${where}: "${p.text}" has only ${Math.round(room)} to be drawn in`); return; }
  const inner = room - side(p, 'padding') - side(p, 'borderWidth'), kids = n.children || [], flat = p.orientation === 'HORIZONTAL';
  const fixed = k => (typeof k.props.width === 'number' ? k.props.width : k.props.width === 'match_parent' ? inner : natural(k));
  const left = flat ? inner - kids.reduce((a, k) => a + side(k.props, 'margin') + (k.props.weight ? 0 : fixed(k)), 0) : inner;
  const shares = kids.reduce((a, k) => a + (k.props.weight || 0), 0);
  for (const k of kids) check(k, flat && k.props.weight ? left * k.props.weight / shares : Math.min(inner, fixed(k)), flat, where, seen);
}

const day = n => new Date(Date.UTC(2027, 0, 12 + n)).toISOString().slice(0, 10), rows = ['task_id,exam_id,date,start_local,minutes,topic,skill,activity,phase'], done = {};
for (let i = -11; i <= 18; i++) for (const n of [1, 2]) { rows.push(`t${i}_${n},JEE,${day(i)},0${n + 7}:00,55,Topic ${i + 12}.${n},General,study,${n === 1 ? 'Concept' : ''}`); if (i < 0 && !(i === -5 && n === 2)) done[`id:t${i}_${n}`] = day(i); }
rows.push(`x1,JEE,${day(24)},09:00,180,JEE Main,Objective,exam,`, `x2,NEET,${day(40)},09:00,180,NEET,Objective,exam,`);
const plan = buildFromTable(parseCSV(rows.join('\n')), 't');
let count = 0;
const draw = (width, height, view, tab, hours) => {
  const model = widgetModel({ plan, done, check: { scores: [] }, opts: { hoursPerDay: hours, hoursConfirmed: true }, today: day(0), now: '07:00', view, tab });
  const all = themed('system', { model, width, height, fontScale: 1 }), seen = [];
  for (const look of ['light', 'dark']) { seen.length = 0; check(buildWidgetTree(all[look]), width, false, `${width}x${height} ${view} ${tab} ${look}`, seen); count++; }
  return seen;
};
for (const width of [64, 78, 110, 165, 220, 240, 300, 345, 411, 464, 600]) for (const height of [48, 86, 116, 150, 190, 240, 294, 352, 400, 600])
  for (const view of ['progress', 'countdown', 'adaptive']) for (const tab of ['past', 'today', 'overall']) draw(width, height, view, tab, 2);

// The details of the design, at the medium size, at 4x4, and at a wide phone's 4x3.
for (const [w, h] of [[345, 190], [345, 400], [464, 352], [345, 600]]) {
  const seen = draw(w, h, 'progress', 'today', 0.5), need = ['Progress', 'JEE Main', 'Topic 12.1', ...(h > 300 ? ['Past', 'Today', 'Overall', 'Day 12 / 30', '0 / 2 tasks complete', 'Streak', 'Full days', '10/12', 'Behind', 'Ready', 'The work no longer fits'] : ['24', 'days left', 'streak', '0/2'])];
  for (const t of need) assert.ok(seen.includes(t), `${w}x${h}: "${t}" is missing. Shown: ${seen.join(' | ')}`);
}
console.log(`widget ok on Android's rules (${count} pictures)`);
