#!/usr/bin/env node
// Line coverage for the Rust editor server.
//
// Instrumented builds need their own target dir, so coverage never runs from
// the pre-commit hook. Run it by hand before handing off Rust changes:
//
//   pnpm check:cov
//
// The overall floor catches broad regressions. The modules below take
// untrusted input, so each one carries its own floor: a high global number
// must not hide a drop there.

import { execFileSync } from "node:child_process";

const PACKAGE = "editor_server_rust";
const OVERALL_FLOOR = 80;
// Baseline when the gate landed, December 2026: 87.7 overall, 87.8 archive,
// 78.3 scrape, 94.4 images.
const MODULES = [
  { name: "archive", path: "/src/archive/", floor: 85 },
  { name: "scrape", path: "/src/scrape/", floor: 75 },
  { name: "images", path: "/src/images.rs", floor: 90 },
];

function cargo(args, stdio = ["inherit", "pipe", "inherit"]) {
  return execFileSync("cargo", args, { encoding: "utf8", stdio });
}

function linePercent(lines) {
  return lines.count === 0 ? 0 : (lines.covered / lines.count) * 100;
}

function normalizePath(filename) {
  return filename.replaceAll("\\", "/");
}

function moduleLines(files, path) {
  const lines = { count: 0, covered: 0 };
  for (const file of files) {
    if (!normalizePath(file.filename).includes(path)) continue;
    lines.count += file.summary.lines.count;
    lines.covered += file.summary.lines.covered;
  }
  return lines;
}

// Run the instrumented suite once, then read the report from the same data.
cargo(["llvm-cov", "-p", PACKAGE, "--no-report"], "inherit");

let gateError;
let report;
try {
  report = cargo([
    "llvm-cov",
    "report",
    "--json",
    "--summary-only",
    "--fail-under-lines",
    String(OVERALL_FLOOR),
  ]);
} catch (error) {
  // cargo-llvm-cov writes the report before failing the overall floor.
  if (typeof error.stdout !== "string" || error.stdout.trim() === "") {
    throw error;
  }
  gateError = error;
  report = error.stdout;
}

const [{ files, totals }] = JSON.parse(report).data;
const rows = [
  { name: "overall", ...totals.lines, percent: linePercent(totals.lines), floor: OVERALL_FLOOR },
  ...MODULES.map(({ name, path, floor }) => {
    const lines = moduleLines(files, path);
    return { name, ...lines, percent: linePercent(lines), floor };
  }),
];

console.log(`Rust line coverage (${PACKAGE})`);
let failed = 0;
for (const row of rows) {
  const ok = row.percent >= row.floor;
  if (!ok) failed += 1;
  const counts = row.count === 0 ? "no files matched" : `${row.covered}/${row.count}`;
  console.log(
    `${row.name.padEnd(8)} ${row.percent.toFixed(1).padStart(5)}%  ` +
      `(${counts})  floor ${row.floor}%  ${ok ? "ok" : "FAIL"}`,
  );
}

if (failed > 0) {
  console.error(`${failed} coverage floor(s) missed.`);
  process.exitCode = 1;
} else if (gateError) {
  // The rows pass but cargo still refused the report: do not hide that.
  throw gateError;
}
