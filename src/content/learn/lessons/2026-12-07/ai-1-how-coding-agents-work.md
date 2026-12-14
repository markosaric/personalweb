---
title: How coding agents work
track: ai
date: 2026-12-11
week: 2026-12-07
order: 1
goal: you can describe the agentic loop that Claude Code and GitHub Copilot run, and use context, planning, checkpoints and verification to steer it.
summary: "Coding agents run a loop: gather context, plan, call tools, check, repeat. Knowing it tells you where to steer Claude Code and Copilot."
minutes: 15
links:
  - title: How Claude Code works
    url: https://code.claude.com/docs/en/how-claude-code-works
    note: Claude Code docs
  - title: Claude Code best practices
    url: https://code.claude.com/docs/en/best-practices
    note: Claude Code docs
  - title: Permission modes, including Plan mode
    url: https://code.claude.com/docs/en/permission-modes
    note: Claude Code docs
  - title: Checkpointing and rewind
    url: https://code.claude.com/docs/en/checkpointing
    note: Claude Code docs
  - title: "Copilot on GitHub: surfaces overview"
    url: https://docs.github.com/en/copilot/concepts/copilot-surfaces/copilot-on-github
    note: GitHub Docs
  - title: Copilot CLI quickstart
    url: https://docs.github.com/en/copilot/get-started/cli-quickstart
    note: GitHub Docs
next:
  - Run the planning prompt in Claude Code (Plan mode) and in Copilot agent mode on the same repo.
  - Compare which files each one read and how good the plan was, and write down one thing each missed.
---

## Why it matters

Both tools stopped being autocomplete a while ago. They now run a loop: gather context, plan, call tools (read, search, edit, run), check the result, repeat. Knowing that loop explains almost every good and bad outcome you will see, and it tells you where to steer.

## Key ideas

- **The loop.** Every turn the model reads what is in its context window, picks a tool, sees the result, and decides again. Quality depends on what is in context, not on how clever the prompt sounds.
- **Context is the budget.** Files read, command output and chat history all fill the same window. When it fills, Claude Code compacts (summarises) older turns. Use `/context` to see what is using space and `/clear` between unrelated tasks.
- **Plan before you edit.** Claude Code has permission modes, including Plan mode (Shift+Tab to cycle) where it can read and propose but not change files. Copilot in VS Code has a Plan agent alongside Ask and Agent. Use planning for anything touching more than two files.
- **Undo is built in.** Claude Code checkpoints file edits, so `Esc Esc` or `/rewind` takes you back. In Copilot agent mode, VS Code keeps per-request checkpoints and a Keep or Undo review for each edit.
- **Verification closes the loop.** An agent that can run `dotnet build` and `dotnet test` fixes its own mistakes. Always tell it how to check its work.

## Where each tool runs

| Surface | Claude Code | GitHub Copilot |
| --- | --- | --- |
| Inline completions | Not its focus | Ghost text in the editor |
| Interactive agent | `claude` in the terminal, IDE extensions, desktop and web | Agent mode in VS Code and Visual Studio, Copilot CLI (`copilot`) |
| Read-only planning | Plan permission mode | Ask and Plan agents |
| Background agent | Claude Code on the web, GitHub Actions | Copilot cloud agent on GitHub |

## Try it (5 minutes)

Give this planning prompt to an agent on a .NET repo:

```text
Explore this solution. Do not edit anything yet.
1. Summarise the projects in the .sln and how they depend on each other.
2. Find where we configure EF Core (DbContext, migrations).
3. Propose a plan to add an Orders.CreatedUtc column end to end.
Tell me which commands you will use to verify the change.
```
