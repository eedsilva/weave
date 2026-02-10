/**
 * REQ-018: Advisory file locks. Local storage with pid + ttl; stale locks cleaned on weave start.
 */

export interface LockEntry {
  path: string;
  pid: number;
  ttlSeconds: number;
  createdAt: string; // ISO
}

export interface AdvisoryLockStoreOptions {
  /** Resolve path to canonical form for key. */
  resolvePath?: (path: string) => string;
}

/** In-memory lock store; persist to disk via load/save. */
export class AdvisoryLockStore {
  private locks: Map<string, LockEntry> = new Map();
  private resolvePath: (path: string) => string;

  constructor(options: AdvisoryLockStoreOptions = {}) {
    this.resolvePath = options.resolvePath ?? ((p) => p);
  }

  /** Remove stale entries: process dead or past createdAt + ttl. */
  cleanStale(): void {
    const now = Date.now();
    for (const [key, entry] of this.locks.entries()) {
      const createdAt = new Date(entry.createdAt).getTime();
      const expired = now > createdAt + entry.ttlSeconds * 1000;
      const processDead = !this.isProcessAlive(entry.pid);
      if (expired || processDead) {
        this.locks.delete(key);
      }
    }
  }

  private isProcessAlive(pid: number): boolean {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  }

  acquire(path: string, ttlSeconds: number): boolean {
    this.cleanStale();
    const key = this.resolvePath(path);
    if (this.locks.has(key)) return false;
    this.locks.set(key, {
      path: key,
      pid: process.pid,
      ttlSeconds,
      createdAt: new Date().toISOString(),
    });
    return true;
  }

  release(path: string): boolean {
    const key = this.resolvePath(path);
    return this.locks.delete(key);
  }

  has(path: string): boolean {
    this.cleanStale();
    return this.locks.has(this.resolvePath(path));
  }

  getAll(): LockEntry[] {
    this.cleanStale();
    return Array.from(this.locks.values());
  }

  /** Load all entries (call cleanStale() after to remove expired/dead). */
  loadFrom(entries: LockEntry[]): void {
    this.locks.clear();
    for (const e of entries) {
      this.locks.set(this.resolvePath(e.path), { ...e });
    }
  }

  serialize(): LockEntry[] {
    return Array.from(this.locks.values()).map((e) => ({ ...e }));
  }
}
