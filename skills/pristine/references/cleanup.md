# Cleanup runner

Work on the diff against the base you were given, working tree included. Change no behavior.

1. Apply [simplify-diff](../../simplify-diff/SKILL.md): cut what nothing needs, reuse what the repo already has.
2. Apply [no-comments](../../no-comments/SKILL.md): remove narration, keep the comments that explain why.
3. Run the focused tests for the files you edited. Restore any cut that changes behavior.

Do not run `check.js` and do not fix rule findings: other runners own those.

Report in at most fifteen lines: what you removed or reused, what you kept and why, and the tests you ran.
