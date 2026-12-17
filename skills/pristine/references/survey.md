# Survey: build or refresh a pristine profile

The profile turns the repo's conventions into rules a tool can check, and records the causes behind the findings they produce. Build it from the repository and from what the user decides, not from general style advice. Write it to `.ayanostack/pristine/` in the repo, using the [profile template](profile-template.md).

The profile is personal and never committed. Before writing, run [personal-path.sh](../../ayanostack/scripts/personal-path.sh) on `.ayanostack/pristine/check.json`. If it refuses, add `.ayanostack/` to the user's global gitignore (`git config --global core.excludesFile`), not to the repo's `.gitignore`, and say so. Do not create a branch, commit, or push for it, and do not touch the repo's own lint config, `package.json` or CI.

## 1. Read what the repo already says

Read the repo's agent instructions, its architecture and convention docs, module READMEs, and its lint, formatter and compiler settings. List the conventions that are written down but that nothing checks. List what the repo's own lint and CI already enforce: the profile does not repeat those.

## 2. Find the tooling

The check runs ESLint with a config from the profile, plus any command that prints one finding per line. Find where the tools are installed. A repo without them can borrow them from a sibling checkout through the profile's `tools`. Install nothing in the repo. With no usable tool, say what is missing and stop.

## 3. Propose the rules and let the user choose

Draft candidate rules from step 1 and from what the user asks for. For each, write what it protects and sort it:

- **Prevents defects**: a type escape, logic outside the tested layer, a raw control where an accessible component exists. Blocking.
- **Convention**: where types, helpers and providers live. Blocking, and the page says it is a convention.
- **Proxy**: size and complexity limits. Advisory, never blocking: enforced blindly, they make code worse.

The rules are the user's decisions. Show the list with one line each and what each would flag today, and write only the ones they confirm. A rule that cannot be checked mechanically does not belong here: leave it to review.

## 4. Measure

Write the config and run the check with `--all` on the repo's best recent module and on an old one. The best code should be close to passing. If it is far off, the rule is wrong for this repo or needs an exception: bring that back to the user. Confirm that test files, generated code and vendored code are scoped the way the user wants.

## 5. Write the group pages

Order the groups so earlier fixes do not undo later ones: types first, then placement, then stack-specific groups, then advisory ones. For each group, write its page: each rule with the reason it exists, and the **known causes** found while measuring. Cluster the findings from step 4, trace each cluster to where it starts, and record the cause and its fix at the root. This section is what stops a runner from fixing symptoms, so write it from real findings, with paths.

## 6. Verify the check itself

Run it in each mode: changed lines against the base, `--all` on a path, `--only` per group, and from a worktree. Check that it exits `0` on clean code and `1` on a planted violation of each rule, that it finishes quickly enough to run after every change, and that `git status` is unchanged after it runs.

## 7. Refresh

When the gate reports a cause the pages do not list, add it. When a cause is fixed at the root, remove it. When a rule keeps producing escalations instead of fixes, reconsider the rule with the user.

The profile can name internal modules and paths. It must not contain credentials, client names, personal data, or production identifiers.
