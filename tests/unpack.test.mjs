// Uploads made-up zips to a copy of the main folder and checks what the installer does with them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';

const script = path.resolve(import.meta.dirname, '../bot/unpack.sh');
const ready = spawnSync('sh', ['-c', 'command -v unzip']).status === 0;

/** A small zip writer, so the test needs no other program. files: { 'path/in/zip': 'text' } */
function zip(files) {
  const parts = [], list = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = Buffer.from(name), d = Buffer.from(text), head = Buffer.alloc(30), entry = Buffer.alloc(46);
    head.writeUInt32LE(0x04034b50); head.writeUInt16LE(20, 4);
    head.writeUInt32LE(zlib.crc32(d), 14); head.writeUInt32LE(d.length, 18); head.writeUInt32LE(d.length, 22); head.writeUInt16LE(n.length, 26);
    entry.writeUInt32LE(0x02014b50); entry.writeUInt16LE(20, 4); head.copy(entry, 6, 4, 30); entry.writeUInt32LE(at, 42);
    parts.push(head, n, d); list.push(entry, n);
    at += 30 + n.length + d.length;
  }
  const end = Buffer.alloc(22), size = list.reduce((s, b) => s + b.length, 0), count = Object.keys(files).length;
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(count, 8); end.writeUInt16LE(count, 10); end.writeUInt32LE(size, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, ...list, end]);
}

const NEW = {
  'package.json': '{"version":"new"}', 'README.md': 'new', 'settings.mjs': 'blank settings', '.gitignore': 'dist/\n',
  'bot/run.mjs': 'new', 'site/build.mjs': 'new', 'site/new.css': 'new', 'tests/a.test.mjs': 'new',
  'data/zip-names.json': 'new', 'data/weekly/2026-12-13.json': 'from the zip', 'data/sent/telegram.json': 'an old record', '.github/workflows/daily.yml': 'new job',
};
const within = (folder, files) => Object.fromEntries(Object.entries(files).map(([k, v]) => [`${folder}/${k}`, v]));

function install(...zips) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'main-'));
  const put = (f, text) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); };
  for (const [f, text] of Object.entries({
    'package.json': '{"version":"old"}', 'settings.mjs': 'my email and prices', 'bot/run.mjs': 'old', 'bot/dropped.mjs': 'old', 'site/build.mjs': 'old',
    'data/zip-names.json': 'old', 'data/weekly/2026-12-13.json': 'my report', 'data/sent/telegram.json': 'what was sent', '.github/workflows/daily.yml': 'my job',
  })) put(f, text);
  zips.forEach((z, i) => put(`upload ${i + 1}.zip`, z));
  const run = spawnSync('sh', [script], { cwd: dir, encoding: 'utf8' });
  const read = (f) => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), 'utf8') : null);
  return { ...run, read, zipsLeft: fs.readdirSync(dir).filter((f) => f.endsWith('.zip')).length };
}

for (const [kind, files] of [['at the top', NEW], ['inside one folder', { ...within('inspectedeats-main', NEW), '__MACOSX/._x': '' }]]) {
  test(`a new version is installed from a zip with the files ${kind}`, { skip: !ready }, () => {
    const r = install(zip(files));
    assert.equal(r.status, 0, r.stderr);
    for (const f of ['bot/run.mjs', 'site/build.mjs', 'site/new.css', 'data/zip-names.json', 'README.md']) assert.equal(r.read(f), 'new', f);
    assert.equal(r.read('bot/dropped.mjs'), null, 'files the new version dropped are gone');
    // What belongs to the owner stays.
    assert.equal(r.read('settings.mjs'), 'my email and prices');
    assert.equal(r.read('data/weekly/2026-12-13.json'), 'my report');
    assert.equal(r.read('data/sent/telegram.json'), 'what was sent');
    assert.equal(r.read('.github/workflows/daily.yml'), 'my job');
    assert.match(r.stdout, /::warning::This version also changes the daily job/);
    assert.equal(r.zipsLeft, 0);
    assert.equal(r.read('__MACOSX/._x'), null);
  });
}

test('a zip that is not this site changes nothing and says why', { skip: !ready }, () => {
  for (const bad of [zip({ 'photo.txt': 'x' }), Buffer.from('not a zip'), zip({ 'site/build.mjs': 'only half of it', 'package.json': '{}' })]) {
    const r = install(bad);
    assert.equal(r.status, 1);
    assert.match(r.read('work/problem.txt'), /upload 1\.zip/);
    assert.equal(r.read('bot/run.mjs'), 'old');
    assert.equal(r.read('settings.mjs'), 'my email and prices');
  }
  const two = install(zip(NEW), zip(NEW));
  assert.equal(two.status, 1);
  assert.match(two.read('work/problem.txt'), /2 zip files/);
  assert.equal(two.read('bot/run.mjs'), 'old');
});

test('on an ordinary day the installer does nothing', () => {
  const r = install();
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
  assert.equal(r.read('bot/run.mjs'), 'old');
});
