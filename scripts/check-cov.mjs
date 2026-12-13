#!/usr/bin/env node
// Line coverage for the Rust editor server.
//
// Instrumented builds need their own target dir, so coverage never runs from
// the pre-commit hook. Run it by hand before handing off Rust changes:
//
//   pnpm test:cov
//
// The overall floor catches broad regressions. The modules below take
// untrusted input, so each one carries its own floor: a high global number
// must not hide a drop there. Files over PER_FILE_MIN_LINES need their own
// floor too, so a large file cannot ride the aggregate.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const PACKAGE = "editor_server_rust";
const OVERALL_FLOOR = 95;
const MODULES = [
  { name: "archive", path: "/src/archive/", floor: 95 },
  { name: "scrape", path: "/src/scrape/", floor: 95 },
  { name: "images", path: "/src/images.rs", floor: 95 },
];
const PER_FILE_MIN_LINES = 100;
const PER_FILE_FLOOR = 90;

// Files that cannot be measured by this suite, with the reason each one is
// left out of the aggregate and the per-file rule.
const EXEMPTIONS = [
  {
    suffix: "/src/scrape/browser.rs",
    reason:
      "attaches to a live Chrome over CDP via chromiumoxide; there is no unit harness for the browser session",
  },
  {
    suffix: "/src/main.rs",
    reason: "binary wiring only; it starts the server and holds no logic",
  },
];

function cargo(args) {
  return execFileSync("cargo", args, { encoding: "utf8", stdio: ["inherit", "pipe", "inherit"] });
}

function linePercent(lines) {
  return lines.count === 0 ? 0 : (lines.covered / lines.count) * 100;
}

function normalizePath(filename) {
  return filename.replaceAll("\\", "/");
}

function isExempt(file) {
  const path = normalizePath(file.filename);
  return EXEMPTIONS.some(({ suffix }) => path.endsWith(suffix));
}

function sumLines(files, path) {
  const lines = { count: 0, covered: 0 };
  for (const file of files) {
    if (isExempt(file)) continue;
    if (path && !normalizePath(file.filename).includes(path)) continue;
    lines.count += file.summary.lines.count;
    lines.covered += file.summary.lines.covered;
  }
  return lines;
}

function fileLineCount(file) {
  try {
    return readFileSync(file.filename, "utf8").split(/\r?\n/).length;
  } catch {
    return file.summary.lines.count;
  }
}

function perFileFailures(files) {
  return files
    .filter((file) => !isExempt(file))
    .filter((file) => fileLineCount(file) > PER_FILE_MIN_LINES)
    .map((file) => ({
      filename: normalizePath(file.filename).replace(/.*server-rust\//, ""),
      ...file.summary.lines,
      percent: linePercent(file.summary.lines),
    }))
    .filter((file) => file.percent < PER_FILE_FLOOR);
}

function missingExemptions(files) {
  return EXEMPTIONS.filter(
    ({ suffix }) =>
      !files.some((file) => normalizePath(file.filename).endsWith(suffix)),
  );
}

// Run the instrumented suite once, then read the report from the same data.
cargo(["llvm-cov", "-p", PACKAGE, "--no-report"]);

const report = cargo(["llvm-cov", "report", "--json", "--summary-only"]);
const files = JSON.parse(report).data[0].files.filter((file) =>
  normalizePath(file.filename).includes("/server-rust/"),
);
const rows = [
  { name: "overall", ...sumLines(files), floor: OVERALL_FLOOR },
  ...MODULES.map(({ name, path, floor }) => ({
    name,
    ...sumLines(files, path),
    floor,
  })),
].map((row) => ({ ...row, percent: linePercent(row) }));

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

const fileFailures = perFileFailures(files);
if (fileFailures.length > 0) {
  failed += fileFailures.length;
  console.log(`\nFiles over ${PER_FILE_MIN_LINES} lines below ${PER_FILE_FLOOR}%:`);
  for (const file of fileFailures) {
    console.log(
      `${file.filename} ${file.percent.toFixed(1)}%  (${file.covered}/${file.count})`,
    );
  }
}

const unmatchedExemptions = missingExemptions(files);
if (unmatchedExemptions.length > 0) {
  failed += unmatchedExemptions.length;
  console.log("\nExemptions that matched no file:");
  for (const { suffix } of unmatchedExemptions) {
    console.log(`  ${suffix.replace(/^\//, "")}`);
  }
}

console.log("\nExempt:");
for (const { suffix, reason } of EXEMPTIONS) {
  console.log(`  ${suffix.replace(/^\//, "")}: ${reason}`);
}

if (failed > 0) {
  console.error(`${failed} coverage floor(s) missed.`);
  process.exitCode = 1;
}
