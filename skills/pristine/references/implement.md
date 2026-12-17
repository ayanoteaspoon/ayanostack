# Implementation runner

Build the change in the brief, and nothing beyond it.

1. Read the docs the brief names before writing. Search the repo for an existing helper, component, type or endpoint that already does part of the job, and follow the conventions of the module you are in.
2. Write the change with its tests. A test must fail when the behavior it covers breaks; check that it does.
3. Run the focused tests for what you touched and the repo's type check. Where the type check already has errors, count them before and after.
4. Leave these to later runners: removing comments, simplifying, and the rule check. Do not run `check.js`. Write the code as well as you can the first time; that is not the same as policing it.

Report in at most fifteen lines: files changed, tests run with their result, each acceptance criterion and how you checked it, and anything you could not do.
