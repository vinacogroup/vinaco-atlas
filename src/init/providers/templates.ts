export const CURSOR_RULE_FILE = '.cursor/rules/code-atlas-workflow.mdc';
export const OPENCODE_RULE_FILE = '.opencode/rules/code-atlas-workflow.md';

export function cursorRuleTemplate() {
  return `---
alwaysApply: true
description: CodeAtlas workflow guardrails for feature/refactor/debug tasks
globs: *.ts,*.tsx,*.js,*.jsx
---
# CodeAtlas Workflow (Required)

Before implementing code changes, use CodeAtlas MCP tools to gather architecture context.

## For feature requests (add/implement/create)
1. Call \`auto_context\` with a stable \`sessionId\`
2. Call \`query\` for existing implementation patterns
3. Call \`context\` on primary symbols
4. Call \`impact\` before editing critical modules

## For refactor/rename requests
1. Call \`query\` and \`context\` to collect references
2. Call \`impact\` to estimate blast radius
3. If renaming, call \`rename\` tool before broad edits

## For debugging requests
1. Call \`auto_context\` with focus on error/symptom
2. Call \`query\` and \`context\` for failing flow
3. Call \`impact\` before patching shared modules

## Notes
- Prefer absolute repo paths when indexing.
- Re-run \`code-atlas analyze\` after major repository changes.
`;
}

export function opencodeRuleTemplate() {
  return `# CodeAtlas Workflow (Required)

Before implementing code changes, use CodeAtlas MCP tools to gather architecture context.

## Feature requests (add/implement/create)
1. Call \`auto_context\` with a stable \`sessionId\`
2. Call \`query\` for existing implementation patterns
3. Call \`context\` on primary symbols
4. Call \`impact\` before editing critical modules

## Refactor/rename requests
1. Call \`query\` and \`context\` to collect references
2. Call \`impact\` to estimate blast radius
3. If renaming, call \`rename\` before broad edits

## Debugging requests
1. Call \`auto_context\` with focus on error/symptom
2. Call \`query\` and \`context\` for failing flow
3. Call \`impact\` before patching shared modules

## Notes
- Prefer absolute repo paths when indexing.
- Re-run \`code-atlas analyze\` after major repository changes.
`;
}
