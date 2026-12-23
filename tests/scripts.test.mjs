// Runs the two small scripts that talk to GitHub, against a pretend one.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const bot = path.resolve(import.meta.dirname, '../bot');
const temp = (name) => fs.mkdtempSync(path.join(os.tmpdir(), `${name}-`));
const git = (cwd, ...args) => {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main', ...args], { cwd, encoding: 'utf8' });
  if (r.status) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
};
const ready = spawnSync('git', ['--version']).status === 0;

/** One run of report.sh. open: the titles of issues that are open. Returns what it asked GitHub to do. */
function report(status, { open = [], unsent, problem, online = false } = {}) {
  const dir = temp('report'), asked = path.join(dir, 'asked');
  fs.mkdirSync(path.join(dir, 'work'));
  if (unsent) fs.writeFileSync(path.join(dir, 'work/unsent.txt'), unsent);
  if (problem) fs.writeFileSync(path.join(dir, 'work/problem.txt'), problem);
  fs.writeFileSync(path.join(dir, 'gh'), `#!/bin/sh
if [ "$2" = list ]; then case "$*" in ${open.map((t, i) => `*"${t}"*) echo ${i + 1} ;; `).join('')}*) ;; esac; exit 0; fi
printf '%s\\n' "$*" >> "${asked}"
`, { mode: 0o755 });
  const r = spawnSync('sh', [path.join(bot, 'report.sh'), status, String(online)], { cwd: dir, encoding: 'utf8', env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, GITHUB_SERVER_URL: 'https://github.com', GITHUB_REPOSITORY: 'a/b', GITHUB_RUN_ID: '9' } });
  assert.equal(r.status, 0, r.stderr);
  return fs.existsSync(asked) ? fs.readFileSync(asked, 'utf8') : '';
}

test('an issue opens when something breaks and closes when it works again', () => {
  const [broken, unsent] = ['Daily update failed', 'Telegram messages are not going out'];
  assert.equal(report('success'), '');
  assert.match(report('failure', { problem: 'The city sent half a file.' }), /^issue create --title Daily update failed --body The city sent half a file\.[^]*online has not changed[^]*actions\/runs\/9/);
  assert.match(report('failure', { online: true }), /The new version of the site is online\. Only a step after that failed/);
  assert.match(report('failure', { open: [broken] }), /^issue comment 1/);
  assert.match(report('success', { open: [broken] }), /^issue close 1/);
  // An update that worked, with messages Telegram didn't take. One issue, not one at every update.
  assert.match(report('success', { unsent: 'Telegram said no.' }), /^issue create --title Telegram messages are not going out --body Telegram said no\./);
  assert.equal(report('success', { unsent: 'Telegram said no.', open: [unsent] }), '');
  assert.match(report('success', { open: [broken, unsent] }), /^issue close 1[^]*issue close 2/);
  assert.equal(report('cancelled', { unsent: 'x' }), '');
});

test('the bot’s files are saved, also when somebody else changed something meanwhile', { skip: !ready }, () => {
  const hub = temp('hub'), mine = temp('mine'), bots = temp('bots');
  git(hub, 'init', '-q', '--bare');
  git(mine, 'clone', '-q', hub, '.');
  fs.writeFileSync(path.join(mine, 'settings.mjs'), 'old');
  git(mine, 'add', '-A'); git(mine, 'commit', '-q', '-m', 'start'); git(mine, 'push', '-q', 'origin', 'HEAD:main');
  git(bots, 'clone', '-q', '--branch', 'main', hub, '.');
  // The owner edits the settings while the update is running.
  fs.writeFileSync(path.join(mine, 'settings.mjs'), 'new');
  git(mine, 'commit', '-q', '-a', '-m', 'edit'); git(mine, 'push', '-q', 'origin', 'HEAD:main');
  fs.mkdirSync(path.join(bots, 'data/sent'), { recursive: true });
  fs.writeFileSync(path.join(bots, 'data/sent/telegram.json'), '{}');
  fs.mkdirSync(path.join(bots, 'work'));
  fs.writeFileSync(path.join(bots, 'work/pest-leads.csv'), 'private');
  const quick = () => { const dir = temp('quick'); fs.writeFileSync(path.join(dir, 'sleep'), '#!/bin/sh\n', { mode: 0o755 }); return dir; }; // no real waiting between tries
  const save = (env = {}) => spawnSync('sh', [path.join(bot, 'save.sh'), 'Remember what was sent on Telegram'], { cwd: bots, encoding: 'utf8', env: { ...process.env, GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'commit.gpgsign', GIT_CONFIG_VALUE_0: 'false', ...env } });
  assert.equal(save().status, 0);
  assert.deepEqual(git(hub, 'ls-tree', '-r', '--name-only', 'main').split('\n'), ['.gitignore', 'data/sent/telegram.json', 'settings.mjs'], 'the leads themselves are never saved');
  assert.equal(git(hub, 'show', 'main:settings.mjs'), 'new');
  assert.equal(git(hub, 'log', '-1', '--format=%s', 'main'), 'Remember what was sent on Telegram');
  const before = git(hub, 'rev-parse', 'main');
  assert.equal(save().status, 0);
  assert.equal(git(hub, 'rev-parse', 'main'), before, 'nothing new, nothing saved');

  // A rule on the branch that keeps the bot out: it says so, in words an owner can use.
  fs.writeFileSync(path.join(hub, 'hooks/pre-receive'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  fs.writeFileSync(path.join(bots, 'data/sent/telegram.json'), '{"week":"2026-12-20"}');
  assert.equal(save({ PATH: `${quick()}:${process.env.PATH}` }).status, 1);
  assert.match(fs.readFileSync(path.join(bots, 'work/problem.txt'), 'utf8'), /could not save its files[^]*same Telegram messages may go out again/);
});
