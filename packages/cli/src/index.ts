#!/usr/bin/env node
import { program } from "commander";
import { resolve } from "node:path";
import { runInit } from "./commands/init.js";
import { runValidate } from "./commands/validate.js";
import { runStart } from "./commands/start.js";
import { runStop } from "./commands/stop.js";
import { runStatus } from "./commands/status.js";
import { runAudit } from "./commands/audit.js";
import { runAllow } from "./commands/allow.js";
import { runInvalidateSummary, runResummarize } from "./commands/summary.js";
import { runUnlock } from "./commands/unlock.js";
import { runEscalate } from "./commands/escalate.js";
import { runCompleteTask } from "./commands/complete-task.js";

const cwd = process.cwd();

program
  .name("weave")
  .description("Weave multi-agent CLI")
  .version("0.0.1");

program
  .command("init")
  .description("Create a minimal weave.yaml if missing")
  .option("-c, --config <path>", "Config file path", "weave.yaml")
  .option("-t, --template <name>", "Template: minimal, pair, fullstack-dev", "minimal")
  .action(async (opts: { config: string; template: string }) => {
    const { TEMPLATES } = await import("./commands/init.js");
    const t = opts.template?.toLowerCase() ?? "minimal";
    const template = TEMPLATES.includes(t as (typeof TEMPLATES)[number]) ? (t as (typeof TEMPLATES)[number]) : "minimal";
    await runInit(resolve(cwd, opts.config), template);
  });

program
  .command("validate")
  .description("Validate weave config")
  .option("-c, --config <path>", "Config file path", "weave.yaml")
  .action(async (opts: { config: string }) => {
    await runValidate(resolve(cwd, opts.config));
  });

program
  .command("start")
  .description("Start the agent loop")
  .option("-c, --config <path>", "Config file path", "weave.yaml")
  .option("--allow <permission>", "Grant permission for this run (REQ-015); repeat for multiple (shell, fs_write, fs_delete, git)", (v: string, prev: string[] | undefined) => [...(prev ?? []), v])
  .action(async (opts: { config: string; allow?: string[] }) => {
    await runStart(cwd, resolve(cwd, opts.config), opts.allow ?? []);
  });

program
  .command("stop")
  .description("Stop and clear state")
  .action(async () => {
    await runStop(cwd);
  });

program
  .command("status")
  .description("Show agent status table")
  .option("-c, --config <path>", "Config file path", "weave.yaml")
  .action(async (opts: { config: string }) => {
    await runStatus(cwd, resolve(cwd, opts.config));
  });

program
  .command("audit")
  .description("Print tool audit trail (REQ-021)")
  .option("-f, --file <path>", "Audit file path", ".weave/audit.ndjson")
  .option("--json", "Output raw NDJSON lines")
  .action(async (opts: { file: string; json: boolean }) => {
    await runAudit(cwd, opts.file, opts.json ?? false);
  });

program
  .command("allow")
  .description("Approve pending tool request and execute (then run 'weave start' to continue)")
  .option("-c, --config <path>", "Config file path", "weave.yaml")
  .option("-a, --agent <id>", "Agent ID (default: first with pending request)")
  .action(async (opts: { config: string; agent?: string }) => {
    await runAllow(cwd, resolve(cwd, opts.config), opts.agent);
  });

program
  .command("invalidate-summary")
  .description("Mark agent summary invalid (REQ-008); omit --agent for all agents")
  .option("-c, --config <path>", "Config file path", "weave.yaml")
  .option("-a, --agent <id>", "Agent ID")
  .action(async (opts: { config: string; agent?: string }) => {
    await runInvalidateSummary(cwd, resolve(cwd, opts.config), opts.agent);
  });

program
  .command("resummarize")
  .description("Invalidate and request summary regeneration on next run")
  .option("-c, --config <path>", "Config file path", "weave.yaml")
  .option("-a, --agent <id>", "Agent ID")
  .action(async (opts: { config: string; agent?: string }) => {
    await runResummarize(cwd, resolve(cwd, opts.config), opts.agent);
  });

program
  .command("unlock <file>")
  .description("Remove advisory lock for a file (REQ-018)")
  .action(async (file: string) => {
    await runUnlock(cwd, file);
  });

program
  .command("escalate")
  .description("Escalate an agent to another provider/model (REQ-019); applies on next weave start")
  .option("-c, --config <path>", "Config file path", "weave.yaml")
  .requiredOption("-a, --agent <id>", "Agent ID")
  .requiredOption("-p, --provider <id>", "Provider ID")
  .requiredOption("-m, --model <name>", "Model name")
  .option("-t, --turns <n>", "Max turns for this escalation", "10")
  .action(async (opts: { config: string; agent: string; provider: string; model: string; turns: string }) => {
    const turns = parseInt(opts.turns, 10);
    await runEscalate(cwd, resolve(cwd, opts.config), opts.agent, opts.provider, opts.model, Number.isFinite(turns) ? turns : undefined);
  });

program
  .command("complete-task <taskId>")
  .description("Run quality gates for a task and mark done if they pass (REQ-013)")
  .option("-c, --config <path>", "Config file path", "weave.yaml")
  .action(async (taskId: string, opts: { config: string }) => {
    await runCompleteTask(cwd, resolve(cwd, opts.config), taskId);
  });

program.parse();
