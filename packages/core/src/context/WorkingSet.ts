/**
 * REQ-009, REQ-011: Working set of file paths. Max 20 files per agent.
 */

const MAX_FILES = 20;

export class WorkingSet {
  private files: Set<string> = new Set();

  constructor(files: string[] = []) {
    for (const p of files.slice(0, MAX_FILES)) {
      this.files.add(p);
    }
  }

  add(path: string): void {
    if (this.files.size >= MAX_FILES) return;
    this.files.add(path);
  }

  remove(path: string): void {
    this.files.delete(path);
  }

  has(path: string): boolean {
    return this.files.has(path);
  }

  list(): string[] {
    return Array.from(this.files);
  }

  get size(): number {
    return this.files.size;
  }
}
