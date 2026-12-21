---
title: CLAUDE.md and Copilot instructions
track: ai
date: 2026-12-16
week: 2026-12-14
order: 2
goal: you can write short, checkable repository instructions that Claude Code and GitHub Copilot both load, including rules that apply only to some paths.
summary: Teach agents your repo once with CLAUDE.md, path-scoped rules and Copilot instruction files. Keep them short and checkable.
minutes: 15
links:
  - title: Manage Claude memory (CLAUDE.md and rules)
    url: https://code.claude.com/docs/en/memory
    note: Claude Code docs
  - title: "Extend Claude Code: CLAUDE.md vs rules vs skills"
    url: https://code.claude.com/docs/en/features-overview
    note: Claude Code docs
  - title: Copilot custom instructions concepts
    url: https://docs.github.com/en/copilot/concepts/prompting-and-context/custom-instructions
    note: GitHub Docs
  - title: Add repository custom instructions
    url: https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-repository-instructions
    note: GitHub Docs
  - title: Custom instructions support by surface
    url: https://docs.github.com/en/copilot/reference/custom-instructions-support
    note: GitHub Docs
next:
  - Run `/init` in Claude Code on one of your repos, then cut the result to under 60 lines.
  - Copy the commands section into `.github/copilot-instructions.md` and commit both files.
---

## Why it matters

Agents start every session knowing nothing about your conventions. Standing instruction files fix that once. A good file is short, concrete and lists the commands that prove the work is right.

## Key ideas

- **CLAUDE.md** loads every session. Files from the working directory upwards load at start; nested ones load when Claude works in that folder. The docs suggest staying under about 200 lines.
- **`.claude/rules/`** splits guidance into files, and a rule with `paths` frontmatter only loads when Claude touches matching files. Good for "only for `*.cs`" or "only for migrations".
- **Copilot** reads `.github/copilot-instructions.md` for the whole repo, and `.github/instructions/*.instructions.md` with an `applyTo` glob for path-specific rules. It also reads `AGENTS.md`.
- **Write rules an agent can check.** "Run `dotnet test` before finishing" beats "write good tests". Instructions are requests, not guarantees; hooks are how you enforce them.
- **The trigger to add a line:** the agent gets the same convention wrong twice.

## Where each tool reads instructions

| Need | Claude Code | GitHub Copilot |
| --- | --- | --- |
| Repo-wide rules | `CLAUDE.md` | `.github/copilot-instructions.md` |
| Rules for some paths | `.claude/rules/*.md` with `paths:` | `.github/instructions/*.instructions.md` with `applyTo:` |
| Personal rules | `~/.claude/CLAUDE.md` | Personal instructions in GitHub settings |
| Cross-tool file | Can import with `@AGENTS.md` | `AGENTS.md` read natively |

## Examples

A repo-wide file (works as `CLAUDE.md` or as `.github/copilot-instructions.md`):

```markdown
# Orders API

## Commands
- Build: dotnet build Orders.sln -warnaserror
- Test:  dotnet test --no-build
- Format: dotnet format --verify-no-changes

## Conventions
- .NET 10, nullable enabled, file-scoped namespaces.
- Async all the way; never .Result or .Wait().
- EF Core: one migration per PR, named <Verb><Thing>.
- Never edit files under Migrations/ by hand.

## Done means
Build and tests pass, and you list the files you changed.
```

A path-scoped Copilot rule in `.github/instructions/ef-migrations.instructions.md`:

```markdown
---
applyTo: "src/**/Migrations/**/*.cs,src/**/*DbContext.cs"
---
Generate migrations with "dotnet ef migrations add", never by hand.
Check the generated Up/Down for data loss before finishing.
```

## Try it (5 minutes)

Add a five-line `CLAUDE.md` with your build and test commands to a repo, start a fresh session, and ask the agent "How do I verify a change in this repo?". Check that it answers with your commands, then ask Copilot the same question with the commands in `.github/copilot-instructions.md`.
