// #9: the prompt check must pass in a Windows (CRLF) checkout, and still notice a real change.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const files = ['self-test/README.md', 'self-test/test-prompts.md', 'self-test/timetable-prompt.md', 'src/prompts.js'];
const dir = mkdtempSync(join(tmpdir(), 'prompts-'));
try {
  for (const d of ['self-test', 'src', 'scripts']) mkdirSync(join(dir, d));
  cpSync(join(root, 'scripts/build-prompts.mjs'), join(dir, 'scripts/build-prompts.mjs'));
  const check = () => spawnSync(process.execPath, [join(dir, 'scripts/build-prompts.mjs'), '--check'], { encoding: 'utf8' }).status;
  for (const eol of ['\n', '\r\n']) {
    for (const f of files) writeFileSync(join(dir, f), readFileSync(join(root, f), 'utf8').replace(/\r?\n/g, eol));
    assert.equal(check(), 0, `unchanged prompts, ${JSON.stringify(eol)}`);
    const f = join(dir, files[1]); writeFileSync(f, readFileSync(f, 'utf8').replace('Mix easy', 'Mix very easy'));
    assert.equal(check(), 1, `changed prompt, ${JSON.stringify(eol)}`);
  }
  console.log('line endings ok');
} finally { rmSync(dir, { recursive: true, force: true }); }
