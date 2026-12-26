import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { stagingPath } from './staging-config.mjs';

const root = new URL(process.argv[2] === '--pages' ? '../dist/lamthem/preview/lamthem/' : '../dist/lamthem/', import.meta.url);
const read = file => readFile(new URL(file, root), 'utf8');

const [html, configText, manifestText, metadataText, worker, auth, admin] = await Promise.all([
  read('index.html'), read('src/auth-config.js'), read('manifest.webmanifest'), read('release.json'),
  read('src/services/web-push.js'), read('src/services/account-auth.js'), read('admin/index.html'),
]);

const config = JSON.parse(configText.match(/Object\.freeze\((.*)\);/)[1]);
assert.deepEqual(config, { mode: 'sandbox', url: './__preview', key: 'sb_publishable_lamthem_sandbox_fixture' });
assert.match(html, /connect-src 'none'; worker-src 'none';/);
assert.match(html, /src="\.\/preview\.mjs\?v=[0-9a-f]+"/);
assert.doesNotMatch(html, /supabase\.co|src\/account-app\.js/);
assert.match(html, /Dữ liệu minh họa/);
assert.doesNotMatch(admin, /admin\/main\.js|supabase\.js/);

const manifest = JSON.parse(manifestText);
assert.equal(manifest.id, stagingPath);
assert.equal(manifest.start_url, './');
assert.equal(manifest.scope, './');
assert.match(worker, /const worker = null;/);
assert.doesNotMatch(auth, /['"]lamthem\.auth\.v1['"]/);

const release = JSON.parse(metadataText);
assert.equal(release.repository, 'ngpcao-spec/lamthem');
assert.equal(release.data, 'fixture');
assert.equal(release.mode, 'preview');
if (process.env.GITHUB_SHA) assert.equal(release.revision, process.env.GITHUB_SHA);

const files = await readdir(root, { recursive: true });
assert.ok(files.includes('.nojekyll'));
assert.ok(files.includes('src' + (process.platform === 'win32' ? '\\' : '/') + 'account-app.js'));
assert.ok(!files.some(file => /(^|[/\\])(?:provider-sw\.js|provider\.html|runtime-config\.js|CNAME|\.env|supabase)(?:$|[/\\])/.test(file)));
console.log('PRESERVE_HOME_AI=true · Seul l’artefact de préproduction Làm Thêm est publiable.');
