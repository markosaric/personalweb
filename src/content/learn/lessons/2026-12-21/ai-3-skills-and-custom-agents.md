---
title: Skills and custom agents
track: ai
date: 2026-12-21
week: 2026-12-21
order: 3
goal: you can package a repeatable task as a skill or a custom agent that both Claude Code and GitHub Copilot can run by name.
summary: Package repeat tasks once as Agent Skills, subagents or prompt files, and run them by name in Claude Code and GitHub Copilot.
minutes: 15
links:
  - title: Claude Code skills
    url: https://code.claude.com/docs/en/skills
    note: Claude Code docs
  - title: Claude Code subagents
    url: https://code.claude.com/docs/en/sub-agents
    note: Claude Code docs
  - title: About agent skills in Copilot
    url: https://docs.github.com/en/copilot/concepts/agents/about-agent-skills
    note: GitHub Docs
  - title: Copilot custom agents
    url: https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-custom-agents
    note: GitHub Docs
  - title: Copilot customization cheat sheet
    url: https://docs.github.com/en/copilot/reference/customization-cheat-sheet
    note: GitHub Docs
next:
  - Write an `add-migration` skill for your own repo in `.claude/skills/`.
  - Run it once in Claude Code with `/add-migration AddOrderNotes`, then once from Copilot agent mode, and check that both found it.
---

## Why it matters

Once your rules are in place, the next repeat is the task itself: "add a migration", "review this PR for security". Package it once and run it by name. Agent Skills are now an open format both tools read, so one skill can serve your whole team.

## Key ideas

- **A skill** is a folder with a `SKILL.md` (name, description, instructions) plus optional scripts and reference files. Only the description sits in context until the skill is used, so they are cheap.
- **Shared location.** Copilot reads project skills from `.github/skills/`, `.claude/skills/` or `.agents/skills/`. Put skills in `.claude/skills/` and both tools find them.
- **Invoke explicitly** with `/skill-name` in Claude Code, or let the model pick from the description. Set `disable-model-invocation: true` for skills with side effects, like deploys.
- **Subagents** (Claude `.claude/agents/*.md`, Copilot custom agents in `.github/agents/`) run with their own instructions and tools, and in Claude Code in a separate context window that returns only a summary.
- **Prompt files** (`.github/prompts/*.prompt.md`) are Copilot's lighter option for a saved prompt in VS Code and Visual Studio.

## Which one to reach for

| Use | Reach for |
| --- | --- |
| Knowledge needed sometimes (API style guide) | Skill |
| Repeatable procedure (`/add-migration`) | Skill, user-invoked |
| Task that reads many files but you only need the result | Subagent or custom agent |
| Rule that applies always | `CLAUDE.md` or instructions, not a skill |

## Examples

A user-invoked skill in `.claude/skills/add-migration/SKILL.md`:

```markdown
---
name: add-migration
description: Add an EF Core migration for a model change and verify it. Use when the user changes an entity or asks for a migration.
disable-model-invocation: true
---
1. Confirm the entity change compiles: dotnet build.
2. Run: dotnet ef migrations add $ARGUMENTS --project src/Orders.Data
3. Read the generated Up() and Down(). Flag any DropColumn or type
   narrowing as possible data loss and stop for confirmation.
4. Run dotnet test and report results.
```

A read-only reviewer subagent in `.claude/agents/sql-reviewer.md`:

```markdown
---
name: sql-reviewer
description: Reviews EF Core queries and migrations for performance problems. Use after data-access changes.
tools: Read, Grep, Glob
---
You review C# data access. Look for N+1 queries, missing AsNoTracking
on read paths, client-side evaluation, and missing indexes for new
filters. Return a short list: file:line, problem, suggested fix.
```

## Try it (5 minutes)

Copy the `sql-reviewer` agent above into a repo with EF Core code, make a small change to a query, and ask Claude Code to review it with the `sql-reviewer` subagent. Notice that only the short summary comes back into your main conversation.
