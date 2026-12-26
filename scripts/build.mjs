import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, lstat, mkdir, readdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { buildLamThem, lamThemBuildConfig } from './build-lamthem.mjs';
import { stagingConfig, stagingPath } from './staging-config.mjs';

const sourceCommit = '48ed5004c2d00fd7e0e8dab557e259247bc8f83f';
const root = await realpath(new URL('..', import.meta.url));
process.chdir(root);
const output = join(root, 'dist');
const app = join(output, 'lamthem');
const mode = process.argv[2] ?? '--preview';
const canonicalPath = '/lamthem/';
const legacyPath = '/Home-ai/lamthem/';
const archiveName = 'legacy-compatibility.json.gz';
assert.ok(['--preview', '--staging', '--auth', '--pages'].includes(mode), 'Use --preview, --staging, --auth or --pages.');
const existing = await lstat(output).catch(error => {
  if (error.code === 'ENOENT') return null;
  throw error;
});
if (existing) {
  assert.ok(!existing.isSymbolicLink() && await realpath(output) === output, 'Expected a local dist directory.');
  await rm(output, { recursive: true, force: true });
}

if (mode === '--auth' || mode === '--pages') {
  await prepareProduction(gitRevision(), mode === '--pages');
} else if (mode === '--staging') {
  assert.ok(!process.env.GITHUB_REPOSITORY || process.env.GITHUB_REPOSITORY === 'ngpcao-spec/lamthem');
  const config = stagingConfig(process.env);
  const revision = gitRevision();
  const seed = await versionSeed(revision, 'staging-login.js');
  await buildLamThem(config, { versionSeed: seed });
  await prepareStaging(revision, '?v=' + seed.slice(0, 16), config);
} else {
  await buildPreview(gitRevision());
}

async function buildPreview(revision) {
  const config = lamThemBuildConfig({ LAMTHEM_AUTH_SANDBOX: 'true' });
  config.url = './__preview';
  const seed = await versionSeed(revision, 'fixtures.mjs');
  await buildLamThem(config, { versionSeed: seed });
  await preparePreview(revision, '?v=' + seed.slice(0, 16));
}

async function prepareProduction(revision, includePreview) {
  const config = lamThemBuildConfig({
    LAMTHEM_AUTH: 'true',
    LAMTHEM_SUPABASE_PUBLISHABLE_KEY: process.env.LAMTHEM_SUPABASE_PUBLISHABLE_KEY,
  });
  const previewDirectory = join(output, 'preview');
  let archive;
  if (includePreview) {
    assert.equal(process.env.PRESERVE_HOME_AI, 'true');
    assert.ok(!process.env.GITHUB_REPOSITORY || process.env.GITHUB_REPOSITORY === 'ngpcao-spec/lamthem');
    await buildPreview(revision);
    await rename(app, previewDirectory);
    await buildLamThem(config, { versionSeed: revision + legacyPath });
    await writeRelease(revision, { mode: 'production', path: legacyPath, backend: config.url });
    archive = await packCompatibility(revision);
    await rm(app, { recursive: true });
  }

  const standalone = { ...config, authNamespace: config.authNamespace + '.standalone' };
  await buildLamThem(standalone, { versionSeed: revision + canonicalPath });
  await patch('manifest.webmanifest', text => text.replace(legacyPath, '/lamthem/production'));
  await patch('push-state.js', text => text.replace('lamthem-web-push-v1', 'lamthem-standalone-web-push-v1'));
  if (includePreview) {
    await mkdir(join(app, 'preview'));
    await rename(previewDirectory, join(app, 'preview', 'lamthem'));
    await writeFile(join(app, archiveName), archive);
  }
  const details = { mode: 'production', path: canonicalPath, backend: config.url };
  if (archive) details.compatibility = { sha256: createHash('sha256').update(archive).digest('hex'), path: legacyPath };
  await writeRelease(revision, details);
}

async function packCompatibility(revision) {
  const entries = await readdir(app, { recursive: true, withFileTypes: true });
  assert.ok(entries.every(entry => entry.isDirectory() || entry.isFile()));
  const paths = entries.filter(entry => entry.isFile()).map(entry =>
    join(entry.parentPath, entry.name).slice(app.length + 1).replaceAll('\\', '/')).sort();
  const files = await Promise.all(paths.map(async path => [path, (await readFile(join(app, path))).toString('base64')]));
  return promisify(gzip)(JSON.stringify({ revision, files }));
}

async function versionSeed(revision, module) {
  const contents = await Promise.all([module, 'preview.css'].map(name => readFile(join(root, 'preview', name))));
  const digest = createHash('sha256').update(revision).update(await readFile(new URL(import.meta.url)));
  for (const content of contents) digest.update(content);
  return digest.digest('hex');
}

async function patch(name, edit) {
  const path = join(app, name);
  const before = await readFile(path, 'utf8');
  const after = edit(before);
  assert.notEqual(after, before, 'Preview patch did not match ' + name);
  await writeFile(path, after);
}

async function isolateBrowserState(namespace) {
  await patch('src/services/account-auth.js', text => text
    .replaceAll('lamthem.auth.v1', namespace + 'auth.v1')
    .replaceAll('lamthem.sandbox.auth.v1', namespace + 'auth.v1')
    .replaceAll('lamthem.sandbox.oauth.v1', namespace + 'oauth.v1')
    .replaceAll('lamthem.oauth.v1', namespace + 'oauth.v1'));
  await patch('src/services/pwa-oauth.js', text => text.replaceAll('lamthem.google-window.v1', namespace + 'google-window.v1'));
  await patch('src/domain/worker-registration.js', text => text.replaceAll('lamthem.worker-registration.v1.', namespace + 'registration.v1.'));
  await patch('src/screens/incoming-offer.js', text => text.replaceAll('lamthem-offer-sound:', namespace + 'offer-sound:'));
  await patch('push-state.js', text => text.replaceAll('lamthem-web-push-v1', namespace + 'push.v1'));
}

