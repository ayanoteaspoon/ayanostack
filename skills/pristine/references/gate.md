# The gate

Run by the orchestrator, last, on the final state of the checkout.

1. The pristine check, every group, against the real base:

   ```bash
   <the skill>/scripts/check.js --base <base>
   ```

   It reads the files that differ from the merge base, working tree included, and reports the findings that touch changed lines, so old code is held to the bar only where the change touches it. In `repair` mode add the paths and `--all`. Exit `0` passes. Advisory groups never block.
2. The repo's own required checks from the project's `AGENTS.md`, on the touched paths: lint, the type check and the tests.

When the check fails, start a new [rule runner](rule-runner.md) for the failing group, then run the gate again. After two rounds, stop and report the findings that remain as blockers, each with its cause.

The gate passes only as written. Do not narrow it with `--only`, change the base, skip a file, or edit the check or the profile to get through. A finding whose cause someone has to decide on is reported as open, not waved through. When a runner reported a cause the profile does not list, add it to that group's page after the gate, so the next runner starts from it.
