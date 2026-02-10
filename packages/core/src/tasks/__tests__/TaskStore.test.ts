import { describe, it, expect } from "vitest";
import { TaskStore } from "../TaskStore.js";

describe("TaskStore", () => {
  it("getClaimable returns only pending tasks with deps satisfied", () => {
    const store = new TaskStore([
      { id: "a", title: "A", deps: [], outputs: [], gates: [] },
      { id: "b", title: "B", deps: ["a"], outputs: [], gates: [] },
    ]);
    const claimable = store.getClaimable("agent1");
    expect(claimable).toHaveLength(1);
    expect(claimable[0].id).toBe("a");
  });

  it("claim sets owner and in_progress; second claim fails", () => {
    const store = new TaskStore([{ id: "a", title: "A", deps: [], outputs: [], gates: [] }]);
    expect(store.claim("a", "agent1")).toBe(true);
    expect(store.getById("a")?.owner).toBe("agent1");
    expect(store.getById("a")?.status).toBe("in_progress");
    expect(store.claim("a", "agent2")).toBe(false);
  });

  it("getClaimable excludes task when dep not done", () => {
    const store = new TaskStore([
      { id: "a", title: "A", deps: [], outputs: [], gates: [] },
      { id: "b", title: "B", deps: ["a"], outputs: [], gates: [] },
    ]);
    const claimable1 = store.getClaimable("agent1");
    expect(claimable1.map((t) => t.id)).toEqual(["a"]);
    store.claim("a", "agent1");
    store.setStatus("a", "done");
    const claimable2 = store.getClaimable("agent2");
    expect(claimable2.map((t) => t.id)).toEqual(["b"]);
  });

  it("getById returns undefined for unknown task", () => {
    const store = new TaskStore([{ id: "a", title: "A", deps: [], outputs: [], gates: [] }]);
    expect(store.getById("b")).toBeUndefined();
  });

  it("setStatus updates only existing task", () => {
    const store = new TaskStore([{ id: "a", title: "A", deps: [], outputs: [], gates: [] }]);
    store.claim("a", "agent1");
    store.setStatus("a", "done");
    expect(store.getById("a")?.status).toBe("done");
    store.setStatus("b", "done");
    expect(store.getById("b")).toBeUndefined();
  });

  it("getDependents returns tasks that depend on given task", () => {
    const store = new TaskStore([
      { id: "a", title: "A", deps: [], outputs: [], gates: [] },
      { id: "b", title: "B", deps: ["a"], outputs: [], gates: [] },
      { id: "c", title: "C", deps: ["a"], outputs: [], gates: [] },
      { id: "d", title: "D", deps: ["b"], outputs: [], gates: [] },
    ]);
    const depsA = store.getDependents("a");
    expect(depsA.map((t) => t.id).sort()).toEqual(["b", "c"]);
    expect(store.getDependents("b").map((t) => t.id)).toEqual(["d"]);
    expect(store.getDependents("x")).toEqual([]);
  });

  it("getCurrentTaskForAgent returns in_progress or blocked task owned by agent", () => {
    const store = new TaskStore([
      { id: "a", title: "A", deps: [], outputs: [], gates: [] },
      { id: "b", title: "B", deps: [], outputs: [], gates: [] },
    ]);
    expect(store.getCurrentTaskForAgent("agent1")).toBeUndefined();
    store.claim("a", "agent1");
    expect(store.getCurrentTaskForAgent("agent1")?.id).toBe("a");
    store.setStatus("a", "blocked");
    expect(store.getCurrentTaskForAgent("agent1")?.id).toBe("a");
    store.setStatus("a", "done");
    expect(store.getCurrentTaskForAgent("agent1")).toBeUndefined();
  });

  it("serialize returns copy of all tasks", () => {
    const store = new TaskStore([
      { id: "a", title: "A", deps: [], outputs: [], gates: [] },
    ]);
    store.claim("a", "agent1");
    const serialized = store.serialize();
    expect(serialized).toHaveLength(1);
    expect(serialized[0]).toEqual(store.getById("a"));
    expect(serialized[0]).not.toBe(store.getById("a"));
  });

  it("loadFrom replaces all tasks and preserves owner/status", () => {
    const store = new TaskStore([
      { id: "a", title: "A", deps: [], outputs: [], gates: [] },
    ]);
    store.loadFrom([
      {
        id: "x",
        title: "X",
        status: "in_progress",
        owner: "agent1",
        deps: [],
        outputs: [],
        gates: [],
      },
    ]);
    expect(store.getAll()).toHaveLength(1);
    expect(store.getById("a")).toBeUndefined();
    expect(store.getById("x")?.owner).toBe("agent1");
    expect(store.getById("x")?.status).toBe("in_progress");
  });

  it("claim returns false when task already has owner or wrong status", () => {
    const store = new TaskStore([
      { id: "a", title: "A", deps: [], outputs: [], gates: [] },
    ]);
    store.claim("a", "agent1");
    expect(store.claim("a", "agent2")).toBe(false);
    store.setStatus("a", "done");
    expect(store.claim("a", "agent2")).toBe(false);
  });
});
