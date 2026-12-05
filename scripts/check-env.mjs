#!/usr/bin/env node
/**
 * Cross-platform environment and boundary verification script for VeriSpan-AR (C02).
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";

const rootDir = path.resolve(import.meta.dirname, "..");

function runTool(cmd, args) {
  try {
    return execFileSync(cmd, args, {
      cwd: rootDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      shell: process.platform === "win32" && cmd === "npm"
    }).trim();
  } catch (error) {
    return null;
  }
}

function parseMajorMinor(versionStr) {
  const match = String(versionStr ?? "").match(/(\d+)\.(\d+)/);
  if (!match) return null;
  return { major: Number(match[1]), minor: Number(match[2]) };
}

const failures = [];

const nodeVersion = process.version;
const nodeParsed = parseMajorMinor(nodeVersion);
if (!nodeParsed || nodeParsed.major !== 22 || nodeParsed.minor < 12) {
  failures.push(`Unsupported Node.js version: ${nodeVersion} (expected >=22.12.0 <23.0.0)`);
}

const npmVersion = runTool("npm", ["--version"]);
const npmParsed = parseMajorMinor(npmVersion);
if (!npmParsed || npmParsed.major < 8) {
  failures.push(`Unsupported npm version: ${npmVersion ?? "missing"} (expected >=8.19.0)`);
}

const gitVersion = runTool("git", ["--version"]);
if (!gitVersion) {
  failures.push("git is not available on PATH");
}

const gitRoot = runTool("git", ["rev-parse", "--show-toplevel"]);
if (!gitRoot || path.resolve(gitRoot) !== path.resolve(rootDir)) {
  failures.push(`Git root mismatch: expected ${rootDir}, got ${gitRoot ?? "none"}`);
}

const venvPython = process.platform === "win32"
  ? path.join(rootDir, ".venv", "Scripts", "python.exe")
  : path.join(rootDir, ".venv", "bin", "python");

const pythonCmd = existsSync(venvPython) ? venvPython : (process.platform === "win32" ? "python" : "python3");
const pythonVersion = runTool(pythonCmd, ["--version"]);
if (!pythonVersion || !pythonVersion.includes("3.13")) {
  failures.push(`Expected Python 3.13.x, got ${pythonVersion ?? "missing"}`);
}

// Check pure-core dependency invariant: packages/core must never depend on React, Three.js, or DOM packages.
const corePkgPath = path.join(rootDir, "packages", "core", "package.json");
if (existsSync(corePkgPath)) {
  const corePkg = JSON.parse(readFileSync(corePkgPath, "utf8"));
  const allDeps = {
    ...(corePkg.dependencies ?? {}),
    ...(corePkg.devDependencies ?? {}),
    ...(corePkg.peerDependencies ?? {})
  };
  for (const forbidden of ["react", "react-dom", "three", "@types/three", "jsdom"]) {
    if (forbidden in allDeps) {
      failures.push(`Architectural violation: packages/core/package.json must not list ${forbidden}`);
    }
  }
} else {
  failures.push("Missing packages/core/package.json");
}

for (const rel of ["package.json", "package-lock.json", "pyproject.toml", "AGENTS.md", "PLANS.md"]) {
  if (!existsSync(path.join(rootDir, rel))) {
    failures.push(`Missing required file: ${rel}`);
  }
}

const report = {
  os: `${os.type()} ${os.release()} (${os.platform()} ${os.arch()})`,
  rootDir,
  node: nodeVersion,
  npm: npmVersion,
  git: gitVersion,
  gitRoot,
  pythonCmd,
  python: pythonVersion,
  venvPresent: existsSync(venvPython),
  status: failures.length === 0 ? "PASS" : "FAIL",
  failures
};

console.log(JSON.stringify(report, null, 2));
if (failures.length > 0) {
  process.exit(1);
}
