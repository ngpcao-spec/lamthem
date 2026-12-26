import assert from 'node:assert/strict';
import test from 'node:test';
import { stagingConfig } from '../scripts/staging-config.mjs';

const env = {
  PRESERVE_HOME_AI: 'true',
  LAMTHEM_STAGING_REF: 'isolatedtestprojectx',
  LAMTHEM_STAGING_PUBLISHABLE_KEY: 'sb_publishable_test_fixture_public',
};

test('le build de recette refuse le projet de production et les clés privilégiées', () => {
  assert.throws(() => stagingConfig({ ...env, LAMTHEM_STAGING_REF: 'eaoefvnpqymngiwiwuff' }));
  assert.throws(() => stagingConfig({ ...env, LAMTHEM_STAGING_REF: 'wuflcvfiixwgtwhnuolr' }));
  assert.throws(() => stagingConfig({ ...env, LAMTHEM_STAGING_REF: 'https://example.org/' }));
  assert.throws(() => stagingConfig({ ...env, LAMTHEM_STAGING_PUBLISHABLE_KEY: 'sb_secret_test_fixture_private' }));
  assert.throws(() => stagingConfig({ ...env, PRESERVE_HOME_AI: '' }));
  assert.equal(stagingConfig(env).url, 'https://isolatedtestprojectx.supabase.co');
  assert.equal(stagingConfig(env).google, false);
});
