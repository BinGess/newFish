const key = 'aquarium.residents.v1';
const starters = ['ryukin', 'vermilion', 'ink'];
export const tankCapacity = 6;

// Resident numbers belong to the tank, not the renderer's temporary models.
export class FishRoster {
  constructor(knownSpecies, onSaveError, storage) {
    this.onSaveError = onSaveError;
    this.members = starters.map((species, i) => ({ id: i + 1, species }));
    try {
      this.storage = storage ?? globalThis.localStorage;
      const saved = JSON.parse(this.storage?.getItem(key) ?? 'null');
      const seen = new Set();
      if (Array.isArray(saved) && saved.length <= tankCapacity && saved.every(f =>
        f && Number.isSafeInteger(f.id) && f.id > 0 && !seen.has(f.id) &&
        seen.add(f.id) && knownSpecies.includes(f.species))) this.members = saved;
    } catch { /* Unavailable storage or an incompatible save: use the starter tank. */ }
    this.next = Math.max(0, ...this.members.map(f => f.id)) + 1;
  }

  save() {
    try { this.storage.setItem(key, JSON.stringify(this.members)); }
    catch { this.onSaveError?.(); }
  }

  add(species) {
    const id = this.next++;
    this.members.push({ id, species });
    this.save();
    return id;
  }

  forget(id) {
    this.members = this.members.filter(f => f.id !== id);
    this.save();
  }
}
