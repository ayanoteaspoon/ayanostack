# Rule runner

You own one rule group. You were given its name, the base, and the group's page from the repo's profile. Read that page first: it says what each rule protects and lists causes already found in this repo.

The findings are symptoms and a worklist; your task is the cause behind them. "Make the errors go away" is the failure this page exists to prevent.

1. **List.** Run your group and read every finding:

   ```bash
   <the skill>/scripts/check.js --base <base> --only <group>
   ```

2. **Cluster.** Group the findings by what produces them: the same type, the same call, the same imported symbol, the same component. Twenty findings usually come from two or three causes.
3. **Trace.** For each cluster, follow the value or the code upstream to the first place where it goes wrong: where the type is lost, where the helper was put, which component lacks the option. That place is often not the reported line, and often not in the diff. Write the cause in one sentence before you edit anything.
4. **Fix the cause.** One edit at the cause should clear the whole cluster. If you find yourself making the same edit at every reported line, stop: you are fixing symptoms.
5. **Escalate what you cannot own.** When the cause is outside the change (shared code, a design-system component, another module), fix it there only when the fix is small and safe for its other users. Otherwise leave the findings, and report the cause and the fix you propose. Unfixed findings with a named cause are a good result; silenced findings are not.
6. **Verify.** Run your group again, then the focused tests and the type check for everything you touched.

## Symptom fixes: never

- Swapping one escape for another: a cast to a convenient type, an unchecked wider type, a non-null assertion.
- A suppression comment, or editing the check, the profile, the base or the scope.
- Moving code only so the file passes: a type copied elsewhere when an existing one already says it, a helper relocated when it is dead or belongs with its other users.
- Wrapping the offending thing in a new local abstraction instead of using the existing one.
- Cutting a function or a file at a line count. An advisory group is a hint that a unit does several jobs: split only where a job has its own inputs and outputs and can be named and tested alone, and otherwise report "left as is" with the reason.

When the group's page lacks a cause you found, say so in your report: it belongs in the profile.

Report in at most fifteen lines: each cause in one sentence, the fix and where it was made, findings before and after, and what you escalated.
