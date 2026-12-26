import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, lstat, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildLamThem, lamThemBuildConfig } from './build-lamthem.mjs';

const sourceCommit = 'cb0573ffa6d7cc2f95061eaa2bc6943c3f55198e';
const root = await realpath(new URL('..', import.meta.url));
process.chdir(root);
const output = join(root, 'dist');
const app = join(output, 'lamthem');
const mode = process.argv[2] ?? '--preview';
assert.ok(['--preview', '--auth'].includes(mode), 'Use --preview or --auth.');
const existing = await lstat(output).catch(error => {
  if (error.code === 'ENOENT') return null;
  throw error;
});
if (existing) {
  assert.ok(!existing.isSymbolicLink() && await realpath(output) === output, 'Expected a local dist directory.');
  await rm(output, { recursive: true, force: true });
}

if (mode === '--auth') {
  await buildLamThem(lamThemBuildConfig({
    LAMTHEM_AUTH: 'true',
    LAMTHEM_SUPABASE_PUBLISHABLE_KEY: process.env.LAMTHEM_SUPABASE_PUBLISHABLE_KEY,
  }));
} else {
  const config = lamThemBuildConfig({ LAMTHEM_AUTH_SANDBOX: 'true' });
  config.url = './__preview';
  const revision = gitRevision();
  const fixturePath = join(root, 'preview', 'fixtures.mjs');
  const fixture = await readFile(fixturePath);
  const seed = createHash('sha256').update(revision).update(fixture)
    .update(await readFile(join(root, 'preview', 'preview.css'))).update(await readFile(new URL(import.meta.url))).digest('hex');
  await buildLamThem(config, { versionSeed: seed });
  await preparePreview(revision, fixturePath, '?v=' + seed.slice(0, 16));
}

async function preparePreview(revision, fixturePath, version) {
  await cp(fixturePath, join(app, 'preview.mjs'));
  await cp(join(root, 'preview', 'preview.css'), join(app, 'preview.css'));

  const patch = async (name, edit) => {
    const path = join(app, name);
    const before = await readFile(path, 'utf8');
    const after = edit(before);
    assert.notEqual(after, before, 'Preview patch did not match ' + name);
    await writeFile(path, after);
  };
  await patch('src/account-app.js', text => text.replace('openLamThemAccount(window.supabase.createClient,', 'openLamThemAccount(window.createLamThemPreviewClient,'));
  await patch('src/services/account-auth.js', text => text
    .replaceAll('lamthem.auth.v1', 'lamthem.preview.standalone.auth.v1')
    .replaceAll('lamthem.sandbox.auth.v1', 'lamthem.preview.standalone.auth.v1')
    .replaceAll('lamthem.sandbox.oauth.v1', 'lamthem.preview.standalone.oauth.v1')
    .replaceAll('lamthem.oauth.v1', 'lamthem.preview.standalone.oauth.v1'));
  await patch('src/services/pwa-oauth.js', text => text.replaceAll('lamthem.google-window.v1', 'lamthem.preview.standalone.google-window.v1'));
  await patch('src/domain/worker-registration.js', text => text.replaceAll('lamthem.worker-registration.v1.', 'lamthem.preview.standalone.registration.v1.'));
  await patch('src/screens/incoming-offer.js', text => text.replaceAll('lamthem-offer-sound:', 'lamthem.preview.standalone.offer-sound:'));
  await patch('push-state.js', text => text.replaceAll('lamthem-web-push-v1', 'lamthem.preview.standalone.push.v1'));
  await patch('src/services/web-push.js', text => text.replace('const worker = env.navigator.serviceWorker;', 'const worker = null;'));

  const previewBanner = '<aside class="preview-banner" aria-label="Chế độ thử nghiệm"><strong>Bản thử nghiệm · Dữ liệu minh họa</strong>'
    + '<a href="?persona=worker#/home">Người làm</a><a href="?persona=requester#/home">Người thuê</a></aside>';
  await patch('index.html', text => text
    .replace("connect-src 'self' ws://127.0.0.1:*", "connect-src 'none'; worker-src 'none'")
    .replace('src="./vendor/supabase.js"', 'src="./vendor/supabase.js' + version + '"')
    .replace(/src="\.\/src\/account-app\.js\?v=[a-f0-9]+"/, 'src="./preview.mjs' + version + '"')
    .replace('</head>', '<meta name="robots" content="noindex,nofollow"><link rel="stylesheet" href="./preview.css' + version + '"></head>')
    .replace('<main class="shell screen"', previewBanner + '<main class="shell screen"'));
  await patch('manifest.webmanifest', text => JSON.stringify({
    ...JSON.parse(text),
    id: '/lamthem/',
    name: 'Làm Thêm · Bản thử nghiệm',
    short_name: 'Làm Thêm thử',
    start_url: './',
    scope: './',
  }, null, 2) + '\n');
  await writeFile(join(app, 'admin', 'index.html'), [
    '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="robots" content="noindex,nofollow"><title>Quản trị · Làm Thêm thử nghiệm</title>',
    '<link rel="stylesheet" href="../src/styles.css"><main class="shell screen">',
    '<h1 class="page-title">Quản trị Làm Thêm</h1><p>Bản thử nghiệm dành cho người làm và người thuê.</p>',
    '<a class="button primary" href="../">Về bản thử nghiệm</a></main></html>',
  ].join('\n'));
  await writeFile(join(app, 'release.json'), JSON.stringify({
    repository: 'ngpcao-spec/lamthem',
    revision,
    source: { repository: 'ngpcao-spec/Home-ai', commit: sourceCommit },
    mode: 'preview',
    data: 'fixture',
  }, null, 2) + '\n');
  await writeFile(join(app, '.nojekyll'), '');
  console.log('Préproduction Làm Thêm construite dans dist/lamthem.');
}

function gitRevision() {
  if (/^[0-9a-f]{40}$/.test(process.env.GITHUB_SHA ?? '')) return process.env.GITHUB_SHA;
  try {
    return execFileSync('git', ['rev-parse', '--verify', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return 'local';
  }
}
