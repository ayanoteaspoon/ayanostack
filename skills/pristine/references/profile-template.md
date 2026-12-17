# Pristine profile template

A profile is a folder, `.ayanostack/pristine/`, in the repository. The global gitignore ignores it and it is never committed. Build it with [survey](survey.md).

```
.ayanostack/pristine/
├── check.json          what the check runs, and which rule belongs to which group
├── eslint.config.js    the rules (optional when every rule is a command)
└── groups/
    ├── types.md        one page per group: the rules, why, and the known causes
    └── placement.md
```

## `check.json`

```json
{
  "base": "origin/main",
  "extensions": [".ts", ".tsx"],
  "tests": ["\\.(spec|test)\\.tsx?$", "/testing/"],
  "tools": ".",
  "eslint": "eslint.config.js",
  "groups": [
    { "name": "types", "rules": ["@typescript-eslint/no-explicit-any", "local/no-double-cast", "implicit-any"] },
    { "name": "placement", "rules": ["local/controller-delegates"] },
    { "name": "size", "blocking": false, "rules": ["max-lines", "max-lines-per-function"] }
  ],
  "commands": [
    {
      "group": "types",
      "rule": "implicit-any",
      "run": "{tools}/node_modules/.bin/tsc --noEmit --noImplicitAny --incremental false -p tsconfig.json",
      "pattern": "^(?<file>.+?)\\((?<line>\\d+),\\d+\\): error TS7\\d{3}: (?<message>.*)$"
    }
  ]
}
```

- `base`: the default branch to compare with; `--base` overrides it.
- `tests`: patterns for test files. Commands skip them unless the command sets `"tests": true`. The ESLint config scopes them itself.
- `tools`: the folder whose `node_modules` holds ESLint, relative to the repo root. A repo without lint tooling points at a sibling checkout (`"../other-repo"`).
- `groups`: in the order the rule runners work. Every rule id the check can report must appear in exactly one group; a rule in no group fails the check. `"blocking": false` makes a group advisory.
- `commands`: any other tool. `run` is a shell command from the repo root; `{tools}` and `{files}` are filled in. `pattern` reads one finding per output line through the named groups `file`, `line` and `message`.

## `eslint.config.js`

A flat config. The check exports `PRISTINE_SKILL` (its `scripts` folder) and `PRISTINE_TOOLS`, so the config can load the helpers without knowing where the skill is installed:

```js
const path = require("node:path");
const { restrict, stub, requireTool } = require(path.join(process.env.PRISTINE_SKILL, "rules.js"));

const parser = requireTool("@typescript-eslint/parser");
const tseslint = requireTool("@typescript-eslint/eslint-plugin");
const TESTS = ["**/*.spec.ts", "**/*.test.ts", "**/*.test.tsx"];

const local = {
  rules: {
    "no-double-cast": restrict([
      ["TSAsExpression > TSAsExpression[typeAnnotation.type='TSUnknownKeyword']", "Double cast through `unknown`: type the value or validate its shape."],
    ]),
    "controller-delegates": restrict([
      ["IfStatement", "A controller only delegates: move this into the service."],
    ]),
  },
};

module.exports = [
  { ignores: ["**/node_modules/**", "**/dist/**"] },
  {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: { parser, parserOptions: { projectService: true, tsconfigRootDir: process.cwd() } },
    linterOptions: { reportUnusedDisableDirectives: "off" },
    plugins: { "@typescript-eslint": tseslint, local, prettier: stub("prettier") },
  },
  { files: ["**/*.ts", "**/*.tsx"], ignores: TESTS, rules: { "@typescript-eslint/no-explicit-any": "error", "local/no-double-cast": "error" } },
  { files: ["**/*.controller.ts"], ignores: TESTS, rules: { "local/controller-delegates": "error" } },
];
```

- `restrict` builds a rule from AST selectors, one message each. Give every concern its own rule id: two config blocks that set the same rule for one file do not merge, the later one wins.
- `stub` declares plugins whose rules the repo's `eslint-disable` comments mention but this config does not load.
- A regular expression inside a selector cannot contain `/`.

## `groups/<group>.md`

```markdown
# <group>

<One line: what this group protects.>

## Rules

- **<rule in plain words>.** <Why it exists here. Whether it prevents a defect or is a convention.>

## Known causes

- **<What the findings look like>.** <Where the problem actually starts, with a path, and the fix at that place.>
```
