const STORAGE_KEY = 'aquarium.easterEgg';

// This setting grants local use only; it never creates purchase transactions.
export function createEasterEgg(storage) {
  let revealed = false, enabled = false, taps = 0, lastTap = -Infinity;
  try {
    storage ??= globalThis.localStorage;
    const saved = JSON.parse(storage?.getItem(STORAGE_KEY) || 'null');
    revealed = saved?.revealed === true;
    enabled = revealed && saved?.enabled === true;
  } catch { /* Start off when local settings cannot be read. */ }

  function save(nextRevealed, nextEnabled) {
    try {
      if (!storage) return false;
      storage.setItem(STORAGE_KEY, JSON.stringify({
        revealed: nextRevealed, enabled: nextEnabled,
      }));
      revealed = nextRevealed;
      enabled = nextEnabled;
      return true;
    } catch { return false; }
  }

  return {
    get revealed() { return revealed; },
    get enabled() { return enabled; },
    resetTaps() { taps = 0; lastTap = -Infinity; },
    tap(now) {
      taps = now - lastTap < 1000 ? taps + 1 : 1;
      lastTap = now;
      if (taps < 3) return null;
      taps = 0;
      return revealed || save(true, false);
    },
    setEnabled(value) {
      return revealed && save(true, value === true);
    },
  };
}
