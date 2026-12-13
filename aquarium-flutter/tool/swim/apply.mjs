import { execFileSync } from 'node:child_process';
import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Work on the same disposable copy for both native bundles and motion tests.
export function applySwimming(stage) {
  const local = name => fileURLToPath(new URL(name, import.meta.url));
  copyFileSync(local('swim-passing.js'), resolve(stage, 'src/swim-passing.js'));
  execFileSync('patch', ['-F', '0', '-f', '-p0', '-i', local('swimming.patch')], {
    cwd: stage, stdio: 'inherit',
  });
}
