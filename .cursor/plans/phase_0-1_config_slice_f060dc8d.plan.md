---
name: Phase 0-1 Config Slice
overview: "Set up the pnpm monorepo scaffold (Phase 0) and implement the first vertical slice: YAML config loading + Zod validation (Phase 1 entry point). Everything else in the system depends on config."
todos:
  - id: phase0-scaffold
    content: "Create monorepo scaffold: root package.json, pnpm-workspace.yaml, tsconfig.base.json, vitest.config.ts, eslint.config.js, .prettierrc, .gitignore"
    status: completed
  - id: stub-packages
    content: Create stub packages (cli, core, providers, memory, permissions, storage) with package.json + tsconfig.json + empty src/index.ts
    status: completed
  - id: config-schema
    content: Implement packages/config/src/schema.ts with Zod schemas for WeaveConfig, TeamConfig, AgentConfig, ProviderConfig, PermissionConfig, SessionConfig
    status: completed
  - id: config-defaults
    content: Implement packages/config/src/defaults.ts with safe permission defaults (all off, git read_only)
    status: completed
  - id: config-errors
    content: "Implement packages/config/src/errors.ts with WeaveConfigError class supporting multi-issue reporting: issues array + pretty toString()"
    status: completed
  - id: config-loader
    content: "Implement packages/config/src/loader.ts: loadConfig(path) -> LoadConfigResult { config, warnings } with YAML parsing + Zod validation + provider map normalization"
    status: completed
  - id: core-types
    content: Implement packages/core/src/types.ts with shared domain types (AgentStatus, TaskStatus enums)
    status: completed
  - id: test-fixtures
    content: "Create YAML test fixtures: valid-team.yaml, valid-minimal.yaml, invalid-missing-agent-id.yaml, invalid-too-many-agents.yaml, invalid-bad-provider.yaml, invalid-duplicate-provider-id.yaml, invalid-agent-prompt-both.yaml, invalid-agent-prompt-neither.yaml, valid-soft-cap-warning.yaml"
    status: completed
  - id: tests-schema
    content: "Write schema.test.ts: validation of all required fields, defaults, constraints, edge cases"
    status: completed
  - id: tests-loader
    content: "Write loader.test.ts: file loading, YAML parse errors, schema errors, path resolution"
    status: completed
  - id: verify-build
    content: Verify pnpm install + build + test + lint all pass cleanly
    status: completed
isProject: false
---

# Phase 0 Scaffold + First Vertical Slice: Config Loading

## 1. Initial Repository Structure (all planned packages)

This matches the architecture in [DEVELOPMENT_PLAN_v1.1.md](.docs/DEVELOPMENT_PLAN_v1.1.md) Section 2 and the defaults in [.cursor/rules.md](.cursor/rules.md):

```
weave/
  .docs/                          # (exists) specs
  .cursor/                        # (exists) rules + skills
  package.json                    # root workspace, "type": "module"
  pnpm-workspace.yaml             # workspace definition
  tsconfig.base.json              # shared TS config (strict, NodeNext)
  tsconfig.json                   # root project references file
  vitest.config.ts                # root Vitest config
  eslint.config.js                # flat ESLint config
  .prettierrc                     # Prettier config
  .gitignore                      # node_modules, dist, etc.
  packages/
    config/                       # YAML config loading + Zod validation
      package.json
      tsconfig.json               # composite: true
      src/
        index.ts                  # public API
        schema.ts                 # Zod schemas
        loader.ts                 # YAML read + validate
        defaults.ts               # safe defaults (REQ-015)
        errors.ts                 # typed config errors
        __tests__/
          schema.test.ts
          loader.test.ts
          fixtures/
            valid-team.yaml
            valid-minimal.yaml
            valid-soft-cap-warning.yaml
            invalid-missing-agent-id.yaml
            invalid-too-many-agents.yaml
            invalid-bad-provider.yaml
            invalid-duplicate-provider-id.yaml
            invalid-agent-prompt-both.yaml
            invalid-agent-prompt-neither.yaml
    core/                         # (stub) shared types + future runtime
      package.json
      tsconfig.json               # composite: true
      src/
        index.ts
        types.ts                  # shared domain types (AgentStatus, etc.)
    cli/                          # (stub only in this slice)
      package.json
      tsconfig.json               # composite: true
      src/
        index.ts
    providers/                    # (stub)
      package.json
      tsconfig.json               # composite: true
      src/
        index.ts
    memory/                       # (stub)
      package.json
      tsconfig.json               # composite: true
      src/
        index.ts
    permissions/                  # (stub)
      package.json
      tsconfig.json               # composite: true
      src/
        index.ts
    storage/                      # (stub)
      package.json
      tsconfig.json               # composite: true
      src/
        index.ts
```

