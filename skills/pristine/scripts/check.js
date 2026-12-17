#!/usr/bin/env node
// The deterministic gate of the `pristine` skill. It runs the rules of the repo's own profile
// (.ayanostack/pristine/) and writes nothing.
//
//   check.js [--base <rev>] [--only <groups>] [--all] [--json] [--groups] [paths…]
//
// Run from inside a repo or worktree. By default it checks the source files that differ from the
// merge base with --base (the profile's `base`, working tree included) and reports only findings
// that touch changed lines. --all reports every finding in the files. --groups lists the profile's
// groups. Exit 0 clean, 1 blocking findings, 2 usage or tooling error, 3 no profile.
const { execFileSync, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const args = process.argv.slice(2);
const options = { base: null, only: null, all: false, json: false, groups: false, paths: [] };
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === "--base") options.base = args[++i];
  else if (arg === "--only") options.only = args[++i].split(",");
  else if (arg === "--all") options.all = true;
  else if (arg === "--json") options.json = true;
  else if (arg === "--groups") options.groups = true;
  else if (arg === "--help" || arg === "-h") {
    console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 11).join("\n").replace(/^\/\/ ?/gm, ""));
    process.exit(0);
  } else options.paths.push(arg);
}

function fail(message, code = 2) {
  console.error(message);
  process.exit(code);
}
const git = (...argv) => execFileSync("git", argv, { encoding: "utf8", maxBuffer: 1 << 28 }).trim();
const lines = (text) => (text ? text.split("\n").filter(Boolean) : []);

let root;
try {
  root = git("rev-parse", "--show-toplevel");
} catch {
  fail("Not inside a git repository.");
}
const cwd = process.cwd();
process.chdir(root);

// A worktree has no ignored files of its own: fall back to the main checkout's profile.
const mainRoot = path.dirname(git("rev-parse", "--path-format=absolute", "--git-common-dir"));
const profileHome = [root, mainRoot].find((dir) => fs.existsSync(path.join(dir, ".ayanostack/pristine/check.json")));
if (!profileHome) fail("No pristine profile (.ayanostack/pristine/check.json). Build one with the skill's survey mode.", 3);
const profileDir = path.join(profileHome, ".ayanostack/pristine");
let profile;
try {
  profile = JSON.parse(fs.readFileSync(path.join(profileDir, "check.json"), "utf8"));
} catch (error) {
  fail(`Cannot read ${profileDir}/check.json: ${error.message}`);
}

const groups = profile.groups ?? [];
if (groups.length === 0) fail("The profile declares no groups.");
if (options.groups) {
  for (const group of groups) console.log(`${group.name}\t${group.blocking === false ? "advisory" : "blocking"}`);
  process.exit(0);
}
const groupNames = groups.map((group) => group.name);
const only = options.only ?? groupNames;
const unknown = only.filter((name) => !groupNames.includes(name));
if (unknown.length > 0) fail(`Unknown group: ${unknown.join(", ")}. Groups: ${groupNames.join(", ")}.`);
const groupOfRule = new Map(groups.flatMap((group) => (group.rules ?? []).map((rule) => [rule, group.name])));
const blockingGroup = new Map(groups.map((group) => [group.name, group.blocking !== false]));

const extensions = profile.extensions ?? [".ts", ".tsx"];
const testPatterns = (profile.tests ?? ["\\.(spec|test)\\.[cm]?[jt]sx?$"]).map((source) => new RegExp(source));
const isTest = (file) => testPatterns.some((pattern) => pattern.test(file));
const isSource = (file) => extensions.some((ext) => file.endsWith(ext)) && !file.endsWith(".d.ts") && fs.existsSync(file);
const tools = path.resolve(profileHome, profile.tools ?? ".");

const base = options.base ?? process.env.PRISTINE_BASE ?? profile.base ?? "origin/main";
let mergeBase;
try {
  mergeBase = git("merge-base", base, "HEAD");
} catch {
  fail(`Cannot find a merge base with ${base}. Pass --base <rev>.`);
}

const untracked = new Set(lines(git("ls-files", "--others", "--exclude-standard")));
const added = new Set([...lines(git("diff", "--name-only", "-M", "--diff-filter=A", mergeBase)), ...untracked]);
const changed = [...new Set([...lines(git("diff", "--name-only", "-M", "--diff-filter=AMR", mergeBase)), ...untracked])];
// A moved file is compared with its old path: moving old code does not make it new.
const movedFrom = new Map(
  lines(git("diff", "--name-status", "-M", "--diff-filter=R", mergeBase)).map((line) => {
    const [, from, to] = line.split("\t");
    return [to, from];
  }),
);

