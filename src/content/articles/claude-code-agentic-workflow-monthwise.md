---
title: "Setting up an agentic workflow in Claude Code"
summary: "How I set up Claude Code for a home project: the first files, the rules that keep it on track, and how a feature goes from an idea to a merged pull request."
tag: "AI · Developer workflow"
date: 2026-11-28
---

[Monthwise](https://github.com/markosaric/monthwise) is a small home finance app I built to replace a monthly budget I kept in Numbers. React and TypeScript on the front end, a .NET 10 Web API, PostgreSQL. In a short time it went from an empty folder to 77 pull requests.

This article is not about the app's features. It is about the setup around it: what I configured first, which files the agent reads, how I tuned them, where the guardrails are, and what one feature looks like from start to finish. At the end there is a prompt I use to carry the same rules into a new project.

## 1. Plugins and skills: start small

> It is tempting to install every plugin you can find. **Don't.** Every skill adds a description the model reads to decide when to use it, and a long list of half-relevant skills makes the choice worse, not better.

The initial setup for Monthwise was light. I added two plugin marketplaces from Anthropic, [knowledge-work-plugins](https://github.com/anthropics/knowledge-work-plugins) and [claude-plugins-official](https://github.com/anthropics/claude-plugins-official), and turned on only four plugins: Claude in Chrome, GitHub, [github](https://github.com/anthropics/claude-plugins-official/tree/main/external_plugins/github) and [Microsoft Learn](https://github.com/MicrosoftDocs/mcp).

That was enough for almost the whole project. No custom skills at the start: those came at the end, out of the project's own documents (see [section 3](#from-repeated-prompts-to-project-skills)).

> **The rule I follow:** add a skill when I notice I keep typing the same instructions. If a procedure repeats two or three times, it deserves a skill. If it happened once, it belongs in the prompt.

## 2. The first files in a new repo

The [very first commit](https://github.com/markosaric/monthwise/commit/64bcf04) in Monthwise had no code. It was six documents:

| File | What it holds |
| --- | --- |
| [`README.md`](https://github.com/markosaric/monthwise/blob/main/README.md) | What the project is, in a few lines. |
| [`docs/INIT.md`](https://github.com/markosaric/monthwise/blob/main/docs/INIT.md) | Goal, domain, first data model, architecture. Written from an analysis of the old Numbers workbook. |
| [`CONTRIBUTING.md`](https://github.com/markosaric/monthwise/blob/main/CONTRIBUTING.md) | How work is done: branches, plans, rebase workflow, Conventional Commits. |
| [`docs/plans/_TEMPLATE.md`](https://github.com/markosaric/monthwise/blob/main/docs/plans/_TEMPLATE.md) | The shape every plan follows. |
| [`CLAUDE.md`](https://github.com/markosaric/monthwise/blob/main/CLAUDE.md) | Short pointers for the agent. |
| [`.gitignore`](https://github.com/markosaric/monthwise/blob/main/.gitignore) | Including `.env*` and the private budget files, from day one. |

The built-in `/init` command writes a `CLAUDE.md` by reading the code, so on an empty repo it has nothing to work with. Instead, I described the project and the old Numbers workbook, and Claude wrote these six files with me. `/init` becomes useful later, once there is code: run it to check what the agent sees in the codebase and compare it with your `CLAUDE.md`.

`CLAUDE.md` is loaded into every session, so I keep it short and make it point to the other documents instead of repeating them. The [first version](https://github.com/markosaric/monthwise/blob/64bcf04/CLAUDE.md) had twelve lines:

```markdown
# CLAUDE.md

Monthwise: home finance app (React + TypeScript front-end,
.NET 10 Web API back-end, PostgreSQL).

- Architecture, domain and data model: `docs/INIT.md`
- Working practices: `CONTRIBUTING.md`. Follow it strictly, in particular:
  - every feature starts with a plan in `docs/plans/<branch-name>.md`
  - one feature per branch (`feat/...`, `fix/...`), branched from the latest `main`
  - update branches with `git rebase origin/main`, never merge `main` into a branch
  - push rebased branches with `git push --force-with-lease`; never force-push `main`
  - every commit message follows Conventional Commits 1.0.0
- Money is stored as integer cents (EUR); never use floating point for amounts.
```

Notice the last line. It is the only domain rule in the file, because it is the one mistake that is cheap to make and expensive to find later. `CLAUDE.md` is for things the agent must never get wrong, not for everything you know.

The second step was a [plan for the architecture skeleton](https://github.com/markosaric/monthwise/blob/main/docs/plans/feat-init_architecture_setup.md), and only then the first line of code.

## 3. Tuning the files so prompts stay short

A good setup means my prompts can be one sentence: "add money lending". Everything else the agent already knows from the files. Getting there is iterative.

> Every time I had to correct the agent, I asked myself one question: **was this a one-off, or a rule?** If it was a rule, it went into a file, not into my next prompt.

In that short time, [`CLAUDE.md`](https://github.com/markosaric/monthwise/blob/main/CLAUDE.md) grew from six rules to about seventeen. Each new line came from a real correction:

| Rule added | What happened before |
| --- | --- |
| Requirements before the plan, "what, never how" | Plans mixed what the feature does with how it is built, and I reviewed both at once. |
| Leave changes staged, not committed, for review | I wanted to review the whole diff in one go, not commit by commit. |
| Every commit message is approved before the commit | Messages were correct but not how I would describe the change. |
| Approved requirements are never rewritten; changes go in a numbered appendix | A later feature quietly changed an older requirement and the history was lost. |
| Every text in English and Croatian in the same branch | After adding Croatian, new screens kept arriving in English only. |
| Every endpoint needs a signed-in user unless explicitly anonymous | Added together with login, so no new endpoint is accidentally public. |
| Never commit secrets or real financial data | Written down before it ever happened. |

A few things I learned about writing these files:

- **Write rules, not explanations.** "Never use floating point for amounts" works. A paragraph about why floating point is dangerous does not add much; the reason can live in an ADR.
- **Point, don't copy.** `CLAUDE.md` says "follow `CONTRIBUTING.md` strictly" and lists only the rules that are most often broken. The details stay in one place.
- **Make the rule checkable.** "Tests fail on a text in only one language" is better than "remember to translate", because the agent sees the failure itself.
- **Record decisions as ADRs.** Monthwise has eight short decision records in [`docs/decisions/`](https://github.com/markosaric/monthwise/tree/main/docs/decisions) (layered back end, integer cents, generated OpenAPI client, built-in accounts…). When the agent proposes something that goes against one, it finds the ADR and stops.
- **Prune.** When a rule moves into a test or a CI check, it can often leave `CLAUDE.md`.

### From repeated prompts to project skills

> `CLAUDE.md` holds rules. It is not a good place for procedures with ten steps that I only need sometimes, like a release. Those belong in skills, and this is the one thing I would do differently: I wrote mine too late. All five came in one pull request ([#78](https://github.com/markosaric/monthwise/pull/78)), after about 77 pull requests in which I typed the same long instructions again and again.

The sweet spot is the second or third time a procedure repeats. After the first time you don't know yet what is really part of it. By the third time you know the steps, you know where the agent goes wrong, and every further repetition is a prompt you could have saved. Skills live in the repo under [`.claude/skills/`](https://github.com/markosaric/monthwise/tree/main/.claude/skills), so every session and every clone has them.

I didn't write them from scratch. I asked Claude to turn the documents and history we already had into skills:

| Skill | When it is used | Made from |
| --- | --- | --- |
| [`new-feature`](https://github.com/markosaric/monthwise/blob/main/.claude/skills/new-feature/SKILL.md) | "Add, build or change something the app does" | The [feature workflow](https://github.com/markosaric/monthwise/blob/main/CONTRIBUTING.md#feature-workflow) in `CONTRIBUTING.md`, `CLAUDE.md`, and recent requirements ([`money-lending.md`](https://github.com/markosaric/monthwise/blob/main/docs/feature-requirements/money-lending.md)) as the model for layout |
| [`requirement-change`](https://github.com/markosaric/monthwise/blob/main/.claude/skills/requirement-change/SKILL.md) | A change to requirements already on `main` | ["Changing requirements"](https://github.com/markosaric/monthwise/blob/main/CONTRIBUTING.md#changing-requirements) in `CONTRIBUTING.md`, plus existing appendices and the plans that implemented them |
| [`fix-review-item`](https://github.com/markosaric/monthwise/blob/main/.claude/skills/fix-review-item/SKILL.md) | Fixing one finding from a code review (H1, M4…) | The feature workflow, the review checklist, and earlier fix plans such as [`fix-negative_amount_edit.md`](https://github.com/markosaric/monthwise/blob/main/docs/plans/fix-negative_amount_edit.md) |
| [`release`](https://github.com/markosaric/monthwise/blob/main/.claude/skills/release/SKILL.md) | Build and deploy a new version | ["Building a release"](https://github.com/markosaric/monthwise/blob/main/README.md#building-a-release) in `README.md`, the install chapter of the [user manual](https://github.com/markosaric/monthwise/blob/main/docs/user-manual/index.html), and the releases 1.1.0 to 1.4.0 done by hand |
| [`refresh-manual-screenshots`](https://github.com/markosaric/monthwise/blob/main/.claude/skills/refresh-manual-screenshots/SKILL.md) | Screens changed and the manual is out of date | The user manual and how the last refresh ([#77](https://github.com/markosaric/monthwise/pull/77)) was done |

A few patterns made them work:

- **Point to the source, don't copy it.** `new-feature` starts with "Read `CONTRIBUTING.md` and `CLAUDE.md` first; this skill only orders the steps and points out what is easy to miss." The workflow stays defined in one place.
- **The description is the trigger.** Claude reads only the name and description to decide when to load a skill, so each description says when to use it in the words I actually type: "Use when the user asks to build, release or deploy a new version."
- **Explicit stop points.** Every step that needs my approval is marked **Stop**. The release skill never touches production before I have checked UAT and said go in my own words.
- **Name a real example.** "Use `money-lending.md` as the model for the layout" is shorter and more precise than describing the layout.
- **Write down what went wrong.** Lines like "never work on an auto-assigned `claude/...` branch" or "the diff must only add lines at the end" each come from a mistake that happened earlier.

## 4. Guardrails

I think of guardrails in layers. The agent should hit the first one, but it should not matter if it misses one.

**Approval gates in the workflow.** Nothing is committed or pushed before its step is approved: requirements, then plan, then implementation. The implementation stays staged, so I can read `git diff --staged` before anything leaves my machine.

**Rules in `CLAUDE.md`.** Never force-push `main`. Rebase, never merge `main` into a branch. Push with `--force-with-lease`. Never store secrets in code or `appsettings.json`; use `.env` and .NET user secrets.

**Permissions in `.claude/settings.json`.** Rules in a Markdown file are instructions; permissions are enforced. A minimal starting point:

```json
{
  "permissions": {
    "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Read(./data/private/**)",
      "Bash(git push origin main:*)",
      "Bash(git push --force:*)"
    ],
    "ask": [
      "Bash(git commit:*)",
      "Bash(git push:*)"
    ]
  }
}
```

Monthwise started without this file and relied on the workflow and CI. For the next project, I add it on the first day.

**CI that fails loudly.** Every pull request ([CI workflow](https://github.com/markosaric/monthwise/blob/main/.github/workflows/ci.yml)) runs formatting checks, build, tests against a real PostgreSQL, a check that the OpenAPI document and the generated front-end client are up to date, and a vulnerability audit that fails on high or critical packages. [Dependabot](https://github.com/markosaric/monthwise/blob/main/.github/dependabot.yml) proposes updates every week. The agent reads the CI result and fixes it before I look.

**GitHub settings.** Only squash merging is allowed, so `main` stays linear with one commit per feature. The agent opens pull requests; I merge them.

## 5. What developing a feature looks like

Here is money lending, the most recent feature, from start to merge.

<figure style="margin: 32px 0; padding: 24px 20px; border: 1px solid var(--line); border-radius: 14px; background: var(--band);">
<div style="display: flex; flex-direction: column; gap: 0;">
<div style="display: flex; gap: 14px; align-items: flex-start;">
<span style="flex: none; width: 30px; height: 30px; border-radius: 50%; background: var(--accent); color: #fff; font-weight: 700; font-size: 15px; display: flex; align-items: center; justify-content: center;">1</span>
<div style="flex: 1; min-width: 0; background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 10px 14px;">
<strong>Branch</strong> <span style="font-size: 13px; color: var(--accent); font-weight: 600;">· new-feature skill</span><br>
<span style="font-size: 15px; color: var(--muted);"><code>feat/money-lending</code> from the latest <code>main</code></span>
</div>
</div>
<div style="margin-left: 14px; border-left: 2px solid var(--line); padding: 8px 0 8px 28px; font-size: 13px; color: var(--muted);">no approval needed</div>
<div style="display: flex; gap: 14px; align-items: flex-start;">
<span style="flex: none; width: 30px; height: 30px; border-radius: 50%; background: var(--accent); color: #fff; font-weight: 700; font-size: 15px; display: flex; align-items: center; justify-content: center;">2</span>
<div style="flex: 1; min-width: 0; background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 10px 14px;">
<strong>Requirements: what, never how</strong> <span style="font-size: 13px; color: var(--accent); font-weight: 600;">· new-feature skill</span><br>
<span style="font-size: 15px; color: var(--muted);">Open questions answered until there are none</span>
</div>
</div>
<div style="margin-left: 14px; border-left: 2px dashed var(--accent); padding: 10px 0 10px 28px; display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; font-size: 13px;">
<span style="padding: 3px 10px; border-radius: 999px; border: 1px solid var(--accent); color: var(--accent); font-weight: 700;">STOP · I approve</span>
<code style="color: var(--muted);">docs: add requirements for money lending</code>
</div>
<div style="display: flex; gap: 14px; align-items: flex-start;">
<span style="flex: none; width: 30px; height: 30px; border-radius: 50%; background: var(--accent); color: #fff; font-weight: 700; font-size: 15px; display: flex; align-items: center; justify-content: center;">3</span>
<div style="flex: 1; min-width: 0; background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 10px 14px;">
<strong>Plan: how</strong> <span style="font-size: 13px; color: var(--accent); font-weight: 600;">· new-feature skill</span><br>
<span style="font-size: 15px; color: var(--muted);">From the template, linked to requirement numbers (FR-4, L2…)</span>
</div>
</div>
<div style="margin-left: 14px; border-left: 2px dashed var(--accent); padding: 10px 0 10px 28px; display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; font-size: 13px;">
<span style="padding: 3px 10px; border-radius: 999px; border: 1px solid var(--accent); color: var(--accent); font-weight: 700;">STOP · I approve</span>
<code style="color: var(--muted);">docs: add plan for money lending</code>
</div>
<div style="display: flex; gap: 14px; align-items: flex-start;">
<span style="flex: none; width: 30px; height: 30px; border-radius: 50%; background: var(--accent); color: #fff; font-weight: 700; font-size: 15px; display: flex; align-items: center; justify-content: center;">4</span>
<div style="flex: 1; min-width: 0; background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 10px 14px;">
<strong>Implementation</strong><br>
<span style="font-size: 15px; color: var(--muted);">Code, tests, English and Croatian, both manuals. Left staged, first pass with <code style="white-space: nowrap;">/code-review</code></span>
</div>
</div>
<div style="margin-left: 14px; border-left: 2px dashed var(--accent); padding: 10px 0 10px 28px; display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; font-size: 13px;">
<span style="padding: 3px 10px; border-radius: 999px; border: 1px solid var(--accent); color: var(--accent); font-weight: 700;">STOP · I review the diff</span>
<code style="color: var(--muted);">feat(lending): add money lending with repayments</code>
</div>
<div style="display: flex; gap: 14px; align-items: flex-start;">
<span style="flex: none; width: 30px; height: 30px; border-radius: 50%; background: var(--accent); color: #fff; font-weight: 700; font-size: 15px; display: flex; align-items: center; justify-content: center;">5</span>
<div style="flex: 1; min-width: 0; background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 10px 14px;">
<strong>Pull request</strong><br>
<span style="font-size: 15px; color: var(--muted);">CI runs, I merge with Squash and merge</span>
</div>
</div>
<div style="margin-left: 14px; border-left: 2px solid var(--line); height: 14px;"></div>
<div style="display: flex; gap: 14px; align-items: center;">
<span style="flex: none; width: 30px; height: 30px; border-radius: 50%; border: 2px solid var(--accent); color: var(--accent); font-weight: 700; font-size: 15px; display: flex; align-items: center; justify-content: center;">✓</span>
<span style="font-size: 15px;">One commit on <code>main</code>: <code>feat: add money lending (#74)</code></span>
</div>
</div>
<figcaption style="margin-top: 18px; font-size: 14px; color: var(--muted);">The agent does the work; I approve at every STOP. Each approval ends in a commit on the branch, and Squash and merge turns them into one commit on <code>main</code>.</figcaption>
</figure>

1. **Branch.** "Add money lending: tracking money I lend to friends until it is returned." The agent creates `feat/money-lending` from the latest `main`.
2. **Requirements.** It writes [`docs/feature-requirements/money-lending.md`](https://github.com/markosaric/monthwise/blob/main/docs/feature-requirements/money-lending.md): goal, terms, attributes, functional requirements, out of scope, acceptance criteria. No technical design. It ends with open questions, and we go through them until there are none. One answer ("borrowers come from the existing payers list") became its own commit before approval.
3. **Plan.** After I approve the requirements, it writes [`docs/plans/feat-money-lending.md`](https://github.com/markosaric/monthwise/blob/main/docs/plans/feat-money-lending.md) from the [template](https://github.com/markosaric/monthwise/blob/main/docs/plans/_TEMPLATE.md). The plan links the requirements and refers to them by number (FR-4, L2…), so I can check that each requirement has a place in the design.
4. **Implementation.** After I approve the plan, it builds the feature, with tests, both languages and both user manuals, and leaves everything staged. I run `/code-review` for a first pass, then read the diff myself.
5. **Commit and pull request.** It proposes a Conventional Commits message, I approve it, it commits, pushes and opens the pull request. CI runs. I merge with Squash and merge.

That pull request ended up with four commits: requirements, one requirements change, plan, implementation. On `main` it is one commit, `feat: add money lending` ([#74](https://github.com/markosaric/monthwise/pull/74)).

Today steps 1 to 3 are the [`new-feature`](https://github.com/markosaric/monthwise/blob/main/.claude/skills/new-feature/SKILL.md) skill, so the prompt really is just "add money lending".

Two habits matter more than any tool here:

- **One feature per session and per branch.** A fresh session with a clear task stays focused. A long session that did three features carries old context into the fourth.
- **The review steps are where I work.** I spend most of my time on requirements, a little on the plan, and less on code than I expected. A wrong requirement costs a whole feature. A wrong line of code costs a comment.

## 6. Reusing the rules for a new project

The best part of all this is that it is portable. For a new project I don't start from scratch; I point the agent at Monthwise and ask it to extract what is generic. This is roughly the prompt I use:

```text
I'm starting a new project: <one paragraph: what it is, for whom, stack>.

Use my existing repo ../monthwise as a reference for HOW we work, not WHAT
we build. Read its CLAUDE.md, CONTRIBUTING.md, docs/plans/_TEMPLATE.md,
one requirements document in docs/feature-requirements/, docs/decisions/README.md,
the skills in .claude/skills/ and the CI workflow.

Before you write anything, grill me about the new project. Ask one
question at a time, push back on vague answers, and keep going until
nothing project-specific is left open:
- the domain: main terms, entities, rules that must never be broken
  (like "money is integer cents" in Monthwise)
- users and access: who signs in, roles, what must stay private
- data: what is stored, where it comes from, what is sensitive,
  retention, backup and export
- stack and architecture choices that need an ADR
- hosting, environments and how a release reaches production
- languages, accessibility and devices
- testing: what must be tested against real services
- what is out of scope for the first version
Then summarise the answers and wait for my OK.

Only then propose the first commit for the new repo, with no code:
- README.md: a short description
- docs/INIT.md: goal, domain, first data model, architecture,
  written from my answers
- CONTRIBUTING.md: the same feature workflow (branch, requirements,
  plan, staged implementation, approved commit message, squash-merged PR),
  rebase workflow, Conventional Commits and secrets rules
- docs/plans/_TEMPLATE.md and docs/feature-requirements/_TEMPLATE.md
- docs/decisions/: README.md, an ADR template and one ADR for each
  decision we made while you grilled me
- CLAUDE.md: under 20 lines, pointing to the files above, with only the
  rules that are most often broken, including the new domain rules
- .claude/settings.json with deny rules for secrets and pushes to main
- .claude/skills/: new-feature and requirement-change, adapted to the
  files above (leave release and screenshots for later, when this
  project has its own way of doing them)
- .gitignore including .env* and any private data folders

Rules:
- Leave out everything specific to Monthwise: finance terms, integer
  cents, Croatian texts, household login.
- Every project-specific line must come from my answers, not from
  Monthwise and not from guesses.
- Show me the files before you commit anything.
```

The important parts are "HOW we work, not WHAT we build" and the grilling step. The workflow comes from Monthwise; everything about the new domain comes from my answers. Without the grilling, the agent fills the gaps with guesses, or happily copies Monthwise's money rules into a project that has no money in it.

## 7. What I learned and what I would improve

Even in that short time, a few things proved themselves:

- **Documents before code pays off.** The first commit had no code, and every session since has started from the same picture of the project.
- **Requirements are the most valuable gate.** Separating *what* from *how* and approving each on its own caught more problems than any code review.
- **Corrections become rules.** Every time I repeated a correction, it went into `CLAUDE.md`, a skill or a test. Prompts got shorter as the files got better.
- **ADRs stop the agent from reopening decisions.** A short decision record is enough for the agent to find it and stay with it.
- **CI is the guardrail the agent cannot talk its way around.** Formatting, tests on a real database, API drift and a vulnerability audit catch what my review misses.

And what I would do differently next time:

1. **Enforce guardrails, don't only write them.** `CLAUDE.md` is text, and text can be ignored. Next time: a `.claude/settings.json` like the one in [section 4](#4-guardrails) that blocks reading `.env` and pushing to `main`, a hook that runs format and lint after each edit, and branch protection on `main` that requires CI.
2. **Put the build and test commands in `CLAUDE.md`.** The commands are in the [README](https://github.com/markosaric/monthwise/blob/main/README.md#everyday-commands), but `CLAUDE.md` doesn't point to them, so each session has to find out how to run the tests. A short `CLAUDE.md` in `backend/` and `frontend/` with the exact commands fixes that.
3. **Let the agent check its own work first.** Before anything is staged for me, it should run the same checks CI runs and look at the changed screen in the browser. Agents get much better when they can see their own results.
4. **Scale the ceremony to the change.** Four or five approval stops are right for a feature like [money lending](#5-what-developing-a-feature-looks-like), but too much for a one-line fix. I would drop the approval of every commit message, review the pull request title instead, and use plan mode instead of a plan file for small changes.
5. **Get a second opinion from a fresh context.** Run `/code-review` on the staged diff, and `/security-review` on anything that touches login, export or secrets, before I read it myself.
6. **Write skills early.** As described in [section 3](#from-repeated-prompts-to-project-skills): at the second or third repetition, not after 77 pull requests.
7. **Work in parallel where it is safe.** Features that don't touch the same code can each get their own git worktree and session.

## Takeaway

An agentic workflow is mostly not about the agent. It is about writing down how you want to work, clearly enough that someone who reads it fresh every session can follow it. Start with a few files and almost no plugins. Turn every repeated correction into a rule, and every important rule into a check. Keep yourself in the loop where it pays most: on what to build, before anyone builds it.
