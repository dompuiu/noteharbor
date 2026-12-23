// Exercise format-staged against a throwaway Git repository.
//
// Each case builds a small repo, runs the exported `main` with that root, and
// Checks the working tree, the index, and the exit code. Shared helpers live
// In format-staged-support.js.
import { describe, expect, onTestFinished, test } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import formatStaged from "../format-staged.js";
import formatStagedSupport from "./format-staged-support.js";
import nodePath from "node:path";
import { tmpdir } from "node:os";

const { hasStagedTargets, main, run } = formatStaged,
  {
    checkStaged,
    clearGitEnvironment,
    git,
    index,
    logger,
    makeRepository,
    read,
    repositoryWithFile,
    write,
  } = formatStagedSupport,
  { join } = nodePath;

clearGitEnvironment();

describe("format staged cases", () => {
  test.each(
    /** @type {readonly { readonly file: string, readonly formatted: string, readonly name: string, readonly source: string }[]} */ ([
      {
        file: "a.ts",
        formatted: "const value = { a: 1 };\n",
        name: "formats a staged TypeScript file and re-stages the formatted bytes",
        source: "const value = {a:1};\n",
      },
      {
        file: "a.css",
        formatted: "a {\n  color: red;\n}\n",
        name: "formats a staged stylesheet and re-stages the formatted bytes",
        source: "a{color:red}\n",
      },
      {
        file: "Cargo.toml",
        formatted: 'licenses = ["MIT"]\n',
        name: "formats a staged TOML file and re-stages the formatted bytes",
        source: 'licenses = [\n    "MIT",\n]\n',
      },
    ]),
  )("$name", async ({ file, formatted, source }) => {
    expect.hasAssertions();

    const directory = makeRepository();
    write(directory, file, source);
    git(directory, ["add", file]);

    await expect(main({ log: logger(), root: directory })).resolves.toBe(0);

    expect(read(directory, file)).toBe(formatted);
    expect(index(directory, file)).toBe(formatted);
    expect(git(directory, ["diff", "--name-only"])).toBe("");
  });
});

describe("format staged", () => {
  test("applies Oxfmt options from .oxfmtrc.json", async () => {
    expect.hasAssertions();

    const directory = makeRepository();
    write(
      directory,
      ".oxfmtrc.json",
      '{"printWidth": 20, "sortPackageJson": false}\n',
    );
    write(directory, "a.ts", "const value = { alpha: 1, beta: 2 };\n");
    write(
      directory,
      "package.json",
      '{\n  "version": "1.0.0",\n  "name": "x",\n  "private": true\n}\n',
    );
    git(directory, ["add", "a.ts", "package.json"]);

    await expect(main({ log: logger(), root: directory })).resolves.toBe(0);

    expect(read(directory, "a.ts")).toBe(
      "const value = {\n  alpha: 1,\n  beta: 2,\n};\n",
    );
    expect(read(directory, "package.json")).toBe(
      '{\n  "version": "1.0.0",\n  "name": "x",\n  "private": true\n}\n',
    );
  });

  test("finds a staged target in every language Oxfmt parses", async () => {
    expect.hasAssertions();

    for (const file of [
      "a.css",
      "b.json",
      "c.html",
      "d.yaml",
      "e.md",
      "f.toml",
    ]) {
      const directory = makeRepository();
      write(directory, file, "");
      git(directory, ["add", file]);

      await expect(hasStagedTargets({ root: directory })).resolves.toBe(true);
    }
  });

  test("finds no target when no staged file is an Oxfmt target", async () => {
    expect.hasAssertions();

    const directory = makeRepository();
    write(directory, "notes.txt", "plain text\n");
    git(directory, ["add", "notes.txt"]);

    await expect(hasStagedTargets({ root: directory })).resolves.toBe(false);
  });

  test("answers 0, 1, and 2 for --check-staged", async () => {
    expect.hasAssertions();

    const withTarget = repositoryWithFile("a.css", "a{color:red}\n"),
      withoutTarget = repositoryWithFile("notes.txt", "plain text\n"),
      notARepository = mkdtempSync(join(tmpdir(), "format-staged-"));
    onTestFinished(() => {
      rmSync(notARepository, { force: true, recursive: true });
    });

    await expect(checkStaged(withTarget)).resolves.toBe(0);
    await expect(checkStaged(withoutTarget)).resolves.toBe(1);
    await expect(checkStaged(notARepository)).resolves.toBe(2);
  });

  test("rejects a path or an unknown option with --check-staged", async () => {
    expect.hasAssertions();

    const directory = makeRepository(),
      log = logger();

    await expect(
      run({ argv: ["--check-staged", "a.css"], log, root: directory }),
    ).resolves.toBe(2);
    await expect(
      run({ argv: ["--unknown"], log, root: directory }),
    ).resolves.toBe(2);
    expect(log.lines.join("\n")).toMatch(/unknown option --unknown/);
  });

  test("finds no target in a staged path ignorePatterns lists", async () => {
    expect.hasAssertions();

    const directory = makeRepository();
    write(directory, ".oxfmtrc.json", '{"ignorePatterns":["a.css"]}\n');
    write(directory, "a.css", "a{color:red}\n");
    git(directory, ["add", "a.css"]);

    await expect(hasStagedTargets({ root: directory })).resolves.toBe(false);
  });

  test("refuses a staged file that also has unstaged changes", async () => {
    expect.hasAssertions();

    const directory = makeRepository(),
      log = logger();
    write(directory, "a.ts", "const value = {a:1};\n");
    git(directory, ["add", "a.ts"]);
    write(directory, "a.ts", "const value = {b:2};\n");

    await expect(main({ log, root: directory })).resolves.toBe(1);
    expect(log.lines.join("\n")).toMatch(/a\.ts has unstaged changes/);
    expect(read(directory, "a.ts")).toBe("const value = {b:2};\n");
    expect(index(directory, "a.ts")).toBe("const value = {a:1};\n");
  });
});
