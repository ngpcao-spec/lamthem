import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { project } from './build-lamthem.mjs';

const root = new URL('../dist/lamthem/', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const endpoint = 'https://' + project + '.supabase.co';
const release = JSON.parse(await read('release.json'));
assert.equal(release.repository, 'ngpcao-spec/lamthem');
assert.equal(release.mode, 'production');
assert.equal(release.path, '/lamthem/');
assert.equal(release.backend, endpoint);
assert.match(release.revision, /^[a-f0-9]{40}$/);
if (process.env.GITHUB_SHA) assert.equal(release.revision, process.env.GITHUB_SHA);

const config = JSON.parse((await read('src/auth-config.js')).match(/Object\.freeze\((.*)\);/)[1]);
assert.equal(config.url, endpoint);
assert.equal(config.authNamespace, project + '.standalone');
const app = await read('index.html');
const admin = await read('admin/index.html');
assert.ok(app.includes(endpoint));
assert.ok(admin.includes(endpoint));
assert.doesNotMatch(app + admin, /eaoefvnpqymngiwiwuff|Dữ liệu minh họa/);
assert.match(app, /account-app\.js\?v=[a-f0-9]{16}/);
assert.match(admin, /admin\/main\.js\?v=[a-f0-9]{16}/);
assert.match(await read('push-state.js'), /lamthem-standalone-web-push-v1/);

const manifest = JSON.parse(await read('manifest.webmanifest'));
assert.equal(manifest.id, '/lamthem/production');
assert.equal(manifest.scope, './');
assert.equal(manifest.start_url, './');
assert.equal(manifest.display, 'standalone');

const archive = await readFile(new URL('legacy-compatibility.json.gz', root));
assert.equal(createHash('sha256').update(archive).digest('hex'), release.compatibility.sha256);
assert.equal(release.compatibility.path, '/Home-ai/lamthem/');
const packed = JSON.parse(gunzipSync(archive));
assert.equal(packed.revision, release.revision);
const legacy = new Map(packed.files);
const readLegacy = path => Buffer.from(legacy.get(path), 'base64').toString('utf8');
const legacyRelease = JSON.parse(readLegacy('release.json'));
assert.equal(legacyRelease.path, '/Home-ai/lamthem/');
assert.equal(legacyRelease.revision, release.revision);
assert.equal(legacyRelease.backend, endpoint);
assert.equal(JSON.parse(readLegacy('manifest.webmanifest')).id, '/Home-ai/lamthem/');
assert.match(readLegacy('push-state.js'), /'lamthem-web-push-v1'/);
assert.match(readLegacy('src/auth-config.js'), new RegExp('"authNamespace":"' + project + '"'));
assert.equal(readLegacy('push-sw.js'), await read('push-sw.js'));

const forbidden = /(^|[/\\])(?:provider-sw\.js|provider\.html|runtime-config\.js|CNAME|\.env|supabase)(?:$|[/\\])/;
assert.ok(!(await readdir(root, { recursive: true })).some(path => forbidden.test(path)));
assert.ok(![...legacy.keys()].some(path => forbidden.test(path) || path.startsWith('preview/')));
console.log('Production, préproduction et copie de compatibilité vérifiées avec PRESERVE_HOME_AI.');
