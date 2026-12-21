// Exercise format-staged against a throwaway Git repository.
//
// Each case builds a small repo, runs the exported `main` with that root, and
// Checks the working tree, the index, and the exit code. The commit hook does
// Not run this suite, so `pnpm test:scripts` is the entry point.
import { describe, expect, onTestFinished, test } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import formatStaged from "../format-staged.js";
import nodePath from "node:path";
import { tmpdir } from "node:os";

const functions = {
    /**
     * @param {string} root
     * @returns {Promise<number>}
     */
    checkStaged: async function checkStaged(root) {
      return await run(["--check-staged"], { log: logger(), root });
    },
    /**
     * @param {string} cwd
     * @param {string[]} args
     * @returns {string}
     */
    git: function git(cwd, args) {
      return execFileSync("git", args, {
        cwd,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
    },
    /**
     * @param {string} dir
     * @param {string} file
     * @returns {string}
     */
    index: function index(dir, file) {
      return git(dir, ["show", `:${file}`]);
    },
    /**
     * @returns {{   lines: string[],   log: (line: string) => number,   error: (line: string) => number, }}
     */
    logger: function logger() {
      const lines = /** @type {string[]} */ ([]);
      return {
        error: (line) => lines.push(line),
        lines,
        log: (line) => lines.push(line),
      };
    },
    makeRepo: function makeRepo() {
      const dir = mkdtempSync(join(tmpdir(), "format-staged-"));
      onTestFinished(() => rmSync(dir, { force: true, recursive: true }));
      git(dir, ["init", "-q"]);
      git(dir, ["config", "user.email", "format-staged@example.com"]);
      git(dir, ["config", "user.name", "format staged"]);
      write(dir, ".oxfmtrc.json", "{}\n");
      return dir;
    },
    /**
     * @param {string} dir
     * @param {string} file
     * @returns {string}
     */
    read: function read(dir, file) {
      return readFileSync(join(dir, file), "utf8");
    },
    /**
     * @param {string} file
     * @param {string} content
     * @returns {string}
     */
    repoWithFile: function repoWithFile(file, content) {
      const dir = makeRepo();
      write(dir, file, content);
      git(dir, ["add", file]);
      return dir;
    },
    /**
     * @param {string} dir
     * @param {string} file
     * @param {string} content
     * @returns {void}
     */
    write: function write(dir, file, content) {
      writeFileSync(join(dir, file), content);
    },
  },
  { checkStaged, git, index, logger, makeRepo, read, repoWithFile, write } =
    functions,
  { hasStagedTargets, main, run } = formatStaged,
  { join } = nodePath;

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

describe("format staged cases", () => {
  test.each(
    /** @type {Array<{ file: string, formatted: string, name: string, source: string }>} */ ([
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

    const dir = makeRepo();
    write(dir, file, source);
    git(dir, ["add", file]);

    await expect(main({ log: logger(), root: dir })).resolves.toBe(0);

    expect(read(dir, file)).toBe(formatted);
    expect(index(dir, file)).toBe(formatted);
    expect(git(dir, ["diff", "--name-only"])).toBe("");
  });
});

describe("format staged", () => {
  test("applies Oxfmt options from .oxfmtrc.json", async () => {
    expect.hasAssertions();

    const dir = makeRepo();
    write(
      dir,
      ".oxfmtrc.json",
      '{"printWidth": 20, "sortPackageJson": false}\n',
    );
    write(dir, "a.ts", "const value = { alpha: 1, beta: 2 };\n");
    write(
      dir,
      "package.json",
      '{\n  "version": "1.0.0",\n  "name": "x",\n  "private": true\n}\n',
    );
    git(dir, ["add", "a.ts", "package.json"]);

    await expect(main({ log: logger(), root: dir })).resolves.toBe(0);

    expect(read(dir, "a.ts")).toBe(
      "const value = {\n  alpha: 1,\n  beta: 2,\n};\n",
    );
    expect(read(dir, "package.json")).toBe(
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
      const dir = makeRepo();
      write(dir, file, "");
      git(dir, ["add", file]);

      await expect(hasStagedTargets({ root: dir })).resolves.toBe(true);
    }
  });

  test("finds no target when no staged file is an Oxfmt target", async () => {
    expect.hasAssertions();

    const dir = makeRepo();
    write(dir, "notes.txt", "plain text\n");
    git(dir, ["add", "notes.txt"]);

    await expect(hasStagedTargets({ root: dir })).resolves.toBe(false);
  });

  test("answers 0, 1, and 2 for --check-staged", async () => {
    expect.hasAssertions();

    const withTarget = repoWithFile("a.css", "a{color:red}\n"),
      withoutTarget = repoWithFile("notes.txt", "plain text\n"),
      notARepo = mkdtempSync(join(tmpdir(), "format-staged-"));
    onTestFinished(() => rmSync(notARepo, { force: true, recursive: true }));

    await expect(checkStaged(withTarget)).resolves.toBe(0);
    await expect(checkStaged(withoutTarget)).resolves.toBe(1);
    await expect(checkStaged(notARepo)).resolves.toBe(2);
  });

  test("rejects a path or an unknown option with --check-staged", async () => {
    expect.hasAssertions();

    const dir = makeRepo(),
      log = logger();

    await expect(
      run(["--check-staged", "a.css"], { log, root: dir }),
    ).resolves.toBe(2);
    await expect(run(["--unknown"], { log, root: dir })).resolves.toBe(2);
    expect(log.lines.join("\n")).toMatch(/unknown option --unknown/);
  });

  test("finds no target in a staged path ignorePatterns lists", async () => {
    expect.hasAssertions();

    const dir = makeRepo();
    write(dir, ".oxfmtrc.json", '{"ignorePatterns":["a.css"]}\n');
    write(dir, "a.css", "a{color:red}\n");
    git(dir, ["add", "a.css"]);

    await expect(hasStagedTargets({ root: dir })).resolves.toBe(false);
  });

  test("refuses a staged file that also has unstaged changes", async () => {
    expect.hasAssertions();

    const dir = makeRepo(),
      log = logger();
    write(dir, "a.ts", "const value = {a:1};\n");
    git(dir, ["add", "a.ts"]);
    write(dir, "a.ts", "const value = {b:2};\n");

    await expect(main({ log, root: dir })).resolves.toBe(1);
    expect(log.lines.join("\n")).toMatch(/a\.ts has unstaged changes/);
    expect(read(dir, "a.ts")).toBe("const value = {b:2};\n");
    expect(index(dir, "a.ts")).toBe("const value = {a:1};\n");
  });
});

describe("format staged 2", () => {
  test("skips a staged file that ignorePatterns lists", async () => {
    expect.hasAssertions();

    const dir = makeRepo();
    write(dir, ".oxfmtrc.json", '{"ignorePatterns":["ignored.ts"]}\n');
    write(dir, "ignored.ts", "const value = {a:1};\n");
    git(dir, ["add", "ignored.ts"]);

    await expect(main({ log: logger(), root: dir })).resolves.toBe(0);

    expect(read(dir, "ignored.ts")).toBe("const value = {a:1};\n");
    expect(index(dir, "ignored.ts")).toBe("const value = {a:1};\n");
  });

  test("skips a staged file Oxfmt does not support", async () => {
    expect.hasAssertions();

    const dir = makeRepo();
    write(dir, "notes.txt", "plain text\n");
    git(dir, ["add", "notes.txt"]);

    await expect(main({ log: logger(), root: dir })).resolves.toBe(0);

    expect(read(dir, "notes.txt")).toBe("plain text\n");
    expect(index(dir, "notes.txt")).toBe("plain text\n");
  });

  test("leaves an unstaged file alone when formatting the index", async () => {
    expect.hasAssertions();

    const dir = makeRepo();
    write(dir, "staged.ts", "const value = {a:1};\n");
    write(dir, "unstaged.ts", "const other = {b:2};\n");
    git(dir, ["add", "staged.ts"]);

    await expect(main({ log: logger(), root: dir })).resolves.toBe(0);

    expect(read(dir, "staged.ts")).toBe("const value = { a: 1 };\n");
    expect(read(dir, "unstaged.ts")).toBe("const other = {b:2};\n");
    expect(git(dir, ["diff", "--cached", "--name-only"])).toBe("staged.ts\n");
  });

  test("reports a staged file that is already formatted", async () => {
    expect.hasAssertions();

    const dir = makeRepo();
    write(dir, "a.ts", "const value = { a: 1 };\n");
    git(dir, ["add", "a.ts"]);
    {
      const log = logger();

      await expect(main({ log, root: dir })).resolves.toBe(0);

      expect(log.lines.join("\n")).toMatch(/nothing to change/);
    }

    expect(git(dir, ["diff", "--name-only"])).toBe("");
  });

  test("skips a staged deletion", async () => {
    expect.hasAssertions();

    const dir = makeRepo();
    write(dir, "gone.ts", "const value = { a: 1 };\n");
    git(dir, ["add", "gone.ts"]);
    git(dir, ["commit", "-qm", "add gone"]);
    git(dir, ["rm", "-q", "gone.ts"]);

    await expect(main({ log: logger(), root: dir })).resolves.toBe(0);

    expect(git(dir, ["diff", "--cached", "--name-only"])).toBe("gone.ts\n");
    expect(git(dir, ["diff", "--name-only"])).toBe("");
  });

  test("formats explicit paths without touching the index", async () => {
    expect.hasAssertions();

    const dir = makeRepo();
    write(dir, "a.ts", "const value = {a:1};\n");
    git(dir, ["add", "a.ts"]);

    {
      const explicit = [join(dir, "a.ts")];

      await expect(main({ explicit, log: logger(), root: dir })).resolves.toBe(
        0,
      );
    }

    expect(read(dir, "a.ts")).toBe("const value = { a: 1 };\n");
    expect(index(dir, "a.ts")).toBe("const value = {a:1};\n");
  });

  test("reports an explicit path Oxfmt does not support", async () => {
    expect.hasAssertions();

    const dir = makeRepo();
    write(dir, "notes.txt", "plain text\n");
    {
      const log = logger();

      await expect(
        main({ explicit: [join(dir, "notes.txt")], log, root: dir }),
      ).resolves.toBe(0);

      expect(log.lines.join("\n")).toMatch(/skipping .*notes\.txt/);
    }

    expect(read(dir, "notes.txt")).toBe("plain text\n");
  });
});

describe("format staged 3", () => {
  test("fails on an explicit path that is not a file", async () => {
    expect.hasAssertions();

    const dir = makeRepo(),
      missing = join(dir, "missing.ts");

    await expect(
      main({ explicit: [missing], log: logger(), root: dir }),
    ).rejects.toThrow(/missing\.ts is not a file/);
  });

  test("refuses an explicit path outside the repository", async () => {
    expect.hasAssertions();

    const dir = makeRepo(),
      outside = join(tmpdir(), "outside-format-staged.ts");

    await expect(
      main({ explicit: [outside], log: logger(), root: dir }),
    ).rejects.toThrow(/is outside/);
  });

  test("writes nothing when Oxfmt cannot parse one staged file", async () => {
    expect.hasAssertions();

    const dir = makeRepo();
    write(dir, "a-good.ts", "const value = {a:1};\n");
    write(dir, "z-bad.ts", "const = ;\n");
    git(dir, ["add", "a-good.ts", "z-bad.ts"]);

    await expect(main({ log: logger(), root: dir })).resolves.toBe(1);

    expect(read(dir, "a-good.ts")).toBe("const value = {a:1};\n");
    expect(index(dir, "a-good.ts")).toBe("const value = {a:1};\n");
  });
});
