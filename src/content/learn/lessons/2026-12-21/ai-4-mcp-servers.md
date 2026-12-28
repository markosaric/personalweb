---
title: MCP servers
track: ai
date: 2026-12-26
week: 2026-12-21
order: 4
goal: you can connect the same MCP server to Claude Code and GitHub Copilot, pick the right scope for it, and decide which servers you trust.
summary: One MCP server config gives Claude Code and Copilot the same reach into docs, issues, Azure and databases. Scopes, transports and trust.
minutes: 15
links:
  - title: Claude Code and MCP
    url: https://code.claude.com/docs/en/mcp
    note: Claude Code docs
  - title: Model Context Protocol specification
    url: https://modelcontextprotocol.io
    note: modelcontextprotocol.io
  - title: MCP in Copilot
    url: https://docs.github.com/en/copilot/concepts/customizations/mcp
    note: GitHub Docs
  - title: Microsoft Learn MCP server
    url: https://learn.microsoft.com/training/support/mcp
    note: Microsoft Learn
  - title: GitHub MCP server
    url: https://github.com/github/github-mcp-server
    note: github/github-mcp-server on GitHub
next:
  - Add the Microsoft Learn MCP server to both Claude Code and Copilot.
  - Pick one internal system you keep copying data from and check whether it already has an MCP server.
---

## Why it matters

The Model Context Protocol lets an agent call tools outside your repo: official docs, GitHub issues, Azure resources, a database. It is the same protocol in both tools, so one server config gives Claude Code and Copilot the same reach.

## Key ideas

- **An MCP server** exposes tools (actions), resources (data) and prompts. The agent sees tool names up front; Claude Code defers full schemas until needed through tool search, so idle servers cost little context.
- **Transports.** Remote servers speak HTTP; local ones run as a process over stdio. Prefer official remote servers when they exist.
- **Scopes in Claude Code:** local (just you, this project), project (`.mcp.json`, committed) and user (all your projects). Check status with `/mcp`.
- **Copilot** reads MCP config from `.vscode/mcp.json` in VS Code, and repository MCP settings on GitHub for the cloud agent and code review.
- **Trust.** An MCP server can read data and act for you. Only add servers you trust, and treat what they return as data, not instructions.

## Examples

Claude Code: add the Microsoft Learn docs server.

```bash
claude mcp add --transport http microsoft-learn https://learn.microsoft.com/api/mcp
claude mcp list
```

The same server for Copilot in `.vscode/mcp.json`:

```json
{
  "servers": {
    "microsoft-learn": {
      "type": "http",
      "url": "https://learn.microsoft.com/api/mcp"
    }
  }
}
```

## Try it (5 minutes)

With the server added, give each tool this prompt and compare the answers and the pages they cite:

```text
Using the Microsoft Learn MCP server, check whether our use of
ExecuteUpdateAsync in OrdersRepository.cs matches the current EF Core
docs. Cite the page you used.
```
