import { describe, it, expect, vi } from "vitest";
import { runQualityGates, validateApprovalGraph } from "../gates.js";
import type { Task } from "../types.js";

describe("runQualityGates", () => {
  it("returns passed when no gates", async () => {
    const task: Task = {
      id: "t1",
      title: "T1",
      status: "in_progress",
      deps: [],
      outputs: [],
      gates: [],
    };
    const runShellCommand = vi.fn();
    const hasApprovalFor = vi.fn();
    const result = await runQualityGates(task, {
      runShellCommand,
      hasApprovalFor,
      cwd: "/tmp",
    });
    expect(result.passed).toBe(true);
    expect(result.feedback).toBeUndefined();
    expect(runShellCommand).not.toHaveBeenCalled();
  });

  it("passes when shell_command exits 0", async () => {
    const task: Task = {
      id: "t1",
      title: "T1",
      status: "in_progress",
      deps: [],
      outputs: [],
      gates: [{ type: "shell_command", command: "echo ok" }],
    };
    const result = await runQualityGates(task, {
      runShellCommand: async () => ({ stdout: "ok", stderr: "", exitCode: 0 }),
      hasApprovalFor: () => false,
      cwd: "/tmp",
    });
    expect(result.passed).toBe(true);
  });

  it("fails with feedback when shell_command exits non-zero", async () => {
    const task: Task = {
      id: "t1",
      title: "T1",
      status: "in_progress",
      deps: [],
      outputs: [],
      gates: [{ type: "shell_command", command: "exit 1" }],
    };
    const result = await runQualityGates(task, {
      runShellCommand: async () => ({ stdout: "", stderr: "error", exitCode: 1 }),
      hasApprovalFor: () => false,
      cwd: "/tmp",
    });
    expect(result.passed).toBe(false);
    expect(result.feedback).toContain("Gate shell_command failed");
    expect(result.feedback).toContain("error");
  });

  it("fails with feedback when approver is task owner (REQ-014)", async () => {
    const task: Task = {
      id: "t1",
      title: "T1",
      status: "in_progress",
      owner: "agent1",
      deps: [],
      outputs: [],
      gates: [{ type: "agent_approval", approverAgentId: "agent1" }],
    };
    const result = await runQualityGates(task, {
      runShellCommand: async () => ({ stdout: "", stderr: "", exitCode: 0 }),
      hasApprovalFor: () => true,
      cwd: "/tmp",
    });
    expect(result.passed).toBe(false);
    expect(result.feedback).toContain("Approver cannot be task owner");
  });

  it("returns pendingApproval when agent_approval not yet approved", async () => {
    const task: Task = {
      id: "t1",
      title: "T1",
      status: "in_progress",
      owner: "agent1",
      deps: [],
      outputs: [],
      gates: [{ type: "agent_approval", approverAgentId: "agent2" }],
    };
    const result = await runQualityGates(task, {
      runShellCommand: async () => ({ stdout: "", stderr: "", exitCode: 0 }),
      hasApprovalFor: () => false,
      cwd: "/tmp",
    });
    expect(result.passed).toBe(false);
    expect(result.pendingApproval).toEqual({ taskId: "t1", approverAgentId: "agent2" });
  });

  it("passes when agent_approval is approved", async () => {
    const task: Task = {
      id: "t1",
      title: "T1",
      status: "in_progress",
      owner: "agent1",
      deps: [],
      outputs: [],
      gates: [{ type: "agent_approval", approverAgentId: "agent2" }],
    };
    const result = await runQualityGates(task, {
      runShellCommand: async () => ({ stdout: "", stderr: "", exitCode: 0 }),
      hasApprovalFor: (tId, approver) => tId === "t1" && approver === "agent2",
      cwd: "/tmp",
    });
    expect(result.passed).toBe(true);
  });

  it("runs gates in order; fails on first failing gate", async () => {
    const task: Task = {
      id: "t1",
      title: "T1",
      status: "in_progress",
      deps: [],
      outputs: [],
      gates: [
        { type: "shell_command", command: "first" },
        { type: "shell_command", command: "second" },
      ],
    };
    const runShellCommand = vi.fn();
    runShellCommand.mockResolvedValueOnce({ stdout: "", stderr: "", exitCode: 1 });
    const result = await runQualityGates(task, {
      runShellCommand,
      hasApprovalFor: () => false,
      cwd: "/tmp",
    });
    expect(result.passed).toBe(false);
    expect(runShellCommand).toHaveBeenCalledTimes(1);
    expect(runShellCommand).toHaveBeenCalledWith("first", "/tmp");
  });
});

describe("validateApprovalGraph", () => {
  it("returns valid when no agent_approval gates", () => {
    const tasks: Task[] = [
      { id: "a", title: "A", status: "pending", deps: [], outputs: [], gates: [] },
    ];
    expect(validateApprovalGraph(tasks)).toEqual({ valid: true });
  });

  it("returns invalid when approver is task owner", () => {
    const tasks: Task[] = [
      {
        id: "a",
        title: "A",
        status: "pending",
        owner: "alice",
        deps: [],
        outputs: [],
        gates: [{ type: "agent_approval", approverAgentId: "alice" }],
      },
    ];
    const result = validateApprovalGraph(tasks);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("approver cannot be task owner");
  });

  it("returns invalid when cyclic approval dependency", () => {
    const tasks: Task[] = [
      {
        id: "a",
        title: "A",
        status: "in_progress",
        owner: "alice",
        deps: [],
        outputs: [],
        gates: [{ type: "agent_approval", approverAgentId: "bob" }],
      },
      {
        id: "b",
        title: "B",
        status: "in_progress",
        owner: "bob",
        deps: [],
        outputs: [],
        gates: [{ type: "agent_approval", approverAgentId: "alice" }],
      },
    ];
    const result = validateApprovalGraph(tasks);
    expect(result.valid).toBe(false);
    expect(result.error).toContain("Cyclic");
  });

  it("returns valid for acyclic approval graph", () => {
    const tasks: Task[] = [
      {
        id: "a",
        title: "A",
        status: "in_progress",
        owner: "alice",
        deps: [],
        outputs: [],
        gates: [{ type: "agent_approval", approverAgentId: "bob" }],
      },
      {
        id: "b",
        title: "B",
        status: "pending",
        deps: [],
        outputs: [],
        gates: [],
      },
    ];
    expect(validateApprovalGraph(tasks)).toEqual({ valid: true });
  });
});
