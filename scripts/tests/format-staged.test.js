// Exercise format-staged against a throwaway Git repository.
//
// Each case builds a small repo, runs the exported `main` with that root, and
// Checks the working tree, the index, and the exit code. The commit hook does
// Not run this suite, so `pnpm test:scripts` is the entry point.
import { hasStagedTargets, main, run } from "../format-staged.js";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { test } from "node:test";
import { tmpdir } from "node:os";

/** @typedef {import("node:test").TestContext} TestContext */

// The commit hook exports the real repository's Git environment. Clear it so
// Every case builds and inspects its own throwaway repository instead.
for (const key of [
  "GIT_DIR",
  "GIT_WORK_TREE",
  "GIT_INDEX_FILE",
  "GIT_COMMON_DIR",
  "GIT_OBJECT_DIRECTORY",
  "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  "GIT_PREFIX",
]) {
  delete process.env[key];
}

/**
 * @param {string} cwd
 * @param {string[]} args
 * @returns {string}
 */
function git(cwd, args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

/**
 * @param {TestContext} t
 * @returns {string}
 */
function makeRepo(t) {
  const dir = mkdtempSync(join(tmpdir(), "format-staged-"));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  git(dir, ["init", "-q"]);
  git(dir, ["config", "user.email", "format-staged@example.com"]);
  git(dir, ["config", "user.name", "format staged"]);
  write(dir, ".oxfmtrc.json", "{}\n");
  return dir;
}

/**
 * @param {string} dir
 * @param {string} file
 * @param {string} content
 * @returns {void}
 */
function write(dir, file, content) {
  writeFileSync(join(dir, file), content);
}

/**
 * @param {string} dir
 * @param {string} file
 * @returns {string}
 */
function read(dir, file) {
  return readFileSync(join(dir, file), "utf8");
}

/**
 * @param {string} dir
 * @param {string} file
 * @returns {string}
 */
function index(dir, file) {
  return git(dir, ["show", `:${file}`]);
}

/**
 * @returns {{
 *   lines: string[],
 *   log: (line: string) => number,
 *   error: (line: string) => number,
 * }}
 */
function logger() {
  const lines = /** @type {string[]} */ ([]);
  return {
    error: (line) => lines.push(line),
    lines,
    log: (line) => lines.push(line),
  };
}

/**
 * @param {TestContext} t
 * @param {string} file
 * @param {string} content
 * @returns {string}
 */
function repoWithFile(t, file, content) {
  const dir = makeRepo(t);
  write(dir, file, content);
  git(dir, ["add", file]);
  return dir;
}

/**
 * @param {string} root
 * @returns {Promise<number>}
 */
async function checkStaged(root) {
  return await run(["--check-staged"], { log: logger(), root });
}

// `node:test` owns the returned promise; void satisfies no-floating-promises
// Without changing how the runner schedules the case.
for (const [name, file, source, formatted] of [
  [
    "formats a staged TypeScript file and re-stages the formatted bytes",
    "a.ts",
    "const value = {a:1};\n",
    "const value = { a: 1 };\n",
  ],
  [
    "formats a staged stylesheet and re-stages the formatted bytes",
    "a.css",
    "a{color:red}\n",
    "a {\n  color: red;\n}\n",
  ],
  [
    "formats a staged TOML file and re-stages the formatted bytes",
    "Cargo.toml",
    'licenses = [\n    "MIT",\n]\n',
    'licenses = ["MIT"]\n',
  ],
]) {
  void test(name, async (t) => {
    const dir = makeRepo(t);
    write(dir, file, source);
    git(dir, ["add", file]);

    assert.equal(await main({ log: logger(), root: dir }), 0);

    assert.equal(read(dir, file), formatted);
    assert.equal(index(dir, file), formatted);
    assert.equal(git(dir, ["diff", "--name-only"]), "");
  });
}

void test("applies Oxfmt options from .oxfmtrc.json", async (t) => {
  const dir = makeRepo(t);
  write(dir, ".oxfmtrc.json", '{"printWidth": 20, "sortPackageJson": false}\n');
  write(dir, "a.ts", "const value = { alpha: 1, beta: 2 };\n");
  write(
    dir,
    "package.json",
    '{\n  "version": "1.0.0",\n  "name": "x",\n  "private": true\n}\n',
  );
  git(dir, ["add", "a.ts", "package.json"]);

  assert.equal(await main({ log: logger(), root: dir }), 0);

  assert.equal(
    read(dir, "a.ts"),
    "const value = {\n  alpha: 1,\n  beta: 2,\n};\n",
  );
  assert.equal(
    read(dir, "package.json"),
    '{\n  "version": "1.0.0",\n  "name": "x",\n  "private": true\n}\n',
  );
});

void test("finds a staged target in every language Oxfmt parses", async (t) => {
  for (const file of [
    "a.css",
    "b.json",
    "c.html",
    "d.yaml",
    "e.md",
    "f.toml",
  ]) {
    const dir = makeRepo(t);
    write(dir, file, "");
    git(dir, ["add", file]);

    assert.equal(await hasStagedTargets({ root: dir }), true, file);
  }
});

void test("finds no target when no staged file is an Oxfmt target", async (t) => {
  const dir = makeRepo(t);
  write(dir, "notes.txt", "plain text\n");
  git(dir, ["add", "notes.txt"]);

  assert.equal(await hasStagedTargets({ root: dir }), false);
});

void test("answers 0, 1, and 2 for --check-staged", async (t) => {
  const withTarget = repoWithFile(t, "a.css", "a{color:red}\n"),
    withoutTarget = repoWithFile(t, "notes.txt", "plain text\n"),
    notARepo = mkdtempSync(join(tmpdir(), "format-staged-"));
  t.after(() => rmSync(notARepo, { force: true, recursive: true }));
  assert.equal(await checkStaged(withTarget), 0);
  assert.equal(await checkStaged(withoutTarget), 1);
  assert.equal(await checkStaged(notARepo), 2);
});

void test("rejects a path or an unknown option with --check-staged", async (t) => {
  const dir = makeRepo(t),
    log = logger();

  assert.equal(await run(["--check-staged", "a.css"], { log, root: dir }), 2);
  assert.equal(await run(["--unknown"], { log, root: dir }), 2);
  assert.match(log.lines.join("\n"), /unknown option --unknown/);
});

void test("finds no target in a staged path ignorePatterns lists", async (t) => {
  const dir = makeRepo(t);
  write(dir, ".oxfmtrc.json", '{"ignorePatterns":["a.css"]}\n');
  write(dir, "a.css", "a{color:red}\n");
  git(dir, ["add", "a.css"]);

  assert.equal(await hasStagedTargets({ root: dir }), false);
});

void test("refuses a staged file that also has unstaged changes", async (t) => {
  const dir = makeRepo(t);
  write(dir, "a.ts", "const value = {a:1};\n");
  git(dir, ["add", "a.ts"]);
  write(dir, "a.ts", "const value = {b:2};\n");

  {
    const log = logger();
    assert.equal(await main({ log, root: dir }), 1);

    assert.match(log.lines.join("\n"), /a\.ts has unstaged changes/);
  }
  assert.equal(read(dir, "a.ts"), "const value = {b:2};\n");
  assert.equal(index(dir, "a.ts"), "const value = {a:1};\n");
});

void test("skips a staged file that ignorePatterns lists", async (t) => {
  const dir = makeRepo(t);
  write(dir, ".oxfmtrc.json", '{"ignorePatterns":["ignored.ts"]}\n');
  write(dir, "ignored.ts", "const value = {a:1};\n");
  git(dir, ["add", "ignored.ts"]);

  assert.equal(await main({ log: logger(), root: dir }), 0);

  assert.equal(read(dir, "ignored.ts"), "const value = {a:1};\n");
  assert.equal(index(dir, "ignored.ts"), "const value = {a:1};\n");
});

void test("skips a staged file Oxfmt does not support", async (t) => {
  const dir = makeRepo(t);
  write(dir, "notes.txt", "plain text\n");
  git(dir, ["add", "notes.txt"]);

  assert.equal(await main({ log: logger(), root: dir }), 0);

  assert.equal(read(dir, "notes.txt"), "plain text\n");
  assert.equal(index(dir, "notes.txt"), "plain text\n");
});

void test("leaves an unstaged file alone when formatting the index", async (t) => {
  const dir = makeRepo(t);
  write(dir, "staged.ts", "const value = {a:1};\n");
  write(dir, "unstaged.ts", "const other = {b:2};\n");
  git(dir, ["add", "staged.ts"]);

  assert.equal(await main({ log: logger(), root: dir }), 0);

  assert.equal(read(dir, "staged.ts"), "const value = { a: 1 };\n");
  assert.equal(read(dir, "unstaged.ts"), "const other = {b:2};\n");
  assert.equal(git(dir, ["diff", "--cached", "--name-only"]), "staged.ts\n");
});

void test("reports a staged file that is already formatted", async (t) => {
  const dir = makeRepo(t);
  write(dir, "a.ts", "const value = { a: 1 };\n");
  git(dir, ["add", "a.ts"]);
  {
    const log = logger();

    assert.equal(await main({ log, root: dir }), 0);

    assert.match(log.lines.join("\n"), /nothing to change/);
  }
  assert.equal(git(dir, ["diff", "--name-only"]), "");
});

void test("skips a staged deletion", async (t) => {
  const dir = makeRepo(t);
  write(dir, "gone.ts", "const value = { a: 1 };\n");
  git(dir, ["add", "gone.ts"]);
  git(dir, ["commit", "-qm", "add gone"]);
  git(dir, ["rm", "-q", "gone.ts"]);

  assert.equal(await main({ log: logger(), root: dir }), 0);

  assert.equal(git(dir, ["diff", "--cached", "--name-only"]), "gone.ts\n");
  assert.equal(git(dir, ["diff", "--name-only"]), "");
});

void test("formats explicit paths without touching the index", async (t) => {
  const dir = makeRepo(t);
  write(dir, "a.ts", "const value = {a:1};\n");
  git(dir, ["add", "a.ts"]);

  {
    const explicit = [join(dir, "a.ts")];
    assert.equal(await main({ explicit, log: logger(), root: dir }), 0);
  }

  assert.equal(read(dir, "a.ts"), "const value = { a: 1 };\n");
  assert.equal(index(dir, "a.ts"), "const value = {a:1};\n");
});

void test("reports an explicit path Oxfmt does not support", async (t) => {
  const dir = makeRepo(t);
  write(dir, "notes.txt", "plain text\n");
  {
    const log = logger();

    assert.equal(
      await main({ explicit: [join(dir, "notes.txt")], log, root: dir }),
      0,
    );

    assert.match(log.lines.join("\n"), /skipping .*notes\.txt/);
  }
  assert.equal(read(dir, "notes.txt"), "plain text\n");
});

void test("fails on an explicit path that is not a file", async (t) => {
  const dir = makeRepo(t),
    missing = join(dir, "missing.ts");

  await assert.rejects(
    main({ explicit: [missing], log: logger(), root: dir }),
    /missing\.ts is not a file/,
  );
});

void test("refuses an explicit path outside the repository", async (t) => {
  const dir = makeRepo(t),
    outside = join(tmpdir(), "outside-format-staged.ts");

  await assert.rejects(
    main({ explicit: [outside], log: logger(), root: dir }),
    /is outside/,
  );
});

void test("writes nothing when Oxfmt cannot parse one staged file", async (t) => {
  const dir = makeRepo(t);
  write(dir, "a-good.ts", "const value = {a:1};\n");
  write(dir, "z-bad.ts", "const = ;\n");
  git(dir, ["add", "a-good.ts", "z-bad.ts"]);

  assert.equal(await main({ log: logger(), root: dir }), 1);

  assert.equal(read(dir, "a-good.ts"), "const value = {a:1};\n");
  assert.equal(index(dir, "a-good.ts"), "const value = {a:1};\n");
});
