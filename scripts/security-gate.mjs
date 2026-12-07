#!/usr/bin/env node
// Security gate — runs before every production build (`prebuild`) and in CI before any deploy.
//
// Why it exists: on 2026-12-02 a site still on next 15.0.3 (React2Shell, GHSA-9qr9-h5gf-34mp) was the
// entry point of a full host compromise that took seven sites down. A framework release inside a
// published advisory range must never be built, let alone deployed. This gate fails closed:
//   1. `next` (installed AND locked) below the floor of its release line  -> refuse.
//   2. any production dependency with a high or critical advisory          -> refuse.
//   3. the advisory database cannot be reached                             -> refuse.
// There is no bypass flag on purpose. To get green: upgrade (`npm install next@<safe> --save-exact`,
// `npm audit fix`), never weaken this file. Raise FLOOR when a new advisory lands; never lower it.
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

// Lowest release per line with no known high/critical advisory (GitHub advisory DB, 2026-12-08).
// Lines not listed below the lowest key are unsupported and refused; newer majors pass step 1
// and are still covered by step 2.
const FLOOR = { 15: "15.5.29", 16: "16.4.5" };

const root = process.cwd();
const failures = [];

function parse(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)(-.+)?$/.exec(String(version).trim());
  if (!m) return null;
  return { major: +m[1], minor: +m[2], patch: +m[3], pre: Boolean(m[4]), raw: version };
}

// A prerelease of X sorts below X, so a canary never satisfies the floor it precedes.
function below(v, floor) {
  const f = parse(floor);
  for (const k of ["major", "minor", "patch"]) {
    if (v[k] !== f[k]) return v[k] < f[k];
  }
  return v.pre;
}

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

function checkNext(label, version) {
  const v = parse(version);
  if (!v) {
    failures.push(`next (${label}) has an unreadable version "${version}"`);
    return;
  }
  const majors = Object.keys(FLOOR).map(Number);
  const floor = FLOOR[v.major];
  if (floor && below(v, floor)) {
    failures.push(`next ${version} (${label}) is below the floor ${floor} for the ${v.major}.x line`);
  } else if (!floor && v.major < Math.min(...majors)) {
    failures.push(`next ${version} (${label}) is on an unsupported line (< ${Math.min(...majors)}.x)`);
  } else {
    console.log(`security-gate: next ${version} (${label}) ok`);
  }
}

const pkg = readJson(join(root, "package.json"));
if (!pkg) {
  console.error("security-gate: no package.json in", root);
  process.exit(1);
}
const declaresNext = Boolean((pkg.dependencies || {}).next || (pkg.devDependencies || {}).next);

if (declaresNext) {
  const lock = readJson(join(root, "package-lock.json"));
  const locked = lock?.packages?.["node_modules/next"]?.version;
  const installed = readJson(join(root, "node_modules", "next", "package.json"))?.version;
  if (!locked && !installed) failures.push("next is declared but neither installed nor locked");
  if (locked) checkNext("package-lock.json", locked);
  if (installed) checkNext("node_modules", installed);
  if (locked && installed && locked !== installed) {
    failures.push(`node_modules has next ${installed} but the lockfile pins ${locked} — run npm ci`);
  }
}

if (!existsSync(join(root, "package-lock.json"))) {
  failures.push("no package-lock.json — npm audit needs a lockfile");
} else {
  const audit = spawnSync("npm", ["audit", "--omit=dev", "--audit-level=high"], {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (audit.status !== 0) {
    failures.push("npm audit --omit=dev --audit-level=high failed (a high/critical advisory, or the advisory DB was unreachable)");
  }
}

if (failures.length) {
  console.error("\nsecurity-gate: REFUSED");
  for (const f of failures) console.error("  - " + f);
  console.error("Fix by upgrading (npm install <pkg>@<safe> --save-exact / npm audit fix). Do not bypass.\n");
  process.exit(1);
}
console.log("security-gate: passed");
