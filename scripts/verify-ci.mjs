#!/usr/bin/env node
/**
 * C04 CI verification script:
 * 1. Verifies .github/workflows/ci.yml only invokes real scripts in package.json.
 * 2. Verifies failure-path nonzero exit propagation on invalid command / lint check.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const rootDir = path.resolve(import.meta.dirname, "..");
const pkg = JSON.parse(readFileSync(path.join(rootDir, "package.json"), "utf8"));
const ciYml = readFileSync(path.join(rootDir, ".github", "workflows", "ci.yml"), "utf8");

const failures = [];
const scriptMatches = [...ciYml.matchAll(/npm run ([a-zA-Z0-9:_-]+)/g)].map((m) => m[1]);
const definedScripts = new Set(Object.keys(pkg.scripts ?? {}));

for (const scriptName of scriptMatches) {
  if (!definedScripts.has(scriptName)) {
    failures.push(`.github/workflows/ci.yml references missing npm script: '${scriptName}'`);
  }
}

if (!ciYml.includes("npm ci")) {
  failures.push(".github/workflows/ci.yml must run npm ci");
}
if (!ciYml.includes("pytest oracle")) {
  failures.push(".github/workflows/ci.yml must run pytest oracle");
}
if (!ciYml.includes("retention-days:")) {
  failures.push(".github/workflows/ci.yml must declare artifact retention-days");
}
if (!ciYml.includes("GITHUB_STEP_SUMMARY")) {
  failures.push(".github/workflows/ci.yml must emit GITHUB_STEP_SUMMARY");
}

// Verify failure path produces nonzero status (eslint on nonexistent target must exit != 0).
let failurePathExitedNonZero = false;
try {
  execFileSync(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["eslint", "__nonexistent_ci_failure_probe__.ts"],
    { cwd: rootDir, stdio: "ignore", shell: process.platform === "win32" }
  );
} catch (err) {
  if (typeof err?.status === "number" && err.status !== 0) {
    failurePathExitedNonZero = true;
  }
}

if (!failurePathExitedNonZero) {
  failures.push("Failure-path probe did not return a nonzero exit status");
}

console.log(
  JSON.stringify(
    {
      referencedScripts: [...new Set(scriptMatches)],
      failurePathExitedNonZero,
      status: failures.length === 0 ? "PASS" : "FAIL",
      failures
    },
    null,
    2
  )
);

if (failures.length > 0) {
  process.exit(1);
}