Stub packages get `package.json` + `tsconfig.json` (`composite: true`) + empty `src/index.ts` so the workspace resolves cleanly. No code in stubs. No commander dependency in cli stub until Phase 2.

---

## 2. Build Strategy Decision (locked in now)

- ESM everywhere: all `package.json` files use `"type": "module"`
- TypeScript: `"module": "NodeNext"`, `"moduleResolution": "NodeNext"`
- Build: `tsc -b` with TS project references (`composite: true` per package)
- Root `tsconfig.json` has `"references"` array pointing to each package
- Each package `tsconfig.json` extends `../../tsconfig.base.json`
- No tsup/esbuild in this slice -- `tsc -b` is sufficient

---

## 3. First Vertical Slice: Config Loading + Validation

**Why config first (not message bus):** Every downstream module (agent lifecycle, message bus, permissions, providers) needs parsed, validated config to initialize. Config is the root dependency. The message bus needs to know agent IDs from config to route.

### 3a. Types to Define

All types derived from Zod schemas (single source of truth in `schema.ts`), exported as `z.infer<>`.

`**packages/config/src/schema.ts**` -- Zod schemas:

```typescript
// Permission config -- REQ-015
const PermissionSchema = z.object({
  shell: z.boolean().default(false),
  fs_write: z.boolean().default(false),
  fs_delete: z.boolean().default(false),
  git: z.enum(['none', 'read_only', 'full']).default('read_only'),
});

// Agent prompt: discriminated union -- exactly one of prompt or promptFile
// Modeled as union to prevent "both/neither" at the type level
const AgentPromptSchema = z.union([
  z.object({ prompt: z.string().min(1), promptFile: z.undefined().optional() }),
  z.object({ promptFile: z.string().min(1), prompt: z.undefined().optional() }),
]);

// Agent definition -- REQ-001
// Base fields intersected with prompt union
const AgentBaseSchema = z.object({
  id: z.string().min(1),
  provider: z.string().min(1),
  model: z.string().min(1),
  permissions: PermissionSchema.optional(),
  maxTurns: z.number().int().positive().optional(),
  tokenBudget: z.number().int().positive().optional(),
});
const AgentSchema = AgentBaseSchema.and(AgentPromptSchema);

// Provider -- REQ-002
const ProviderSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['openai_compatible', 'openai', 'anthropic']),
  baseUrl: z.string().url().optional(),
  apiKeyEnv: z.string().min(1),
});

// Session budgets -- REQ-023
const SessionSchema = z.object({
  maxTurns: z.number().int().positive().optional(),
  maxTokensPerMinute: z.number().int().positive().optional(),
});

// Team -- REQ-001 (hard cap 10 agents)
const TeamSchema = z.object({
  name: z.string().min(1),
  agents: z.array(AgentSchema).min(1).max(10),
});

// Root config
const WeaveConfigSchema = z.object({
  version: z.union([z.literal('1'), z.literal(1)]).transform(String),
  team: TeamSchema,
  providers: z.array(ProviderSchema).min(1),
  session: SessionSchema.optional(),
});
```

Refinements (applied via `.superRefine()` on WeaveConfigSchema):

- Agent IDs must be unique within team
- Provider IDs must be unique
- Each agent's `provider` field must reference a defined provider ID

**Key design decisions from review:**

1. **prompt/promptFile modeled as union**, not "both optional + refinement". This makes invalid states unrepresentable at the type level and eliminates refinement puzzles in tests.
2. `**version` accepts both `1` (number) and `'1'` (string)**, transforms to string. This handles the YAML `version: 1` edge case where parsers return a number.
3. **Soft cap (>4 agents) is NOT in Zod**. Zod does pass/fail. Warnings are returned separately by the loader (see 3c below).

`**packages/core/src/types.ts**` -- Shared domain enums:

```typescript
// REQ-005: Agent states
type AgentStatus = 'active' | 'waiting' | 'blocked' | 'blocked_on_user' | 'error';

// REQ-012: Task states
type TaskStatus = 'pending' | 'claimed' | 'in_progress' | 'blocked' | 'done' | 'failed';
```

### 3b. Error class: multi-issue reporting

