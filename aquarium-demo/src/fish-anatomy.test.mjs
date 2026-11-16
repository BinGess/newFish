import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FISH_PRESETS } from './fish.js';
import { FACE, surfaceAtHeight, surfaceNormalAtHeight, gillGeometry, finGeometry, finAttachment } from './fish-anatomy.js';
import { mouthGeometry } from './fish-mouth.js';

for (const preset of FISH_PRESETS) {
  test(`${preset.id}: gill pigment stays continuous across the body atlas seam`, () => {
    for (const side of [-1, 1]) {
      const geometry = gillGeometry(preset, side);
      try {
        const { uv, position, normal } = geometry.attributes;
        for (let i = 0; i < position.count; i++) {
          assert.ok(Number.isFinite(uv.getX(i)) && Number.isFinite(uv.getY(i)));
          const n = new THREE.Vector3().fromBufferAttribute(normal, i);
          assert.ok(Math.abs(n.length() - 1) < 1e-5);
          assert.ok(n.z * side > 0, 'gill faces out from the cheek');
          assert.ok(Math.abs(uv.getX(i) - (position.getX(i) + .94) / 1.86) < 1e-6);
          if (i % 33 !== 32) {
            assert.ok(Math.abs(uv.getY(i + 1) - uv.getY(i)) < .02,
              'adjacent gill vertices never interpolate across the whole skin');
          }
        }
      } finally { geometry.dispose(); }
    }
  });

  test(`${preset.id}: eyes follow cheek normals and paired fins start on the body`, () => {
    for (const side of [-1, 1]) {
      const eye = surfaceAtHeight(FACE.eyeX, FACE.eyeY, preset, side);
      const normal = surfaceNormalAtHeight(FACE.eyeX, FACE.eyeY, preset, side);
      assert.ok(normal.x > .25 && normal.z * side > .4);
      assert.ok(Math.abs(normal.length() - 1) < 1e-12);
      assert.ok(Math.abs(eye[1] - FACE.eyeY) < 1e-7);
      for (const kind of [2, 3, 4]) {
        const geometry = finGeometry(preset, kind, side);
        try {
          const positions = geometry.attributes.position;
          for (let i = 0; i < 49; i++) {
            const point = new THREE.Vector3().fromBufferAttribute(positions, i);
            const root = new THREE.Vector3(...finAttachment(preset, kind, side, i / 48));
            assert.ok(point.distanceTo(root) < .027, 'fleshy base stays embedded in the body');
            assert.ok(Math.abs(geometry.attributes.finAnchor.getX(i) - root.x) < 1e-7);
          }
          const start = new THREE.Vector3().fromBufferAttribute(positions, 0);
          const end = new THREE.Vector3().fromBufferAttribute(positions, 48);
          assert.ok(start.distanceTo(end) > .05, 'base spans a strip instead of a single pin');
          for (let i = 0; i < positions.count; i++) {
            const n = new THREE.Vector3().fromBufferAttribute(geometry.attributes.normal, i);
            assert.ok(n.toArray().every(Number.isFinite) && n.length() > .99);
          }
        } finally { geometry.dispose(); }
      }
    }
  });

  test(`${preset.id}: mouth has depth and an immobile attachment throughout breathing`, () => {
    const geometry = mouthGeometry(preset);
    try {
      const rest = geometry.attributes.position, opened = geometry.morphAttributes.position[0];
      for (let i = 0; i <= 64; i++) {
        const a = new THREE.Vector3().fromBufferAttribute(rest, i);
        const b = new THREE.Vector3().fromBufferAttribute(opened, i);
        assert.ok(a.distanceTo(b) < 1e-8, 'outer seam never opens during breathing');
        assert.ok(Math.abs(a.x - .92) < 1e-7);
      }
      geometry.computeBoundingBox();
      assert.ok(geometry.boundingBox.max.x - geometry.boundingBox.min.x > .05, 'recessed cavity replaces the flat disc');
      assert.ok(geometry.attributes.oralDepth.getX(rest.count - 1) > .99);
      assert.ok(geometry.morphAttributes.normal[0].array.every(Number.isFinite));
    } finally { geometry.dispose(); }
  });
}
