// Models are private until acquired: warming never changes the live tank.
// Keep a small cache and serialize GPU work on the tank's own renderer.
const idle = () => new Promise(resolve => {
  if (globalThis.requestIdleCallback) requestIdleCallback(resolve, { timeout: 250 });
  else setTimeout(resolve, 30);
});

export class PreparedFishPool {
  constructor({ create, warm, limit = 2, yieldTask = idle }) {
    this.create = create;
    this.warm = warm;
    this.limit = limit;
    this.yieldTask = yieldTask;
    this.entries = new Map();
    this.queue = Promise.resolve();
    this.disposed = false;
  }

  prepare(id) {
    if (this.disposed) return Promise.resolve(null);
    const existing = this.entries.get(id);
    if (existing) {
      this.entries.delete(id); this.entries.set(id, existing);
      return existing.promise;
    }
    const entry = { fish: null };
    this.entries.set(id, entry);
    const job = this.queue.then(async () => {
      await this.yieldTask();
      if (this.disposed) return null;
      const fish = this.create(id);
      try {
        await this.warm(fish);
        if (this.disposed) { fish.dispose(); return null; }
        entry.fish = fish;
        this.trim();
        return fish;
      } catch (error) {
        fish.dispose();
        this.entries.delete(id);
        throw error;
      }
    });
    entry.promise = job;
    this.queue = job.catch(() => {});
    return job;
  }

  trim() {
    let ready = [...this.entries.values()].filter(e => e.fish).length;
    for (const [id, entry] of this.entries) {
      if (ready <= this.limit) break;
      if (!entry.fish) continue;
      this.entries.delete(id); entry.fish.dispose(); ready--;
    }
  }

  take(id) {
    const entry = this.entries.get(id);
    if (!entry?.fish || this.disposed) return null;
    this.entries.delete(id);
    return entry.fish;
  }

  async acquire(id) {
    while (!this.disposed) {
      await this.prepare(id);
      const fish = this.take(id);
      if (fish) return fish;
    }
    return null;
  }

  dispose() {
    this.disposed = true;
    for (const entry of this.entries.values()) entry.fish?.dispose();
    this.entries.clear();
    return this.queue;
  }
}
