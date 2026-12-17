// Helpers for a profile's eslint.config.js. Load it through the path the checker exports:
//   const { restrict, stub, requireTool } = require(require("node:path").join(process.env.PRISTINE_SKILL, "rules.js"));
const path = require("node:path");
const { createRequire } = require("node:module");

/** `require` from the checkout that holds the lint tooling (the profile's `tools`). */
const requireTool = createRequire(path.join(process.env.PRISTINE_TOOLS || process.cwd(), "package.json"));

/** A rule made of AST selectors, each with its message: restrict([[selector, message], …]). */
const restrict = (entries) => ({
  meta: { type: "problem", schema: [] },
  create(context) {
    const visitors = {};
    for (const [selector, message] of entries) {
      visitors[selector] = (node) => context.report({ node, message });
    }
    return visitors;
  },
});

/** A plugin whose rules do nothing, for `eslint-disable` comments that name rules not loaded here. */
const stub = (...names) => ({ rules: Object.fromEntries(names.map((name) => [name, { create: () => ({}) }])) });

module.exports = { requireTool, restrict, stub };
