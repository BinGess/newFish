import test from 'node:test';
import assert from 'node:assert/strict';
import { createEasterEgg } from './easter-egg.js';

function memoryStorage() {
  const values = new Map();
  return { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
}

test('Only three close clicks discover the switch and discovery stays off', () => {
  const egg = createEasterEgg(memoryStorage());
  assert.equal(egg.revealed, false);
  assert.equal(egg.setEnabled(true), false);
  assert.equal(egg.tap(0), null);
  assert.equal(egg.tap(1100), null);
  assert.equal(egg.tap(1300), null);
  assert.equal(egg.revealed, false);
  assert.equal(egg.tap(1500), true);
  assert.equal(egg.revealed, true);
  assert.equal(egg.enabled, false);
});
test('Reopening remembers both discovery and enabled or disabled value', () => {
  const storage = memoryStorage(), egg = createEasterEgg(storage);
  egg.tap(0); egg.tap(100); egg.tap(200);
  assert.equal(egg.setEnabled(true), true);
  const reopened = createEasterEgg(storage);
  assert.equal(reopened.revealed, true);
  assert.equal(reopened.enabled, true);
  reopened.setEnabled(false);
  assert.equal(createEasterEgg(storage).enabled, false);
  assert.equal(createEasterEgg(storage).revealed, true);
});
test('Navigation interrupts consecutive clicks and repeated triples preserve enabled value', () => {
  const egg = createEasterEgg(memoryStorage());
  egg.tap(0); egg.tap(100); egg.resetTaps();
  assert.equal(egg.tap(200), null);
  egg.tap(300); egg.tap(400); egg.setEnabled(true);
  egg.tap(500); egg.tap(600); egg.tap(700);
  assert.equal(egg.enabled, true);
});
test('Bad stored data and failed writes do not grant permission', () => {
  const storage = {
    getItem: () => '{"enabled":true,"revealed":false}',
    setItem: () => { throw new Error('storage unavailable'); },
  };
  const egg = createEasterEgg(storage);
  assert.equal(egg.enabled, false);
  egg.tap(0); egg.tap(100);
  assert.equal(egg.tap(200), false);
  assert.equal(egg.revealed, false);
  assert.equal(egg.enabled, false);
});