`**packages/config/src/errors.ts**`

```typescript
interface ConfigIssue {
  path: (string | number)[];   // e.g. ['team', 'agents', 0, 'id']
  message: string;
  code?: string;               // e.g. 'duplicate_agent_id'
}

class WeaveConfigError extends Error {
  readonly filePath: string;
  readonly issues: ConfigIssue[];

  constructor(filePath: string, issues: ConfigIssue[]) { ... }

  // Pretty multi-line output for CLI:
  // weave.yaml: 3 validation errors
  //   team.agents[0].id: Required (missing_field)
  //   team.agents[1].provider: Unknown provider "foo" (invalid_reference)
  //   providers[0].id: Duplicate provider ID "openai" (duplicate_id)
  toString(): string { ... }
}
```

Maps directly from `ZodError.issues` -- all Zod issues are collected in one pass, not one-at-a-time.

### 3c. Loader return type: config + warnings

`**packages/config/src/loader.ts**`

```typescript
interface ConfigWarning {
  code: string;
  message: string;
}

interface LoadConfigResult {
  config: WeaveConfig;           // fully validated + defaults applied
  providersById: Map<string, ProviderConfig>;  // normalized for fast lookup
  warnings: ConfigWarning[];     // e.g. soft cap exceeded
}

// Throws WeaveConfigError on failure.
// Returns structured result with warnings on success.
function loadConfig(filePath: string): LoadConfigResult { ... }
```

Flow:

1. Read file (throws on missing/unreadable)
2. Parse YAML (throws on syntax error) -- uses `yaml` package defaults (safe schema)
3. Validate with Zod (collects ALL issues, throws WeaveConfigError with full list)
4. Post-validation: build `providersById` map, collect warnings (soft cap, etc.)
5. Resolve `promptFile` to absolute path (relative to config file dir) but do NOT read content -- that's a later phase concern
6. Return `{ config, providersById, warnings }`

### 3d. YAML edge case handling

- `yaml` package defaults are safe (no code execution, standard YAML 1.2)
- `on/off/yes/no` are NOT auto-coerced to booleans in YAML 1.2 (only `true/false`)
- Zod boolean schema rejects string `"false"` -- this is correct behavior
- `version: 1` (number from YAML) handled by accepting `z.union([z.literal('1'), z.literal(1)])` and transforming to string
- Tests will cover: `"false"` string vs `false` boolean, `version: 1` vs `version: "1"`

### 3e. Files to Create

- Root: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `tsconfig.json`, `vitest.config.ts`, `eslint.config.js`, `.prettierrc`, `.gitignore` -- Phase 0 scaffold
- `packages/config/src/schema.ts` -- Zod schemas (single source of truth for config shape)
- `packages/config/src/defaults.ts` -- Safe default values (all permissions off, git read_only)
- `packages/config/src/loader.ts` -- `loadConfig(path): LoadConfigResult` with warnings
- `packages/config/src/errors.ts` -- `WeaveConfigError` with multi-issue support
- `packages/config/src/index.ts` -- Re-exports public API
- `packages/config/src/__tests__/schema.test.ts` -- Schema validation unit tests
- `packages/config/src/__tests__/loader.test.ts` -- End-to-end load tests with YAML fixtures
- `packages/config/src/__tests__/fixtures/*.yaml` -- 9 fixture files (see below)
- `packages/core/src/types.ts` -- Shared domain types
- Stub packages (cli, providers, memory, permissions, storage) -- empty `src/index.ts` + package metadata only, NO dependencies

### 3f. Tests to Write

`**schema.test.ts**` (unit -- tests Zod schemas directly, no file I/O):

- Valid minimal config passes validation
- Valid full config (all optional fields) passes validation
- Missing required field `id` on agent produces error with path
- Missing required field `provider` on agent produces error with path
- Duplicate agent IDs rejected (all duplicates reported)
- Duplicate provider IDs rejected
- Agent referencing undefined provider ID rejected
- Agent with both `prompt` and `promptFile` rejected (union fails)
- Agent with neither `prompt` nor `promptFile` rejected (union fails)
- More than 10 agents rejected (hard cap)
- Permission defaults applied correctly (shell=false, fs_write=false, fs_delete=false, git=read_only)
- Invalid git permission value rejected
- Invalid provider type rejected
- Empty agents array rejected
- `version: 1` (number) accepted and coerced to `"1"`
- `version: "1"` (string) accepted
- `version: "2"` rejected
- Boolean field given string `"false"` is rejected

