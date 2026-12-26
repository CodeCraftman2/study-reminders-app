// Copies the prompts from self-test/*.md into src/prompts.js, so the app shows exactly what the docs say.
// Run after editing a prompt: node scripts/build-prompts.mjs   (--check only compares)
import { readFileSync, writeFileSync } from 'node:fs';
// A Windows checkout may have CRLF line endings. They are not a change to a prompt.
const lf = text => text.replace(/\r\n/g, '\n');
const read = f => lf(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const block = (text, after = '') => {
  const from = after ? text.indexOf(after) : 0;
  const m = from < 0 ? null : text.slice(from).match(/```text\n([\s\S]*?)\n```/);
  if (!m) throw new Error(`No prompt found for "${after}"`);
  return m[1];
};
const tests = read('self-test/test-prompts.md');
const prompts = { timetable: block(read('self-test/timetable-prompt.md')), General: block(read('self-test/README.md')) };
for (const [skill, head] of [['Objective', 'Objective'], ['Grammar', 'Grammar and Vocabulary'], ['Vocabulary', 'Grammar and Vocabulary'],
  ['Comprehension', 'Comprehension'], ['Reading', 'Reading'], ['Writing', 'Writing'], ['Typing', 'Typing']]) prompts[skill] = block(tests, `\n## ${head}\n`);
const out = `// Generated from self-test/*.md by scripts/build-prompts.mjs. Edit the .md files, not this one.\nexport const PROMPTS = ${JSON.stringify(prompts, null, 2)};\n`;
const file = new URL('../src/prompts.js', import.meta.url);
if (process.argv.includes('--check')) {
  if (lf(readFileSync(file, 'utf8')) !== out) { console.error('src/prompts.js is out of date: run node scripts/build-prompts.mjs'); process.exit(1); }
  console.log('prompts match');
} else writeFileSync(file, out);