let files;
if (options.paths.length > 0) {
  const wanted = options.paths.map((p) => path.relative(root, path.resolve(cwd, p)).replace(/\/$/, ""));
  const under = (file) => wanted.some((p) => p === "" || file === p || file.startsWith(`${p}/`));
  const pool = options.all ? [...lines(git("ls-files", "--", ...wanted.map((p) => p || "."))), ...untracked] : changed;
  files = [...new Set(pool)].filter((file) => under(file) && isSource(file));
} else {
  files = (options.all ? lines(git("ls-files")) : changed).filter(isSource);
}
if (files.length === 0) {
  console.log(options.json ? "[]" : `pristine: no source files to check against ${base}.`);
  process.exit(0);
}

/** Line ranges added or modified in the file, or null when every line counts. */
function changedRanges(file) {
  if (options.all || untracked.has(file)) return null;
  const from = movedFrom.get(file);
  if (!from && added.has(file)) return null;
  const ranges = [];
  for (const line of lines(git("diff", "-U0", "-M", mergeBase, "--", ...(from ? [from, file] : [file])))) {
    const hunk = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (!hunk) continue;
    const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
    if (count > 0) ranges.push([Number(hunk[1]), Number(hunk[1]) + count - 1]);
  }
  return ranges;
}
const rangesOf = new Map(files.map((file) => [file, changedRanges(file)]));
const touches = (file, start, end) => {
  const ranges = rangesOf.get(file);
  return ranges === null || ranges.some(([from, to]) => start <= to && (end ?? start) >= from);
};

const findings = [];
const broken = [];
const unmapped = new Set();
function add(file, line, endLine, rule, message, group = groupOfRule.get(rule)) {
  if (!group) {
    unmapped.add(rule);
    return;
  }
  if (only.includes(group) && touches(file, line, endLine)) findings.push({ group, file, line, rule, message });
}

const env = { ...process.env, PRISTINE_SKILL: __dirname, PRISTINE_TOOLS: tools, PRISTINE_ROOT: root };

if (profile.eslint) {
  const eslintBin = path.join(tools, "node_modules/.bin/eslint");
  if (!fs.existsSync(eslintBin)) fail(`No eslint in ${tools}/node_modules (the profile's "tools").`);
  if (!fs.existsSync("node_modules")) fail("This checkout has no node_modules: types would not resolve.");
  const run = spawnSync(
    eslintBin,
    ["--no-config-lookup", "-c", path.join(profileDir, profile.eslint), "--no-warn-ignored", "-f", "json", ...files],
    { encoding: "utf8", maxBuffer: 1 << 28, env },
  );
  let report;
  try {
    report = JSON.parse(run.stdout);
  } catch {
    fail(`eslint did not run:\n${run.stderr || run.stdout}`);
  }
  for (const result of report) {
    const file = path.relative(root, result.filePath);
    for (const message of result.messages) {
      if (message.fatal || !message.ruleId) broken.push(`${file}:${message.line ?? 1}  ${message.message}`);
      else add(file, message.line, message.endLine, message.ruleId, message.message);
    }
  }
}

// Other tools (a compiler flag, a type checker, a script): each prints findings a pattern can read.
for (const command of profile.commands ?? []) {
  if (!only.includes(command.group)) continue;
  const mine = files.filter((file) => command.tests === true || !isTest(file));
  if (mine.length === 0) continue;
  const text = command.run.replaceAll("{tools}", tools).replaceAll("{files}", mine.map((f) => `'${f}'`).join(" "));
  const run = spawnSync("sh", ["-c", text], { encoding: "utf8", maxBuffer: 1 << 28, env });
  const pattern = new RegExp(command.pattern);
  for (const line of lines(`${run.stdout}\n${run.stderr}`)) {
    const hit = pattern.exec(line);
    if (!hit?.groups) continue;
    const file = path.isAbsolute(hit.groups.file) ? path.relative(root, hit.groups.file) : hit.groups.file;
    if (mine.includes(file)) add(file, Number(hit.groups.line), undefined, command.rule, hit.groups.message, command.group);
  }
}

const blocking = findings.filter((finding) => blockingGroup.get(finding.group)).length + broken.length + unmapped.size;
if (options.json) {
  console.log(JSON.stringify(findings, null, 2));
} else {
  for (const group of groupNames) {
    const mine = findings.filter((finding) => finding.group === group);
    if (mine.length === 0) continue;
    console.log(`\n== ${group}${blockingGroup.get(group) ? "" : " (advisory)"}: ${mine.length}`);
    for (const f of mine) console.log(`${f.file}:${f.line}  ${f.rule}  ${f.message}`);
  }
  if (broken.length > 0) console.log(`\n== could not parse: ${broken.length}\n${broken.join("\n")}`);
  if (unmapped.size > 0) console.log(`\n== rules with no group in check.json (fix the profile): ${[...unmapped].join(", ")}`);
  const scope = `${files.length} file(s), ${options.all ? "every line" : `lines changed since ${base}`}`;
  console.log(`\npristine: ${blocking} blocking, ${findings.filter((finding) => !blockingGroup.get(finding.group)).length} advisory — ${scope}.`);
}
process.exit(blocking > 0 ? 1 : 0);
