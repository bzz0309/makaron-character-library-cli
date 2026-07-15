import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'bin', 'charlib.mjs');
const fake = path.join(root, 'test', 'fake-makaron.mjs');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'charlib-node-smoke-'));
const library = path.join(temp, 'library');
const fakeLog = path.join(temp, 'fake-makaron.jsonl');
const env = { ...process.env, MAKARON_CLI_COMMAND: `${process.execPath} ${fake}`, MAKARON_FAKE_LOG: fakeLog };

function call(args, expectedStatus = 0) {
  const result = spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', env });
  assert.equal(result.status, expectedStatus, `${args.join(' ')}\nstdout: ${result.stdout}\nstderr: ${result.stderr}`);
  return result.stdout.trim() ? JSON.parse(result.stdout) : null;
}

try {
  const setup = call(['setup', '--dry-run']);
  assert.equal(setup.ok, true);
  assert.equal(setup.global_install[0], 'npm');
  assert.match(setup.skill_install.skill_file, /skills\/makaron-character-library\/SKILL\.md$/);

  assert.equal(call(['init', '--library', library, '--name', 'Smoke', '--json']).ok, true);
  const first = call(['create', '--library', library, '--name', 'Lin Xia', '--seed', '1042', '--gender', 'woman', '--culture-region', 'east-asia', '--json']);
  const second = call(['create', '--library', library, '--name', 'Noah Reed', '--seed', '1042', '--gender', 'man', '--json']);
  assert.notEqual(first.character.seed, second.character.seed);
  assert.ok(second.character.novelty.distance >= 0.42);

  const dry = call(['render', '--library', library, '--character', 'lin-xia', '--view', 'face-closeup', '--dry-run', '--json']);
  assert.equal(dry.bundle.media_type, 'image');
  assert.equal(dry.plan.makaron_skill, 'makaron-character-library');

  const overridden = call(['render', '--library', library, '--character', 'lin-xia', '--view', 'face-closeup', '--makaron-skill', 'marketplace-skill-id', '--dry-run', '--json']);
  assert.equal(overridden.plan.makaron_skill, 'marketplace-skill-id');

  const rendered = call(['render', '--library', library, '--character', 'lin-xia', '--view', 'face-closeup', '--output-dir', path.join(temp, 'runs'), '--json']);
  assert.equal(rendered.run_id, 'run_offline_1');
  assert.equal(rendered.makaron_skill, 'makaron-character-library');
  assert.equal(rendered.outputs[0].type, 'image');
  assert.ok(fs.existsSync(path.join(rendered.run_dir, 'plan.json')));
  assert.ok(fs.existsSync(path.join(rendered.run_dir, 'prompt_used.md')));
  assert.ok(fs.existsSync(path.join(rendered.run_dir, 'qc_report.md')));
  const calls = fs.readFileSync(fakeLog, 'utf8').trim().split(/\r?\n/).map(JSON.parse);
  const chat = calls.find((args) => args[0] === 'chat');
  assert.ok(chat, 'expected a Makaron chat call');
  assert.equal(chat[chat.indexOf('--skill') + 1], 'makaron-character-library');

  const shown = call(['show', '--library', library, '--character', 'lin-xia', '--json']);
  assert.equal(shown.character.assets['face-closeup'][0].run_id, 'run_offline_1');
  assert.equal(call(['validate', '--library', library, '--json']).ok, true);

  console.log('Node CLI smoke test passed');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