async function preparePreview(revision, version) {
  await cp(join(root, 'preview', 'fixtures.mjs'), join(app, 'preview.mjs'));
  await cp(join(root, 'preview', 'preview.css'), join(app, 'preview.css'));
  await isolateBrowserState('lamthem.preview.standalone.');
  await patch('src/account-app.js', text => text.replace('openLamThemAccount(window.supabase.createClient,', 'openLamThemAccount(window.createLamThemPreviewClient,'));
  await patch('src/services/web-push.js', text => text.replace('const worker = env.navigator.serviceWorker;', 'const worker = null;'));

  const previewBanner = '<aside class="preview-banner" aria-label="Chế độ thử nghiệm"><strong>Bản thử nghiệm · Dữ liệu minh họa</strong>'
    + '<a href="?persona=worker#/home">Người làm</a><a href="?persona=requester#/home">Người thuê</a></aside>';
  await patch('index.html', text => text
    .replace("connect-src 'self' ws://127.0.0.1:*", "connect-src 'none'; worker-src 'none'")
    .replace('src="./vendor/supabase.js"', 'src="./vendor/supabase.js' + version + '"')
    .replace(/src="\.\/src\/account-app\.js\?v=[a-f0-9]+"/, 'src="./preview.mjs' + version + '"')
    .replace('</head>', '<meta name="robots" content="noindex,nofollow"><link rel="stylesheet" href="./preview.css' + version + '"></head>')
    .replace('<main class="shell screen"', previewBanner + '<main class="shell screen"'));
  await setPreviewManifest('Làm Thêm · Bản thử nghiệm', 'Làm Thêm thử');
  await writeFile(join(app, 'admin', 'index.html'), [
    '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="robots" content="noindex,nofollow"><title>Quản trị · Làm Thêm thử nghiệm</title>',
    '<link rel="stylesheet" href="../src/styles.css"><main class="shell screen">',
    '<h1 class="page-title">Quản trị Làm Thêm</h1><p>Bản thử nghiệm dành cho người làm và người thuê.</p>',
    '<a class="button primary" href="../">Về bản thử nghiệm</a></main></html>',
  ].join('\n'));
  await writeRelease(revision, { mode: 'preview', data: 'fixture' });
}

async function prepareStaging(revision, version, config) {
  const namespace = 'lamthem.staging.';
  await isolateBrowserState(namespace);
  await cp(join(root, 'preview', 'staging-login.js'), join(app, 'src', 'staging-login.js'));
  await cp(join(root, 'preview', 'preview.css'), join(app, 'preview.css'));
  await patch('src/admin/main.js', text => text.replace('lamthem.admin.auth.v1', namespace + 'admin.auth.v1'));
  await patch('src/account-app.js', text => `import { bindStagingLogin, renderStagingLogin } from './staging-login.js${version}';\n` + text
    .replace("const main = document.querySelector('#screen');", "const main = document.querySelector('#screen');\nbindStagingLogin(main, () => scheduleClient);")
    .replace('main.innerHTML = renderLogin({ status: loginState, message: loginMessage, sandbox });',
      'main.innerHTML = renderLogin({ status: loginState, message: loginMessage, sandbox });\n    renderStagingLogin(main, { status: loginState, google: config.google });'));
  await patch('index.html', text => text
    .replace('<title>Làm Thêm</title>', '<title>Làm Thêm · Thử nghiệm</title>')
    .replace('src="./vendor/supabase.js"', 'src="./vendor/supabase.js' + version + '"')
    .replace('</head>', '<meta name="robots" content="noindex,nofollow"><link rel="stylesheet" href="./preview.css' + version + '"></head>')
    .replace('<main class="shell screen"', '<aside class="preview-banner">Bản thử nghiệm · Chỉ dùng dữ liệu thử</aside><main class="shell screen"'));
  await patch('admin/index.html', text => text.replace('</head>', '<meta name="robots" content="noindex,nofollow"></head>'));
  await setPreviewManifest('Làm Thêm · Bản thử nghiệm', 'Làm Thêm thử');
  await writeRelease(revision, { mode: 'staging', data: 'isolated', backend: config.url, google: config.google });
}

async function setPreviewManifest(name, shortName) {
  await patch('manifest.webmanifest', text => JSON.stringify({
    ...JSON.parse(text), id: stagingPath, name, short_name: shortName, start_url: './', scope: './',
  }, null, 2) + '\n');
}

async function writeRelease(revision, details) {
  await writeFile(join(app, 'release.json'), JSON.stringify({
    repository: 'ngpcao-spec/lamthem',
    revision,
    source: { repository: 'ngpcao-spec/Home-ai', commit: sourceCommit },
    ...details,
  }, null, 2) + '\n');
  await writeFile(join(app, '.nojekyll'), '');
  console.log('Artefact Làm Thêm prêt dans dist/lamthem avec le mode ' + details.mode + '.');
}

function gitRevision() {
  if (/^[0-9a-f]{40}$/.test(process.env.GITHUB_SHA ?? '')) return process.env.GITHUB_SHA;
  try {
    return execFileSync('git', ['rev-parse', '--verify', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return 'local';
  }
}
