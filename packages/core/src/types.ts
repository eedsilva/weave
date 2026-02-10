// REQ-005: Agent states
export type AgentStatus =
  | "active"
  | "waiting"
  | "blocked"
  | "blocked_on_user"
  | "error";

// REQ-012: Task states
export type TaskStatus =
  | "pending"
  | "claimed"
  | "in_progress"
  | "blocked"
  | "done"
  | "failed";
