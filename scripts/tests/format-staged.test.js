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
    @param {string} root
    @returns {Promise<number>}
    */
    checkStaged: async function checkStaged(root) {
      return await run({ argv: ["--check-staged"], log: logger(), root });
    },
    /**
    @param {string} cwd
    @param {string[]} arguments_
    @returns {string}
    */
    git: function git(cwd, arguments_) {
      return execFileSync("git", arguments_, {
        cwd,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
    },
    /**
    @param {string} directory
    @param {string} file
    @returns {string}
    */
    index: function index(directory, file) {
      return git(directory, ["show", `:${file}`]);
    },
    /** @returns {{   lines: string[],   log: (line: string) => number,   error: (line: string) => number, }} */
    logger: function logger() {
      const lines = /** @type {string[]} */ ([]);
      return {
        error: (line) => {
          lines.push(line);
          return lines.length;
        },
        lines,
        log: (line) => {
          lines.push(line);
          return lines.length;
        },
      };
    },
    makeRepository: function makeRepository() {
      const directory = mkdtempSync(join(tmpdir(), "format-staged-"));
      onTestFinished(() => rmSync(directory, { force: true, recursive: true }));
      git(directory, ["init", "-q"]);
      git(directory, ["config", "user.email", "format-staged@example.com"]);
      git(directory, ["config", "user.name", "format staged"]);
      write(directory, ".oxfmtrc.json", "{}\n");
      return directory;
    },
    /**
    @param {string} directory
    @param {string} file
    @returns {string}
    */
    read: function read(directory, file) {
      return readFileSync(join(directory, file), "utf8");
    },
    /**
    @param {string} file
    @param {string} content
    @returns {string}
    */
    repositoryWithFile: function repositoryWithFile(file, content) {
      const directory = makeRepository();
      write(directory, file, content);
      git(directory, ["add", file]);
      return directory;
    },
    /**
    @param {string} directory
    @param {string} file
    @param {string} content
    @returns {void}
    */
    write: function write(directory, file, content) {
      writeFileSync(join(directory, file), content);
    },
  },
  {
    checkStaged,
    git,
    index,
    logger,
    makeRepository,
    read,
    repositoryWithFile,
    write,
  } = functions,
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
    onTestFinished(() =>
      rmSync(notARepository, { force: true, recursive: true }),
    );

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

describe("format staged 2", () => {
  test("skips a staged file that ignorePatterns lists", async () => {
    expect.hasAssertions();

    const directory = makeRepository();
    write(directory, ".oxfmtrc.json", '{"ignorePatterns":["ignored.ts"]}\n');
    write(directory, "ignored.ts", "const value = {a:1};\n");
    git(directory, ["add", "ignored.ts"]);

    await expect(main({ log: logger(), root: directory })).resolves.toBe(0);

    expect(read(directory, "ignored.ts")).toBe("const value = {a:1};\n");
    expect(index(directory, "ignored.ts")).toBe("const value = {a:1};\n");
  });

  test("skips a staged file Oxfmt does not support", async () => {
    expect.hasAssertions();

    const directory = makeRepository();
    write(directory, "notes.txt", "plain text\n");
    git(directory, ["add", "notes.txt"]);

    await expect(main({ log: logger(), root: directory })).resolves.toBe(0);

    expect(read(directory, "notes.txt")).toBe("plain text\n");
    expect(index(directory, "notes.txt")).toBe("plain text\n");
  });

  test("leaves an unstaged file alone when formatting the index", async () => {
    expect.hasAssertions();

    const directory = makeRepository();
    write(directory, "staged.ts", "const value = {a:1};\n");
    write(directory, "unstaged.ts", "const other = {b:2};\n");
    git(directory, ["add", "staged.ts"]);

    await expect(main({ log: logger(), root: directory })).resolves.toBe(0);

    expect(read(directory, "staged.ts")).toBe("const value = { a: 1 };\n");
    expect(read(directory, "unstaged.ts")).toBe("const other = {b:2};\n");
    expect(git(directory, ["diff", "--cached", "--name-only"])).toBe(
      "staged.ts\n",
    );
  });

  test("reports a staged file that is already formatted", async () => {
    expect.hasAssertions();

    const directory = makeRepository();
    write(directory, "a.ts", "const value = { a: 1 };\n");
    git(directory, ["add", "a.ts"]);
    {
      const log = logger();

      await expect(main({ log, root: directory })).resolves.toBe(0);

      expect(log.lines.join("\n")).toMatch(/nothing to change/);
    }

    expect(git(directory, ["diff", "--name-only"])).toBe("");
  });

  test("skips a staged deletion", async () => {
    expect.hasAssertions();

    const directory = makeRepository();
    write(directory, "gone.ts", "const value = { a: 1 };\n");
    git(directory, ["add", "gone.ts"]);
    git(directory, ["commit", "-qm", "add gone"]);
    git(directory, ["rm", "-q", "gone.ts"]);

    await expect(main({ log: logger(), root: directory })).resolves.toBe(0);

    expect(git(directory, ["diff", "--cached", "--name-only"])).toBe(
      "gone.ts\n",
    );
    expect(git(directory, ["diff", "--name-only"])).toBe("");
  });

  test("formats explicit paths without touching the index", async () => {
    expect.hasAssertions();

    const directory = makeRepository();
    write(directory, "a.ts", "const value = {a:1};\n");
    git(directory, ["add", "a.ts"]);

    {
      const explicit = [join(directory, "a.ts")];

      await expect(
        main({ explicit, log: logger(), root: directory }),
      ).resolves.toBe(0);
    }

    expect(read(directory, "a.ts")).toBe("const value = { a: 1 };\n");
    expect(index(directory, "a.ts")).toBe("const value = {a:1};\n");
  });

  test("reports an explicit path Oxfmt does not support", async () => {
    expect.hasAssertions();

    const directory = makeRepository();
    write(directory, "notes.txt", "plain text\n");
    {
      const log = logger();

      await expect(
        main({
          explicit: [join(directory, "notes.txt")],
          log,
          root: directory,
        }),
      ).resolves.toBe(0);

      expect(log.lines.join("\n")).toMatch(/skipping .*notes\.txt/);
    }

    expect(read(directory, "notes.txt")).toBe("plain text\n");
  });
});

describe("format staged 3", () => {
  test("fails on an explicit path that is not a file", async () => {
    expect.hasAssertions();

    const directory = makeRepository(),
      missing = join(directory, "missing.ts");

    await expect(
      main({ explicit: [missing], log: logger(), root: directory }),
    ).rejects.toThrow(/missing\.ts is not a file/);
  });

  test("refuses an explicit path outside the repository", async () => {
    expect.hasAssertions();

    const directory = makeRepository(),
      outside = join(tmpdir(), "outside-format-staged.ts");

    await expect(
      main({ explicit: [outside], log: logger(), root: directory }),
    ).rejects.toThrow(/is outside/);
  });

  test("writes nothing when Oxfmt cannot parse one staged file", async () => {
    expect.hasAssertions();

    const directory = makeRepository();
    write(directory, "a-good.ts", "const value = {a:1};\n");
    write(directory, "z-bad.ts", "const = ;\n");
    git(directory, ["add", "a-good.ts", "z-bad.ts"]);

    await expect(main({ log: logger(), root: directory })).resolves.toBe(1);

    expect(read(directory, "a-good.ts")).toBe("const value = {a:1};\n");
    expect(index(directory, "a-good.ts")).toBe("const value = {a:1};\n");
  });
});
