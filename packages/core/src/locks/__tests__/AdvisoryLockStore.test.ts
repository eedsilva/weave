import { describe, it, expect } from "vitest";
import { AdvisoryLockStore } from "../AdvisoryLockStore.js";

describe("AdvisoryLockStore", () => {
  it("acquire returns true for new path and false when already held", () => {
    const store = new AdvisoryLockStore();
    expect(store.acquire("/foo", 60)).toBe(true);
    expect(store.acquire("/foo", 60)).toBe(false);
    expect(store.has("/foo")).toBe(true);
  });

  it("release removes lock and returns true; returns false when not held", () => {
    const store = new AdvisoryLockStore();
    store.acquire("/foo", 60);
    expect(store.release("/foo")).toBe(true);
    expect(store.has("/foo")).toBe(false);
    expect(store.release("/foo")).toBe(false);
  });

  it("resolvePath normalizes paths when provided", () => {
    const store = new AdvisoryLockStore({
      resolvePath: (p) => p.replace(/\/+/g, "/").replace(/\/$/, "") || "/",
    });
    store.acquire("/a/b/", 60);
    expect(store.has("/a/b")).toBe(true);
    expect(store.has("/a/b/")).toBe(true);
    expect(store.release("/a/b")).toBe(true);
  });

  it("serialize returns all current lock entries", () => {
    const store = new AdvisoryLockStore();
    store.acquire("/f1", 30);
    store.acquire("/f2", 60);
    const entries = store.serialize();
    expect(entries).toHaveLength(2);
    expect(entries.every((e) => e.path && e.pid > 0 && e.ttlSeconds > 0 && e.createdAt)).toBe(true);
  });

  it("loadFrom replaces internal state", () => {
    const store = new AdvisoryLockStore();
    store.acquire("/local", 60);
    store.loadFrom([
      { path: "/loaded", pid: process.pid, ttlSeconds: 120, createdAt: new Date().toISOString() },
    ]);
    expect(store.has("/local")).toBe(false);
    expect(store.getAll()).toHaveLength(1);
    expect(store.getAll()[0].path).toBe("/loaded");
  });

  it("cleanStale removes expired locks by time", () => {
    const store = new AdvisoryLockStore({ resolvePath: (p) => p });
    const oldTime = new Date(Date.now() - 120_000).toISOString();
    store.loadFrom([
      { path: "/expired", pid: process.pid, ttlSeconds: 60, createdAt: oldTime },
    ]);
    store.cleanStale();
    expect(store.getAll()).toHaveLength(0);
  });

  it("cleanStale removes locks for dead PIDs", () => {
    const store = new AdvisoryLockStore({ resolvePath: (p) => p });
    const deadPid = 99999999;
    store.loadFrom([
      { path: "/dead", pid: deadPid, ttlSeconds: 3600, createdAt: new Date().toISOString() },
    ]);
    store.cleanStale();
    expect(store.getAll()).toHaveLength(0);
  });

  it("getAll returns entries after cleanStale", () => {
    const store = new AdvisoryLockStore();
    store.acquire("/alive", 60);
    const entries = store.getAll();
    expect(entries).toHaveLength(1);
    expect(entries[0].path).toBe("/alive");
  });
});
