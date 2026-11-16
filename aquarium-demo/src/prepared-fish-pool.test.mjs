import test from 'node:test';
import assert from 'node:assert/strict';
import { PreparedFishPool } from './prepared-fish-pool.js';
const deferred = () => { let resolve; const promise = new Promise(r => resolve = r); return { promise, resolve }; };
const model = (id) => ({ id, disposed: 0, dispose() { this.disposed++; } });

test('a prepared fish remains private until GPU work finishes and is acquired only once', async () => {
  const gpu = deferred(); let creates = 0;
  const pool = new PreparedFishPool({ create: id => { creates++; return model(id); },
    warm: () => gpu.promise, yieldTask: async () => {} });
  const a = pool.prepare('glasscatfish'), b = pool.prepare('glasscatfish');
  assert.equal(a, b); assert.equal(pool.take('glasscatfish'), null);
  gpu.resolve();
  const fish = await a;
  assert.equal(creates, 1); assert.equal(pool.take('glasscatfish'), fish);
  assert.equal(pool.take('glasscatfish'), null);
  await pool.dispose();
  assert.equal(fish.disposed, 0, 'the live tank owns an acquired fish');
  fish.dispose();
});

test('concurrent same-species acquisitions create independent fish and uniforms', async () => {
  let identity = 0;
  const pool = new PreparedFishPool({ create: id => ({ ...model(id), identity: ++identity, uniforms: {} }),
    warm: async () => {}, yieldTask: async () => {} });
  const fish = await Promise.all([pool.acquire('ryukin'), pool.acquire('ryukin'), pool.acquire('ryukin')]);
  assert.equal(new Set(fish).size, 3); assert.equal(new Set(fish.map(f => f.identity)).size, 3);
  assert.equal(new Set(fish.map(f => f.uniforms)).size, 3);
  await pool.dispose(); fish.forEach(f => f.dispose());
});

test('GPU preparation is serialized and unused models are bounded by the cache limit', async () => {
  let active = 0, peak = 0; const built = [];
  const pool = new PreparedFishPool({
    create: id => { const fish = model(id); built.push(fish); return fish; },
    warm: async () => { active++; peak = Math.max(active, peak); await Promise.resolve(); active--; },
    yieldTask: async () => {}, limit: 2,
  });
  await Promise.all(['ryukin', 'glasscatfish', 'discus', 'koi'].map(id => pool.prepare(id)));
  assert.equal(peak, 1);
  assert.equal(pool.entries.size, 2);
  assert.deepEqual(built.map(f => f.disposed), [1, 1, 0, 0]);
  await pool.dispose();
  assert.ok(built.every(f => f.disposed === 1));
});

test('disposal cancels queued builds and releases a model after an in-flight compile finishes', async () => {
  const gpu = deferred(), started = deferred(); const built = [];
  const pool = new PreparedFishPool({
    create: id => { const fish = model(id); built.push(fish); started.resolve(); return fish; },
    warm: () => gpu.promise, yieldTask: async () => {},
  });
  const first = pool.prepare('glasscatfish'), second = pool.prepare('discus');
  await started.promise;
  const released = pool.dispose();
  gpu.resolve();
  assert.equal(await first, null); assert.equal(await second, null);
  await released;
  assert.equal(built.length, 1); assert.equal(built[0].disposed, 1);
  assert.equal(await pool.acquire('koi'), null);
});

test('a failed warm releases its model and a subsequent preparation can retry', async () => {
  let calls = 0; const built = [];
  const pool = new PreparedFishPool({
    create: id => { const fish = model(id); built.push(fish); return fish; },
    warm: async () => { if (++calls === 1) throw Error('lost GPU'); },
    yieldTask: async () => {},
  });
  await assert.rejects(pool.prepare('neon'), /lost GPU/);
  assert.equal(built[0].disposed, 1);
  const fish = await pool.acquire('neon');
  assert.equal(fish, built[1]);
  await pool.dispose(); fish.dispose();
});
