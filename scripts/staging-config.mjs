import assert from 'node:assert/strict';
import { project as productionRef } from './build-lamthem.mjs';

export const stagingPath = '/lamthem/preview/lamthem/';
export const stagingSite = 'https://ngpcao-spec.github.io' + stagingPath;

export function stagingConfig(env) {
  const project = env.LAMTHEM_STAGING_REF?.trim() ?? '';
  const key = env.LAMTHEM_STAGING_PUBLISHABLE_KEY?.trim() ?? '';
  assert.equal(env.PRESERVE_HOME_AI, 'true', 'The test build requires PRESERVE_HOME_AI.');
  assert.ok(/^[a-z0-9]{20}$/.test(project) && project !== productionRef && project !== 'eaoefvnpqymngiwiwuff',
    'Expected a project separate from both production backends.');
  assert.match(key, /^sb_publishable_[\w-]{12,}$/, 'Expected a staging publishable key.');
  return { mode: 'auth', url: 'https://' + project + '.supabase.co', key, google: env.LAMTHEM_STAGING_GOOGLE === 'true' };
}
