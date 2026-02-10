# Weave

A local-first, model-agnostic CLI for orchestrating teams of AI agents on software development tasks. Agents have isolated context, permissions, and memory; they coordinate via explicit message passing, task dependencies, and quality gates.

## Prerequisites

- **Node.js** (v18+) and **pnpm**
- **API keys** in environment variables (e.g. `OPENAI_API_KEY` for OpenAI). Keys are never read from config or logs.

## Quick start

1. **Install** (from repo): `pnpm install && pnpm run build`
2. **Optional — use globally:** From the repo root run `pnpm run build`, then `cd packages/cli && pnpm link --global`. The `weave` command will be on your PATH. If linking fails, run `pnpm setup` so the global bin directory exists and is in your PATH.
3. **Create config**: `weave init` or `weave init --template pair` / `weave init --template fullstack-dev`
4. **Set provider key**: `export OPENAI_API_KEY=your-key`
5. **Validate**: `weave validate`
6. **Run**: `weave start`

Use `weave status` to see agent state, and `weave allow` when an agent is blocked on tool approval.

## Documentation

- [Config reference](.docs/CONFIG_REFERENCE.md) — `weave.yaml` structure: team, providers, session, tasks, permissions
- [Commands](.docs/COMMANDS.md) — All CLI commands and main options
- [Requirements](.docs/REQUIREMENTS_v1.1.md) — v1.0 requirements and design
- [Development plan](.docs/DEVELOPMENT_PLAN_v1.1.md) — Phases and roadmap

## License

See repository license.
