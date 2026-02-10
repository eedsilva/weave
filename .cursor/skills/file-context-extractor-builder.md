# ./.cursor/skills/file-context-extractor-builder.md

# Skill: File Context Extractor Builder (TS/JS)

## When to use
When implementing REQ-006 file context rules and extraction.

## Prompt (paste into Cursor chat)
You are building Weave’s file context extractor for TS/JS.

Constraints:
- No LLM summaries for code files.
- Prefer AST (treesitter or TypeScript compiler API) over regex.
- Caps: max 20 files per agent; max 100 lines per extracted section; large files >500 lines get signatures/exports/types only.

Deliver:
1) Recommended parser approach for TS/JS:
   - TypeScript compiler API vs tree-sitter
   - why
2) Extraction outputs:
   - exports
   - public function/class signatures
   - types/interfaces
   - TODO/comments (preserve)
3) Chunking strategy by symbol boundaries
4) Test plan with tricky cases (decorators, nested exports, default exports, re-exports)
5) Minimal API surface in code (types + function signatures)

Keep it implementable this week.
