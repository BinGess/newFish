import test from 'node:test';
import assert from 'node:assert/strict';
import { createAccess, FREE_FISH, PAID_FISH, FREE_SCENERY, PAID_SCENERY } from './purchase-access.js';

test('Default free range is three fish identities and the first scenery', () => {
  const access = createAccess();
  assert.deepEqual(FREE_FISH, ['ryukin', 'vermilion', 'ink']);
  assert.deepEqual(FREE_SCENERY, ['garden']);
  for (const id of FREE_FISH) assert.equal(access.canUseFish(id), true);
  for (const id of PAID_FISH) assert.equal(access.canUseFish(id), false);
  for (const id of PAID_SCENERY) assert.equal(access.canUseScenery(id), false);
  assert.equal(access.canUseFish('unknown'), false);
});
test('Native snapshot grants only listed known items and replaces revoked access', () => {
  const access = createAccess();
  access.replace({ fish: ['discus', 'unknown'], scenery: ['zen', 'unknown'] });
  assert.equal(access.canUseFish('discus'), true);
  assert.equal(access.canUseScenery('zen'), true);
  assert.equal(access.canUseFish('unknown'), false);
  assert.equal(access.canUseScenery('reef'), false);
  access.replace({ fish: [], scenery: [] });
  assert.equal(access.canUseFish('discus'), false);
  assert.equal(access.canUseScenery('zen'), false);
  for (const id of FREE_FISH) assert.equal(access.canUseFish(id), true);
  assert.equal(access.canUseScenery('garden'), true);
});
