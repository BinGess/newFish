import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FISH_PRESETS } from './fish.js';
import { ryukinScaleGeometry, bodySurfaceAt } from './fish-anatomy.js';
import { tailGeometry, tailRestPoint } from './tail-fin.js';

test('ryukin scale plates remain shallow, outward and continuous around the skin seam', () => {
  const preset = FISH_PRESETS[0];
  const geometry = ryukinScaleGeometry(preset);
  try {
    const { position, normal, scaleCenter, scaleBodyUv, uv } = geometry.attributes;
    assert.ok(position.count < 25000, 'one merged layer keeps the vertex budget bounded');
    for (let i = 0; i < position.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(position, i);
      const n = new THREE.Vector3().fromBufferAttribute(normal, i);
      const skin = new THREE.Vector3(...bodySurfaceAt(p.x, uv.getY(i) * Math.PI * 2, preset));
      assert.ok(p.toArray().every(Number.isFinite) && Math.abs(n.length() - 1) < 1e-5);
      assert.ok(p.distanceTo(skin) < .006, 'plates stay close even at the shoulder silhouette');
      assert.ok(Math.abs(scaleBodyUv.getX(i) - (scaleCenter.getX(i) + .94) / 1.86) < 1e-6);
    }
    const stride = 52;
    for (let column = 0; column < 14; column++) {
      const first = (column * 32) * stride, last = (column * 32 + 31) * stride;
      const a = new THREE.Vector3().fromBufferAttribute(scaleCenter, first);
      const b = new THREE.Vector3().fromBufferAttribute(scaleCenter, last);
      const next = new THREE.Vector3().fromBufferAttribute(scaleCenter, first + stride);
      assert.ok(Math.abs(a.distanceTo(b) - a.distanceTo(next)) < .015,
        'the angular seam has the same spacing as neighbouring rows');
    }
  } finally { geometry.dispose(); }
});

test('folded tails retain their attachment and finite outward surfaces across both sheets', () => {
  for (const side of [-1, 1]) for (const flowing of [0, 1]) {
    const geometry = tailGeometry(1.17, side, flowing);
    try {
      const { position, normal, uv } = geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        const r = uv.getX(i), q = uv.getY(i);
        const p = new THREE.Vector3().fromBufferAttribute(position, i);
        const n = new THREE.Vector3().fromBufferAttribute(normal, i);
        assert.ok(p.toArray().every(Number.isFinite) && Math.abs(n.length() - 1) < 1e-5);
        if (r === 0) {
          assert.ok(Math.abs(p.x + .90) < 1e-6);
          assert.ok(Math.abs(p.z - side * .022) < 1e-6, 'folds vanish exactly at the peduncle');
        }
        assert.ok(p.distanceTo(new THREE.Vector3(...tailRestPoint(1.17, side, flowing, r, q))) < 1e-6);
      }
    } finally { geometry.dispose(); }
  }
});
