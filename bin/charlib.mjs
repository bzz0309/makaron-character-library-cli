#!/usr/bin/env node

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const VERSION = '0.1.1';
const PACKAGE = 'makaron-character-library-cli';
const MAKARON_VERSION = '0.13.0';
const VIEWS = ['face-closeup', 'full-body', 'turnaround', 'expression-grid', 'presentation-board', 'video-anchor'];
const IMAGE_MODELS = ['gemini', 'gemini-lite', 'qwen', 'openai', 'pony', 'wai'];
const VIDEO_MODELS = ['seedance-fast', 'seedance-mini', 'seedance', 'kling', 'grok', 'google-omni'];
const AGENT_MODELS = ['auto', 'sonnet-4.6', 'sonnet-5', 'opus-4.8', 'grok-4.5', 'deepseek-v4-pro'];
const CONTROLLED = {
  gender: ['man', 'woman', 'nonbinary', 'unspecified'],
  age_band: ['child', 'teen', 'young-adult', 'middle-aged', 'older-adult'],
  species: ['human', 'elf', 'beastfolk', 'robot', 'other'],
  era: ['prehistoric', 'ancient', 'medieval', 'modern', 'future', 'fantasy'],
  culture_region: ['east-asia', 'europe-north-america', 'middle-east', 'africa', 'south-asia', 'latin-america', 'oceania', 'fantasy', 'unspecified'],
  body_type: ['slender', 'balanced', 'athletic', 'full', 'custom'],
  hair_color: ['black', 'brown', 'blonde', 'white', 'red', 'gray', 'colorful', 'none', 'custom'],
};
const AXES = {
  face_shape: ['long oval face with a narrow chin', 'soft diamond face with pronounced cheek planes', 'compact round face with a short chin', 'rectangular face with a broad jaw', 'heart-shaped face with a tapered jaw', 'trapezoid face with a strong lower third', 'angular oval face with high cheekbones', 'broad square face with softened corners'],
  eyes: ['wide-set almond eyes with subtly lifted outer corners', 'close-set deep-set eyes with level outer corners', 'large rounded eyes with visible lower sclera', 'narrow hooded eyes with gently lowered outer corners', 'asymmetric almond eyes with a slightly smaller left aperture', 'prominent monolid eyes with a long horizontal shape', 'softly downturned eyes with heavy upper lids', 'small bright eyes beneath a pronounced brow ridge'],
  brows: ['straight medium-density brows', 'high arched fine brows', 'low-set thick brows with a small right-side break', 'short softly curved brows', 'broad feathered brows', 'angular brows with long tails'],
  nose: ['short nose with a narrow bridge and rounded tip', 'long straight nose with a high bridge', 'broad low bridge with softly flared nostrils', 'compact upturned nose with a defined columella', 'slightly aquiline nose with a narrow tip', 'asymmetric nose with a subtle leftward tilt', 'wide straight nose with a blunt tip'],
  mouth: ["defined cupid's bow with a fuller lower lip", 'wide mouth with even medium-full lips', 'small mouth with a thin upper lip and rounded lower lip', "flat cupid's bow and full balanced lips", 'slightly asymmetric smile line with a lifted left corner', 'long upper lip with a compact lower lip', 'bowed upper lip with a broad lower lip'],
  skin_detail: ['faint freckles across the upper cheeks', 'a small beauty mark near the right jaw', 'subtle under-eye shadows and natural pores', 'a pale narrow scar through the left eyebrow', 'soft cheek redness with no prominent marks', 'a small crescent-shaped mark below the left ear', 'scattered sun freckles on the nose bridge', 'a tiny dimple on the right cheek'],
  hair_structure: ['long loose waves with an off-center part', 'short dense curls with a high rounded silhouette', 'jaw-length blunt cut with a deep side part', 'straight shoulder-length hair with short uneven fringe', 'closely cropped sides with a textured longer crown', 'long tight braids gathered low at the back', 'shaved head with a clean natural hairline', 'mid-length coiled hair with an asymmetric silhouette', 'waist-length straight hair with a centered part'],
  build_detail: ['long-limbed frame with narrow shoulders', 'compact frame with a short torso', 'broad-shouldered frame with a tapered waist', 'soft rounded frame with a full torso', 'balanced frame with level shoulders', 'powerful lower-body silhouette with a stable stance', 'slender frame with softly sloped shoulders', 'tall solid frame with a broad ribcage'],
};
const WEIGHTS = { face_shape: 1.4, eyes: 1.4, brows: 0.6, nose: 1.2, mouth: 1.0, skin_detail: 0.8, hair_structure: 1.0, build_detail: 1.0 };
const VIEW_INSTRUCTIONS = {
  'face-closeup': 'Create exactly one head-and-shoulders identity reference. Use direct gaze, a neutral expression, even soft studio light, natural skin texture, an 85mm perspective, and keep hair clear of the eyes and jawline.',
  'full-body': 'Create exactly one head-to-feet studio character reference. Show both shoes, a neutral standing pose, natural hands, silhouette-readable clothing, an 85mm perspective, and a plain light background.',
  turnaround: 'Create exactly one clean front-side-back turnaround sheet. Show front, exact side, and back at identical scale with the same neutral pose, outfit, camera height, lighting, and plain background. Do not add text.',
  'expression-grid': 'Create exactly one 3 by 3 grid of equal portraits: neutral, gentle smile, broad joy, sadness, anger, fear, surprise, disgust, and determined focus. Keep camera, hair, outfit, and lighting identical.',
  'presentation-board': 'Create exactly one polished character presentation board using approved references. Include a full body, face close-up, front-side-back views, selected expressions, restrained palette, name, and short tags.',
  'video-anchor': 'Create a 4-second vertical identity-anchor video. The character faces the camera, breathes subtly, blinks once, makes one small slow head turn, and returns to the original pose. Use a fixed camera and no identity drift.',
};

