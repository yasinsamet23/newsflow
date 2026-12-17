import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * A simple file-based data store that needs no external database.
 * - Writes are queued (no data loss under concurrent requests).
 * - Data is written to a temp file and then renamed (atomic write).
 * - With ':memory:' nothing is written to disk (used by tests).
 * Thanks to the repository layer, moving to MongoDB/PostgreSQL later is easy.
 */
export class JsonStore {
  #data;
  #queue = Promise.resolve();

  constructor(filePath, defaults) {
    this.filePath = filePath;
    this.defaults = defaults;
  }

  get inMemory() {
    return this.filePath === ':memory:';
  }

  async init() {
    if (this.inMemory) {
      this.#data = structuredClone(this.defaults);
      return;
    }
    try {
      this.#data = JSON.parse(await fs.readFile(this.filePath, 'utf8'));
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      this.#data = structuredClone(this.defaults);
      await this.#persist();
    }
  }

  /** Returns the live data (not a copy) for read-only access; do not mutate it. */
  read() {
    return this.#data;
  }

  update(mutator) {
    const run = async () => {
      const result = mutator(this.#data);
      await this.#persist();
      return result;
    };
    const next = this.#queue.then(run, run);
    this.#queue = next.catch(() => {});
    return next;
  }

  async #persist() {
    if (this.inMemory) return;
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(this.#data, null, 2), 'utf8');
    await fs.rename(tmp, this.filePath);
  }
}