`**loader.test.ts**` (integration -- reads fixture files):

- Loads valid YAML fixture and returns `{ config, providersById, warnings }`
- `providersById` map is correctly populated
- Soft cap warning: 5 agents produces warning, config still loads
- Throws `WeaveConfigError` for malformed YAML (not valid YAML syntax)
- Throws `WeaveConfigError` for missing file
- Throws `WeaveConfigError` for file with valid YAML but invalid schema
- Error messages include file path
- Multiple validation errors reported in one throw (not one-at-a-time)
- `promptFile` paths are resolved to absolute paths relative to config file dir
- `promptFile` resolution does NOT attempt to read the file

### 3g. Test Fixtures

- `valid-team.yaml` -- 2 agents, 1 provider, all fields explicit
- `valid-minimal.yaml` -- 1 agent, 1 provider, bare minimum fields
- `valid-soft-cap-warning.yaml` -- 5 agents (triggers warning, not error)
- `invalid-missing-agent-id.yaml` -- agent missing `id`
- `invalid-too-many-agents.yaml` -- 11 agents (hard cap)
- `invalid-bad-provider.yaml` -- agent references nonexistent provider
- `invalid-duplicate-provider-id.yaml` -- two providers with same `id`
- `invalid-agent-prompt-both.yaml` -- agent with both `prompt` and `promptFile`
- `invalid-agent-prompt-neither.yaml` -- agent with neither

### 3h. Acceptance Criteria

1. `pnpm install` succeeds with zero errors in a clean clone
2. `pnpm build` (`tsc -b`) succeeds across all packages (including stubs)
3. `pnpm test` runs and all config tests pass
4. `pnpm lint` passes with zero errors
5. Valid `weave.yaml` loads into a fully-typed `WeaveConfig` object with defaults applied
6. Invalid configs produce actionable errors that name the exact field and what's wrong
7. **Multiple validation errors reported in one run** (not fix-one-rerun-fix-one)
8. Safe defaults enforced: omitted `permissions` resolves to `{ shell: false, fs_write: false, fs_delete: false, git: 'read_only' }` (REQ-015)
9. Hard cap enforced: configs with >10 agents are rejected (REQ-001)
10. Soft cap: >4 agents returns a warning in `LoadConfigResult.warnings`, not an error
11. **Provider IDs uniqueness enforced**
12. `**providersById` map available** for fast lookup by downstream consumers
13. `promptFile` resolved to absolute path but NOT read (deferred)
14. No runtime dependencies outside: `zod`, `yaml` (npm `yaml` package)
15. Stub packages have zero runtime dependencies (no commander until Phase 2)
16. Zero implicit execution: config loader reads files only, never executes anything
17. All packages are ESM (`"type": "module"`) with `tsc -b` project references

### 3i. Dependencies

- **zod** -- schema validation (per rules.md)
- **yaml** -- YAML parsing (npm `yaml` package, YAML 1.2 compliant)
- **vitest** -- testing (dev)
- **typescript** -- (dev)
- **eslint + prettier** -- (dev)

Note: `pino` deferred to when we actually emit logs (likely Phase 1 message bus or Phase 2 CLI). Config loader does not need structured logging -- it throws errors.

---

## 4. What This Slice Does NOT Include

Explicitly out of scope for this slice (will be next slices in Phase 1):

- Message bus / routing parser
- Agent lifecycle / status tracking
- Provider adapters
- CLI commands (beyond stub)
- Permission enforcement at runtime
- TOOL_REQUEST parsing
- File locking
- Token budgeting
- Reading `promptFile` content (loader resolves path only)
- pino logging (no log output needed from config loader)
- commander dependency (deferred to Phase 2)

---

## 5. Sequencing Within This Slice

```mermaid
graph TD
    A["Phase 0: Monorepo scaffold + ESM + tsc -b"] --> B[Stub all packages]
    B --> C["config/schema.ts: Zod schemas with union prompt modeling"]
    C --> D["config/defaults.ts: safe defaults"]
    D --> E["config/errors.ts: WeaveConfigError with multi-issue"]
    E --> F["config/loader.ts: loadConfig -> LoadConfigResult"]
    F --> G["Test fixtures: 9 YAML files"]
    G --> H["schema.test.ts + loader.test.ts"]
    H --> I["core/types.ts: shared domain types"]
    I --> J["Verify: pnpm install + build + test + lint"]
```



