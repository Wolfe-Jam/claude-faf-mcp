<!-- faf:start -->
<!-- faf: claude-faf-mcp | TypeScript | mcp-stateless | Persistent project context for Claude — define once, never re-explain -->
<!-- faf: claim=project.faf | family=FAF -->

# AGENTS.md — claude-faf-mcp

Persistent project context for Claude — define once, never re-explain — TypeScript · type: mcp-stateless · v7.4.0

> Authored by faf — do not edit the managed block; refresh with `faf export --agents`. Hand-written content outside the managed block is preserved.

## Setup & build

```bash
npm run build    # build
npm run dev    # dev
```

## Run the tests

```bash
npm run test
npm run lint
```

## Before a release

`npm publish` runs `prepublishOnly` first:

```bash
npm run build && npm test && npm run check:engines
```

## CI

The repo's own commands each check runs on a change; everything else is in the workflow files.

`.github/workflows/ci.yml` (on push, pull_request, release, workflow_dispatch)

```bash
# job node-smoke · ubuntu-latest, macos-latest, windows-latest · node 22.x, 24.x
npm run build
# 2 other steps in the file
# job quality · ubuntu-latest
npm run check:engines
npm run lint
npm run type-check
# 2 other steps in the file
# job build · ubuntu-latest
npm run build
# 2 other steps in the file
# job performance · ubuntu-latest
npm run test:performance
# 1 other step in the file
```

Also: `.github/workflows/audit-fix.yml` (on schedule, workflow_dispatch) · `.github/workflows/claude-code-review.yml` (on pull_request) · `.github/workflows/claude.yml` (on issue_comment, pull_request_review_comment, issues, pull_request_review) · `.github/workflows/context7-refresh.yml` (on push, workflow_dispatch) · `.github/workflows/faf-cli-latest.yml` (on schedule, workflow_dispatch) · `.github/workflows/homebrew.yml` (on push, workflow_dispatch) · and 2 more in `.github/workflows/`.

## Where things live

- `package.json`
- `src/index.ts`
- `README.md`
- `tsconfig.json`
- `wrangler.toml`
- `vercel.json`

## Conventions

- TypeScript strict mode (tsconfig.json)
- Style enforced by ESLint — obey the configs

## Guardrails

- **Always OK:** read the tree · run the tests (`npm run test`) · build the project · `npm run lint`.
- **Ask first:** dependency installs, deletions, migrations, schema changes, publish/release.
- **Never:** force-push · push straight to `main` (branch and open a PR) · commit secrets.

## Definition of Done

Done when: `npm run lint` exits 0 · `npm run test` passes · changes committed with a conventional message.

## When stuck

Ask a clarifying question, propose a short plan, or open a draft PR with notes — do not push large speculative changes to `main`.

## Commit & PR

- Conventional Commits preferred (`feat:`, `fix:`, `chore:`, …).
- Branch off `main` and open a PR — never commit to `main` directly.
- If build/test scripts or layout change, refresh this file in the **same PR** (`faf export --agents`).

## Project facts

The six W's (who, what, why, where, when, how) and the project's other facts are in `project.faf`.
<!-- faf:end -->
