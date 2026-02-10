import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

export const TEMPLATES = ["minimal", "pair", "fullstack-dev"] as const;
export type TemplateName = (typeof TEMPLATES)[number];

const MINIMAL_WEAVE_YAML = `version: "1"
team:
  name: my-team
  agents:
    - id: agent1
      provider: openai
      model: gpt-4o-mini
      prompt: You are a helpful assistant.
providers:
  - id: openai
    type: openai
    apiKeyEnv: OPENAI_API_KEY
`;

const PAIR_WEAVE_YAML = `version: "1"
# Pair programming: driver writes, navigator reviews. Use @to(agentId): to message the other.
team:
  name: pair-team
  agents:
    - id: driver
      provider: openai
      model: gpt-4o-mini
      prompt: You are the driver. You write code and propose changes. Message the navigator with @to(navigator): when you want review or input.
      permissions:
        shell: false
        fs_write: false
        fs_delete: false
        git: read_only
    - id: navigator
      provider: openai
      model: gpt-4o-mini
      prompt: You are the navigator. You review the driver's work and give direction. Message the driver with @to(driver): to suggest changes or ask questions.
      permissions:
        shell: false
        fs_write: false
        fs_delete: false
        git: read_only
providers:
  - id: openai
    type: openai
    apiKeyEnv: OPENAI_API_KEY
`;

const FULLSTACK_DEV_WEAVE_YAML = `version: "1"
# Fullstack dev: frontend, backend, and coordinator. workingSet and tasks are optional.
team:
  name: fullstack-team
  agents:
    - id: frontend
      provider: openai
      model: gpt-4o-mini
      prompt: You focus on UI, client code, and frontend concerns. Coordinate with backend via @to(backend): or @to(coordinator):.
      workingSet: []
    - id: backend
      provider: openai
      model: gpt-4o-mini
      prompt: You focus on APIs, data, and server logic. Coordinate with frontend via @to(frontend): or @to(coordinator):.
      workingSet: []
    - id: coordinator
      provider: openai
      model: gpt-4o-mini
      prompt: You coordinate frontend and backend. Summarize decisions and delegate with @to(frontend): or @to(backend):.
      workingSet: []
providers:
  - id: openai
    type: openai
    apiKeyEnv: OPENAI_API_KEY
session:
  maxTurns: 200
# Optional: task graph and quality gates (run weave complete-task <id> to mark done after gates pass)
tasks:
  - id: implement-feature
    title: Implement feature end-to-end
    deps: []
    outputs: []
    gates:
      - type: shell_command
        command: "echo 'Add real checks here'"
`;

function getTemplateYaml(template: TemplateName): string {
  switch (template) {
    case "minimal":
      return MINIMAL_WEAVE_YAML;
    case "pair":
      return PAIR_WEAVE_YAML;
    case "fullstack-dev":
      return FULLSTACK_DEV_WEAVE_YAML;
    default:
      return MINIMAL_WEAVE_YAML;
  }
}

export async function runInit(configPath: string, template: TemplateName = "minimal"): Promise<void> {
  const fullPath = resolve(configPath);
  const { access } = await import("node:fs/promises");
  try {
    await access(fullPath);
    console.log(`Config already exists: ${fullPath}`);
  } catch {
    const yaml = getTemplateYaml(template);
    await writeFile(fullPath, yaml, "utf-8");
    console.log(`Created ${fullPath} (template: ${template})`);
  }
}
