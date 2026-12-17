---
name: pristine
description: Build or repair a change through a chain of small, focused runners (implement, clean up, then one runner per rule group) and finish with a deterministic gate that runs the repo's own rules, such as no `any`, where code lives, and which UI components to use. Rule runners fix the cause behind a group of findings, never the findings one by one. Use for /pristine, when asked to implement or fix something to the pristine bar, to bring existing files up to it, or in survey mode to build or refresh a repo's rule profile.
---

# Pristine

A rule that a linter can check should not depend on an agent remembering it, and an agent told to "fix the lint errors" silences them. This skill separates the two jobs: focused runners write and repair the code, and a check that cannot be argued with decides at the end.

The rules are the repo's own. Each repo has a **pristine profile** in its `.ayanostack/pristine/` folder: the rules, grouped, with a page per group that says what the rule protects and which causes are already known there. The profile is personal. The global gitignore keeps `.ayanostack/` out of commits; never commit it or add its rules to the repo's own lint.

## Modes

- **`run`** (default): build the requested change.
- **`repair <paths>`**: bring existing files up to the bar. Skip the implementation runner and pass the paths with `--all` to every check.
- **`survey`**: build or refresh the repo's profile. Follow [survey](references/survey.md) and the [profile template](references/profile-template.md).

## Load the profile

The check finds the profile at `.ayanostack/pristine/` in the repo that owns the change, or in its main checkout when you are in a worktree. List its groups, in the order the runners follow:

```bash
<this skill>/scripts/check.js --groups
```

Exit `3` means there is no profile. Say so in one line and offer `survey`; do not invent rules and do not run the chain without a gate. A change that spans repos runs once per repo, each with its own profile.

## Run

You are the orchestrator. You frame the work, start one runner at a time, and run the gate. You do not write the change and you do not read the runners' working output: each runner starts with a fresh context, reads only its own brief, and hands back a short report. That keeps every step small.

A runner is a subagent started with the host's own subagent tool, in the foreground, on the model the `swarm workers` line of the project's `AGENTS.md` names. All runners edit the same checkout, so they run one after another, never in parallel.

1. **Frame.** Settle the repo or worktree, the actual destination branch (the check's `--base`), the task and its acceptance criteria. Write a brief of one screen: task, acceptance, where to work, and the docs that apply, by path.
2. **Implementation runner.** Give it your brief and [implement](references/implement.md). It builds the change and its tests. It does not run the check or clean up: those are later runners' jobs.
3. **Cleanup runner.** Give it the base and [cleanup](references/cleanup.md).
4. **Rule runners**, one per group, in the profile's order. Before each, probe its group:

   ```bash
   <this skill>/scripts/check.js --base <base> --only <group>
   ```

   Read only the last line. With no findings, start no runner for that group. Otherwise give a new runner the base, the group's name, [rule runner](references/rule-runner.md), and the group's page from the profile (`.ayanostack/pristine/groups/<group>.md`).
5. **Gate.** Run [the gate](references/gate.md) yourself. It is the only step that decides whether the work is done.
6. **Report.** Say what was built, the causes the rule runners found and how each was fixed, the gate's result, and anything a runner escalated. Write it as [plain replies](../ayanostack/references/plain-replies.md) say. Publishing is a separate request: hand it to [open-pr](../open-pr/SKILL.md).

## Rules for the orchestrator

- Pass each runner its brief and nothing else: no conversation history, and from earlier runners only the list of files they changed and any escalation that concerns it.
- Ask every runner for a report of at most fifteen lines: files changed, what it verified and how, what it left and why.
- A runner that escalates a cause outside the change (shared code, a design-system component, another module) is asking for a decision. Make it, or ask the user, before starting the next runner.
- For a change that fits in one file and a few lines, do steps 2 to 4 yourself, in order. The gate still runs.