class CliError extends Error {
  constructor(code, message, retryable = false, details = {}) {
    super(message);
    this.code = code;
    this.retryable = retryable;
    this.details = details;
  }
}

function now() { return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'); }
function emit(value) { process.stdout.write(`${JSON.stringify(value, null, 2)}\n`); }
function fail(code, message, retryable = false, details = {}) { throw new CliError(code, message, retryable, details); }
function redact(value) {
  if (typeof value === 'string') return value.replace(/mk_(?:live|test)?_?[A-Za-z0-9_-]{8,}/g, '[REDACTED_MAKARON_KEY]');
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, redact(item)]));
  return value;
}
function slug(value) { return value.normalize('NFKD').replace(/[^\x00-\x7F]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 48); }
function csv(value) { return [...new Set(String(value || '').split(',').map((item) => item.trim().toLowerCase()).filter(Boolean))].sort(); }
function readJson(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (error) { fail('INVALID_JSON', `Cannot read ${file}: ${error.message}`); } }
function writeJson(file, value) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`); }
function libraryRoot(options) { return path.resolve(options.library || process.env.CHARLIB_LIBRARY || path.join(os.homedir(), '.charlib')); }
function manifest(root) { return path.join(root, 'library.json'); }
function ensureLibrary(root) { if (!fs.existsSync(manifest(root))) fail('NOT_A_LIBRARY', `Not a character library: ${root}; run init first`); }
function recordFiles(root) {
  ensureLibrary(root);
  const dir = path.join(root, 'characters');
  return fs.existsSync(dir) ? fs.readdirSync(dir).sort().map((id) => path.join(dir, id, 'character.json')).filter(fs.existsSync) : [];
}
function records(root) { return recordFiles(root).map(readJson); }
function getRecord(root, value) {
  const direct = path.join(root, 'characters', value, 'character.json');
  if (fs.existsSync(direct)) return [readJson(direct), direct];
  const matches = records(root).filter((item) => item.name.toLowerCase() === String(value).toLowerCase());
  if (matches.length !== 1) fail('CHARACTER_NOT_FOUND', `Character not found or name is ambiguous: ${value}`);
  return [matches[0], path.join(root, 'characters', matches[0].id, 'character.json')];
}

function rng(seed) {
  let state = (Number(seed) >>> 0) || 1;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
}
function choose(random, values) { return values[Math.floor(random() * values.length)]; }
function makeIdentity(seed, tags) {
  const random = rng(seed);
  const chosen = Object.fromEntries(Object.entries(AXES).map(([key, values]) => [key, choose(random, values)]));
  const skinTone = choose(random, ['very light cool skin', 'light neutral skin', 'light-medium warm skin', 'medium olive skin', 'medium-deep neutral skin', 'deep warm skin', 'deep cool skin']);
  return {
    face_shape: chosen.face_shape,
    eyes: chosen.eyes,
    brows: chosen.brows,
    nose: chosen.nose,
    mouth: chosen.mouth,
    skin: `${skinTone}; ${chosen.skin_detail}`,
    skin_detail: chosen.skin_detail,
    hair: tags.hair_color === 'none' ? chosen.hair_structure : `${tags.hair_color} hair; ${chosen.hair_structure}`,
    hair_structure: chosen.hair_structure,
    build: `${tags.body_type === 'custom' ? '' : `${tags.body_type} build; `}${chosen.build_detail}`,
    build_detail: chosen.build_detail,
    distinctive_details: chosen.skin_detail,
  };
}
function signature(identity) {
  const core = Object.fromEntries(Object.keys(WEIGHTS).sort().map((key) => [key, identity[key]]));
  return crypto.createHash('sha256').update(JSON.stringify(core)).digest('hex').slice(0, 20);
}
function distance(a, b) {
  const total = Object.values(WEIGHTS).reduce((sum, value) => sum + value, 0);
  const different = Object.entries(WEIGHTS).reduce((sum, [field, weight]) => sum + (a[field] === b[field] ? 0 : weight), 0);
  return Number((different / total).toFixed(4));
}
function identityLock(name, tags, identity) {
  return `Original character ${name}, ${tags.age_band} ${tags.gender} ${tags.species}. Identity lock: ${identity.face_shape}; ${identity.eyes}; ${identity.brows}; ${identity.nose}; ${identity.mouth}; ${identity.skin}; ${identity.hair}; ${identity.build}. Preserve exact facial proportions, apparent age, hairline, body proportions, and distinctive marks across every frame.`;
}
function validateRecord(record) {
  const errors = [];
  for (const field of ['schema_version', 'id', 'name', 'seed', 'tags', 'identity', 'identity_signature', 'generation', 'assets']) if (!(field in record)) errors.push(`missing field: ${field}`);
  if (errors.length) return errors;
  for (const [key, allowed] of Object.entries(CONTROLLED)) if (!allowed.includes(record.tags[key])) errors.push(`tags.${key} is invalid`);
  if (signature(record.identity) !== record.identity_signature) errors.push('identity_signature does not match identity fields');
  if (['child', 'teen'].includes(record.tags.age_band) && !record.generation.negative_prompt.includes('age-appropriate')) errors.push('minor record is missing age-appropriate safety constraint');
  return errors;
}
function references(record, view) {
  const wanted = view === 'face-closeup' ? [] : view === 'full-body' ? ['face-closeup'] : ['face-closeup', 'full-body'];
  return wanted.flatMap((assetView) => {
    const list = record.assets?.[assetView] || [];
    return list.length ? [list.at(-1).uri] : [];
  });
}
function promptBundle(record, view) {
  if (!VIEWS.includes(view)) fail('INVALID_VIEW', `Unsupported view: ${view}`);
  return {
    schema_version: '1.0', character_id: record.id, seed: record.seed, view,
    media_type: view === 'video-anchor' ? 'video' : 'image',
    prompt: `${record.generation.identity_lock} ${VIEW_INSTRUCTIONS[view]} Rendering style: ${(record.tags.style || ['photoreal']).join(', ')}. Use approved reference images when supplied. Run visual QC before returning exactly one customer-ready asset. If identity drifts, retry once with the same identity lock and references.`,
    negative_prompt: record.generation.negative_prompt,
    suggested_inputs: references(record, view),
  };
}
function attach(root, character, view, uri, metadata = {}) {
  const [record, file] = getRecord(root, character);
  const entry = { uri, created_at: now(), ...Object.fromEntries(Object.entries(metadata).filter(([, value]) => value !== undefined && value !== null && value !== '')) };
  record.assets ||= {};
  record.assets[view] ||= [];
  record.assets[view].push(entry);
  record.updated_at = now();
  writeJson(file, record);
  return entry;
}

function parseArgs(argv) {
  const options = { _: [] };
  const repeatable = new Set(['image', 'tag']);
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith('--')) { options._.push(token); continue; }
    const key = token.slice(2);
    if (['json', 'force', 'live', 'download', 'dry-run', 'no-wait', 'global', 'yes', 'help'].includes(key)) { options[key] = true; continue; }
    const value = argv[index + 1];
    if (value === undefined || value.startsWith('--')) fail('MISSING_OPTION_VALUE', `Missing value for --${key}`);
    index += 1;
    if (repeatable.has(key)) { options[key] ||= []; options[key].push(value); } else options[key] = value;
  }
  return options;
}
function requireOption(options, key) { if (!options[key]) fail('MISSING_REQUIRED_OPTION', `Missing required option --${key}`); return options[key]; }
function checkChoice(value, values, name) { if (!values.includes(value)) fail('INVALID_OPTION', `${name} must be one of: ${values.join(', ')}`); }

function providerCommand() {
  if (process.env.MAKARON_CLI_COMMAND) return process.env.MAKARON_CLI_COMMAND.trim().split(/\s+/);
  return ['npx', '-y', `makaron-cli@${process.env.MAKARON_CLI_VERSION || MAKARON_VERSION}`];
}
function run(command, args, timeout = 900000) {
  const result = spawnSync(command[0], [...command.slice(1), ...args], { encoding: 'utf8', env: { ...process.env, MAKARON_DISABLE_UPDATE_CHECK: '1' }, timeout, maxBuffer: 20 * 1024 * 1024 });
  if (result.error) fail('COMMAND_EXEC_FAILED', result.error.message, true);
  if (result.status !== 0) fail('COMMAND_FAILED', 'Provider command failed', true, { exit_code: result.status, stderr_tail: redact((result.stderr || '').slice(-2000)) });
  return result;
}
function providerJson(args, timeout) {
  const stdout = run(providerCommand(), args, timeout).stdout.trim();
  if (!stdout) fail('EMPTY_PROVIDER_RESPONSE', 'Makaron CLI returned no output', true);
  try { return JSON.parse(stdout); } catch {}
  for (const line of stdout.split(/\r?\n/).reverse()) { try { return JSON.parse(line); } catch {} }
  fail('INVALID_PROVIDER_RESPONSE', 'Makaron CLI did not return machine-readable JSON', true, { stdout_tail: redact(stdout.slice(-1000)) });
}
function source(payload) { return payload?.result && typeof payload.result === 'object' ? payload.result : payload; }
function runId(payload) { const value = source(payload)?.runId || source(payload)?.run_id || source(payload)?.id; if (!value) fail('RUN_ID_MISSING', 'Makaron response did not include a run ID'); return value; }
function outputs(payload) {
  const body = source(payload) || {};
  const found = [];
  for (const item of Array.isArray(body.output) ? body.output : []) if (['image', 'video', 'design'].includes(item?.type) && item.url) found.push({ id: item.id, type: item.type === 'video' ? 'video' : 'image', status: item.status || 'completed', url: item.url, snapshot_id: item.snapshot_id, task_id: item.task_id });
  for (const item of body.images || []) if (item?.imageUrl) found.push({ id: item.id, type: 'image', status: 'completed', url: item.imageUrl });
  for (const item of body.videos || []) if (item?.videoUrl) found.push({ id: item.id, type: 'video', status: 'completed', url: item.videoUrl });
  return [...new Map(found.map((item) => [item.url, item])).values()];
}
function submit(bundle, options, images) {
  const args = ['chat', '--project', options.project || 'auto', '--json', '--background'];
  const makaronSkill = options['makaron-skill'] || process.env.CHARLIB_MAKARON_SKILL || 'makaron-character-library';
  args.push('--skill', makaronSkill);
  for (const image of images) args.push('--image', image);
  if (bundle.media_type === 'image') args.push('--image-model', options['image-model'] || 'openai');
  else { args.push('--video-model', options['video-model'] || 'seedance'); if (options['video-resolution'] && options['video-resolution'] !== 'auto') args.push('--video-resolution', options['video-resolution']); }
  if (options['agent-model'] && options['agent-model'] !== 'auto') args.push('--agent-model', options['agent-model']);
  args.push(`${bundle.prompt} Negative constraints: ${bundle.negative_prompt}`);
  const raw = providerJson(args, 180000);
  const body = source(raw) || {};
  return { run_id: runId(raw), project_id: body.projectId || body.project_id, project_url: body.projectUrl || body.project_url, makaron_skill: makaronSkill, raw: redact(raw) };
}
function waitFor(run) {
  try { runCommandWatch(run); } catch (error) { if (!(error instanceof CliError) || error.code !== 'COMMAND_FAILED') throw error; return normalizeResult(providerJson(['responses', 'get', run, '--wait', '--json'])); }
  return normalizeResult(providerJson(['responses', 'get', run, '--json']));
}
function runCommandWatch(runValue) { run(providerCommand(), ['responses', 'watch', runValue, '--jsonl']); }
function normalizeResult(raw) {
  const body = source(raw) || {};
  if (['failed', 'aborted'].includes(body.status)) fail('MAKARON_RUN_FAILED', `Makaron run ended with status ${body.status}`, body.status === 'failed', { response: redact(raw) });
  return { project_id: body.projectId || body.project_id, project_url: body.projectUrl || body.project_url, status: body.status, outputs: outputs(raw), raw: redact(raw) };
}
async function download(url, file) { const response = await fetch(url); if (!response.ok) fail('DOWNLOAD_FAILED', `Download failed with HTTP ${response.status}`, true); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(await response.arrayBuffer())); return file; }
function extension(item) { try { const suffix = path.extname(new URL(item.url).pathname).toLowerCase(); if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.mp4', '.mov', '.webm'].includes(suffix)) return suffix; } catch {} return item.type === 'video' ? '.mp4' : '.png'; }

function help() {
  console.log(`makaron-character-library-cli ${VERSION}\n\nUsage:\n  npx ${PACKAGE} setup [--agent <agent>]\n  npx ${PACKAGE} <command> [options]\n\nCommands:\n  setup       Install this CLI globally and add the Agent Skill\n  install-skill  Add the bundled Agent Skill\n  doctor      Check Makaron CLI and authentication\n  init        Initialize a character library\n  create      Create a structurally distinct character\n  list        List/filter characters\n  show        Show one character\n  prompt      Build a view prompt\n  attach      Attach an asset URL\n  validate    Validate the library\n  render      Generate an image or video through Makaron\n  wait        Follow an asynchronous Makaron run\n\nRun with --json for machine-readable output.`);
}

function installSkill(options) {
  const skillDir = fileURLToPath(new URL('../skills/makaron-character-library', import.meta.url));
  const skillFile = path.join(skillDir, 'SKILL.md');
  if (!fs.existsSync(skillFile)) fail('SKILL_MISSING', `Bundled Skill not found: ${skillFile}`);
  const args = ['-y', 'skills', 'add', skillDir, '--skill', 'makaron-character-library', '--copy'];
  if (options.global) args.push('--global');
  if (options.agent) args.push('--agent', options.agent);
  if (options.yes) args.push('--yes');
  if (options['dry-run']) return { ok: true, dry_run: true, command: ['npx', ...args], skill_file: skillFile };
  const result = spawnSync('npx', args, { stdio: 'inherit' });
  if (result.error || result.status !== 0) fail('SKILL_INSTALL_FAILED', 'Could not install Agent Skill', true, { exit_code: result.status });
  return { ok: true, installed: true, skill: 'makaron-character-library' };
}
function setup(options) {
  const installArgs = ['install', '-g', `${PACKAGE}@${VERSION}`];
  if (options['dry-run']) return { ok: true, dry_run: true, global_install: ['npm', ...installArgs], skill_install: installSkill({ ...options, global: true, yes: true }) };
  const result = spawnSync('npm', installArgs, { stdio: 'inherit' });
  if (result.error || result.status !== 0) fail('GLOBAL_INSTALL_FAILED', `Could not install ${PACKAGE} globally`, true, { exit_code: result.status });
  return installSkill({ ...options, global: true, yes: true });
}

async function main() {
  const [command = 'help', ...rest] = process.argv.slice(2);
  const options = parseArgs(rest);
  if (command === 'help' || command === '--help' || options.help) return help();
  if (command === '--version' || command === 'version') return console.log(VERSION);
  if (command === 'setup') return emit(setup(options));
  if (command === 'install-skill') return emit(installSkill(options));
  if (command === 'doctor') {
    const auth = fs.existsSync(path.join(os.homedir(), '.makaron', 'auth.json'));
    const result = { ok: Boolean(process.env.MAKARON_API_KEY || auth), provider: 'makaron', command: providerCommand(), api_key_env_present: Boolean(process.env.MAKARON_API_KEY), auth_file_present: auth, live_check: null };
    if (!result.ok) result.error = 'Set MAKARON_API_KEY or authenticate with makaron-cli';
    if (options.live) { const response = run(providerCommand(), ['list'], 60000); result.live_check = { ok: true, stdout: redact(response.stdout.slice(-2000)) }; result.ok = true; }
    return emit(redact(result));
  }

  const root = libraryRoot(options);
  if (command === 'init') {
    if (fs.existsSync(manifest(root)) && !options.force) fail('LIBRARY_EXISTS', `Library already exists: ${root}`);
    const data = { schema_version: '1.0', name: options.name || 'Character Library', created_at: now() };
    writeJson(manifest(root), data); fs.mkdirSync(path.join(root, 'characters'), { recursive: true });
    return emit({ ok: true, library: root, manifest: data });
  }
  if (command === 'create') {
    ensureLibrary(root);
    const tags = {
      gender: options.gender || 'unspecified', age_band: options['age-band'] || 'young-adult', species: options.species || 'human', era: options.era || 'modern', culture_region: options['culture-region'] || 'unspecified', body_type: options['body-type'] || 'balanced', hair_color: options['hair-color'] || 'black', personality: csv(options.personality), role: csv(options.role), style: csv(options.style || 'photoreal'),
    };
    for (const [key, allowed] of Object.entries(CONTROLLED)) checkChoice(tags[key], allowed, key);
    const name = requireOption(options, 'name');
    const requestedSeed = Number(requireOption(options, 'seed'));
    if (!Number.isInteger(requestedSeed)) fail('INVALID_SEED', '--seed must be an integer');
    const existing = records(root);
    let id = slug(options.id || name) || `character-${requestedSeed}`;
    const used = new Set(existing.map((item) => item.id));
    for (let suffix = 2; used.has(id); suffix += 1) id = `${slug(options.id || name)}-${suffix}`;
    const threshold = Number(options.threshold || 0.42);
    let identity; let selectedSeed; let nearestId = null; let nearestDistance = 1;
    for (let attempt = 0; attempt < Number(options['max-attempts'] || 100); attempt += 1) {
      selectedSeed = requestedSeed + attempt * 7919; const candidate = makeIdentity(selectedSeed, tags);
      if (existing.length) { const nearest = existing.map((item) => [item.id, distance(candidate, item.identity || {})]).sort((a, b) => a[1] - b[1])[0]; [nearestId, nearestDistance] = nearest; }
      if (nearestDistance >= threshold) { identity = candidate; break; }
    }
    if (!identity) fail('NOVELTY_COLLISION', 'Could not create a distinct identity', true, { nearest_id: nearestId, distance: nearestDistance, threshold });
    let negative = 'identity drift, face mutation, age change, hairstyle change, inconsistent eye color, duplicate person, extra limbs, malformed hands, text, logo, timestamp, watermark';
    if (['child', 'teen'].includes(tags.age_band)) negative += ', sexualized framing, revealing clothing; require age-appropriate clothing, pose, and context';
    const record = { schema_version: '1.0', id, name, seed: selectedSeed, requested_seed: requestedSeed, created_at: now(), updated_at: now(), tags, identity, identity_signature: signature(identity), novelty: { threshold, nearest_id: nearestId, distance: nearestDistance }, generation: { identity_lock: identityLock(name, tags, identity), negative_prompt: negative }, notes: options.notes || '', assets: {} };
    const file = path.join(root, 'characters', id, 'character.json'); writeJson(file, record);
    return emit({ ok: true, path: file, character: record });
  }
  if (command === 'list') {
    const filters = (options.tag || []).map((item) => item.split(/=(.*)/s).slice(0, 2));
    if (filters.some((item) => item.length !== 2 || !item[0])) fail('INVALID_FILTER', 'Every --tag must use key=value');
    const found = records(root).filter((record) => filters.every(([key, expected]) => Array.isArray(record.tags[key]) ? record.tags[key].includes(expected) : String(record.tags[key]) === expected));
    return emit({ ok: true, count: found.length, characters: found });
  }
  if (command === 'show') { const [record, file] = getRecord(root, requireOption(options, 'character')); return emit({ ok: true, path: file, character: record }); }
  if (command === 'prompt') { const [record] = getRecord(root, requireOption(options, 'character')); return emit({ ok: true, bundle: promptBundle(record, requireOption(options, 'view')) }); }
  if (command === 'attach') { const entry = attach(root, requireOption(options, 'character'), requireOption(options, 'view'), requireOption(options, 'uri'), { provider: options.provider, model: options.model, project_id: options['project-id'], run_id: options['run-id'], notes: options.notes }); return emit({ ok: true, asset: entry }); }
  if (command === 'validate') {
    const all = records(root); const report = all.map((record) => ({ id: record.id, errors: validateRecord(record) }));
    const groups = Object.groupBy ? Object.groupBy(all, (record) => record.identity_signature) : all.reduce((map, record) => ({ ...map, [record.identity_signature]: [...(map[record.identity_signature] || []), record] }), {});
    const duplicates = Object.values(groups).filter((group) => group.length > 1).map((group) => group.map((item) => item.id));
    return emit({ ok: report.every((item) => !item.errors.length) && !duplicates.length, count: all.length, records: report, duplicate_signatures: duplicates });
  }
  if (command === 'render') {
    const [record] = getRecord(root, requireOption(options, 'character')); const view = requireOption(options, 'view'); checkChoice(view, VIEWS, 'view');
    const bundle = promptBundle(record, view); const images = [...bundle.suggested_inputs, ...(options.image || [])];
    if (options['image-model']) checkChoice(options['image-model'], IMAGE_MODELS, 'image-model');
    if (options['video-model']) checkChoice(options['video-model'], VIDEO_MODELS, 'video-model');
    if (options['agent-model']) checkChoice(options['agent-model'], AGENT_MODELS, 'agent-model');
    const makaronSkill = options['makaron-skill'] || process.env.CHARLIB_MAKARON_SKILL || 'makaron-character-library';
    const plan = { schema_version: '1.0', created_at: now(), character_id: record.id, view, provider: 'makaron', makaron_skill: makaronSkill, project: options.project || 'auto', media_type: bundle.media_type, references: images, models: { agent: options['agent-model'] || 'auto', image: bundle.media_type === 'image' ? options['image-model'] || 'openai' : null, video: bundle.media_type === 'video' ? options['video-model'] || 'seedance' : null } };
    if (options['dry-run']) return emit({ ok: true, dry_run: true, plan, bundle });
    const submitted = submit(bundle, options, images);
    if (options['no-wait']) return emit({ ok: true, submitted: true, plan, ...submitted });
    const response = waitFor(submitted.run_id); const matching = response.outputs.filter((item) => item.type === bundle.media_type);
    if (!matching.length) fail('NO_MEDIA_OUTPUT', 'Makaron completed without returning the expected image or video', true, { run_id: submitted.run_id });
    for (const item of matching) attach(root, record.id, view, item.url, { provider: 'makaron', model: bundle.media_type === 'video' ? options['video-model'] || 'seedance' : options['image-model'] || 'openai', makaron_skill: submitted.makaron_skill, project_id: response.project_id || submitted.project_id, run_id: submitted.run_id });
    const runDir = path.resolve(options['output-dir'] || './charlib-runs', record.id, view, submitted.run_id); fs.mkdirSync(runDir, { recursive: true });
    writeJson(path.join(runDir, 'plan.json'), plan); fs.writeFileSync(path.join(runDir, 'prompt_used.md'), `# Prompt used\n\n${bundle.prompt}\n\n## Negative prompt\n\n${bundle.negative_prompt}\n`); writeJson(path.join(runDir, 'response.json'), response); fs.writeFileSync(path.join(runDir, 'qc_report.md'), `# QC report\n\n- State: PASS\n- Provider status: ${response.status}\n- Output count: ${matching.length}\n- Independent identity review: recommended before production use\n`);
    const downloaded = []; if (options.download) for (let index = 0; index < matching.length; index += 1) downloaded.push(await download(matching[index].url, path.join(runDir, `${index ? `final_artifact_${index + 1}` : 'final_artifact'}${extension(matching[index])}`)));
    return emit({ ok: true, character_id: record.id, view, run_id: submitted.run_id, makaron_skill: submitted.makaron_skill, project_id: response.project_id || submitted.project_id, project_url: response.project_url || submitted.project_url, status: response.status, outputs: response.outputs, downloaded, run_dir: runDir });
  }
  if (command === 'wait') {
    const id = requireOption(options, 'run-id'); const response = waitFor(id); let matching = response.outputs; const attached = [];
    if (Boolean(options.character) !== Boolean(options.view)) fail('INCOMPLETE_ASSET_TARGET', '--character and --view must be supplied together');
    if (options.character) { const expected = options.view === 'video-anchor' ? 'video' : 'image'; matching = response.outputs.filter((item) => item.type === expected); for (const item of matching) attached.push(attach(root, options.character, options.view, item.url, { provider: 'makaron', project_id: response.project_id, run_id: id })); }
    const downloaded = []; if (options.download) { const runDir = path.resolve(options['output-dir'] || './charlib-runs', id); for (let index = 0; index < matching.length; index += 1) downloaded.push(await download(matching[index].url, path.join(runDir, `${index ? `final_artifact_${index + 1}` : 'final_artifact'}${extension(matching[index])}`))); }
    return emit({ ok: true, run_id: id, status: response.status, project_id: response.project_id, project_url: response.project_url, outputs: response.outputs, attached, downloaded });
  }
  fail('UNKNOWN_COMMAND', `Unknown command: ${command}`);
}

main().catch((error) => {
  if (error instanceof CliError) emit({ ok: false, error: { code: error.code, message: redact(error.message), retryable: error.retryable, details: redact(error.details) } });
  else emit({ ok: false, error: { code: 'UNEXPECTED_ERROR', message: redact(error?.message || String(error)), retryable: false, details: {} } });
  process.exitCode = 1;
});
