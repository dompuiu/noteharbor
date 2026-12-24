// Exercise format-staged on skipped, unstaged, and explicit paths.
//
// Each case builds a small throwaway repo and inspects the working tree and
// Index through the shared helpers in format-staged-support.js.
import { describe, expect, test } from "vitest";
import formatStaged from "../format-staged.js";
import formatStagedSupport from "./format-staged-support.js";
import nodePath from "node:path";
import { tmpdir } from "node:os";

const { main } = formatStaged,
  { clearGitEnvironment, git, index, logger, makeRepository, read, write } =
    formatStagedSupport,
  { join } = nodePath;

clearGitEnvironment();

describe("format staged ignored file", () => {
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
});

describe("format staged unsupported file", () => {
  test("skips a staged file Oxfmt does not support", async () => {
    expect.hasAssertions();

    const directory = makeRepository();
    write(directory, "notes.txt", "plain text\n");
    git(directory, ["add", "notes.txt"]);

    await expect(main({ log: logger(), root: directory })).resolves.toBe(0);

    expect(read(directory, "notes.txt")).toBe("plain text\n");
    expect(index(directory, "notes.txt")).toBe("plain text\n");
  });
});

describe("format staged unstaged file", () => {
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
});

describe("format staged already formatted", () => {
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
});

describe("format staged deletion", () => {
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
});

describe("format staged explicit path", () => {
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
});

describe("format staged explicit unsupported", () => {
  test("reports an explicit path Oxfmt does not support", async () => {
    expect.hasAssertions();

    const directory = makeRepository(),
      log = logger();
    write(directory, "notes.txt", "plain text\n");

    await expect(
      main({
        explicit: [join(directory, "notes.txt")],
        log,
        root: directory,
      }),
    ).resolves.toBe(0);
    expect(log.lines.join("\n")).toMatch(/skipping .*notes\.txt/);
    expect(read(directory, "notes.txt")).toBe("plain text\n");
  });
});

describe("format staged explicit missing", () => {
  test("fails on an explicit path that is not a file", async () => {
    expect.hasAssertions();

    const directory = makeRepository(),
      missing = join(directory, "missing.ts");

    await expect(
      main({ explicit: [missing], log: logger(), root: directory }),
    ).rejects.toThrow(/missing\.ts is not a file/);
  });
});

describe("format staged explicit outside", () => {
  test("refuses an explicit path outside the repository", async () => {
    expect.hasAssertions();

    const directory = makeRepository(),
      outside = join(tmpdir(), "outside-format-staged.ts");

    await expect(
      main({ explicit: [outside], log: logger(), root: directory }),
    ).rejects.toThrow(/is outside/);
  });
});

describe("format staged parse failure", () => {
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
