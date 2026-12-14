// Format the staged files Prettier supports and re-stage them, so the commit
// carries the formatted bytes and the gates that follow read the final content.
//
// `pnpm format:staged` reads the index. `node scripts/format-staged.mjs
// <file>...` formats those paths on disk for hand-running and leaves the index
// alone.
//
// Staged mode refuses a file that also has unstaged changes. Formatting reads
// the working copy, including the unstaged edit, and `git add` would then
// swallow that edit into the commit. Stage the whole file or stash the edit
// first.
import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

let prettier;
try {
  prettier = await import("prettier");
} catch {
  console.error("format-staged: prettier is not installed; run pnpm install.");
  process.exit(1);
}

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function git(root, args) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  })
    .split("\0")
    .filter(Boolean);
}

function repoPath(root, input) {
  const path = resolve(input);
  const rel = relative(root, path);
  if (
    rel === "" ||
    rel === ".." ||
    rel.startsWith(`..${sep}`) ||
    isAbsolute(rel)
  ) {
    throw new Error(`${input} is outside ${root}`);
  }
  return rel.split(sep).join("/");
}

async function prettierTargets(root, files, requireFiles) {
  const ignoreFile = join(root, ".prettierignore");
  const ignorePath = statSync(ignoreFile, { throwIfNoEntry: false })?.isFile()
    ? ignoreFile
    : undefined;
  const targets = [];
  const skipped = [];
  for (const file of new Set(files)) {
    const path = resolve(root, file);
    const stats = statSync(path, { throwIfNoEntry: false });
    if (!stats?.isFile()) {
      if (requireFiles) {
        throw new Error(`${file} is not a file`);
      }
      continue;
    }
    const info = await prettier.getFileInfo(path, { ignorePath });
    if (!info.ignored && info.inferredParser) {
      targets.push(file);
    } else {
      skipped.push(file);
    }
  }
  return { targets, skipped };
}

export async function main({
  root = repoRoot,
  explicit = [],
  log = console,
} = {}) {
  const staged = explicit.length === 0;
  const files = staged
    ? git(root, ["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"])
    : explicit.map((input) => repoPath(root, input));

  const { targets, skipped } = await prettierTargets(root, files, !staged);
  if (!staged) {
    for (const file of skipped) {
      log.error(
        `format-staged: skipping ${file}; Prettier does not format it.`,
      );
    }
  }

  if (targets.length === 0) {
    return 0;
  }

  if (staged) {
    const dirty = new Set(git(root, ["diff", "--name-only", "-z"]));
    const partial = targets.filter((file) => dirty.has(file));
    if (partial.length > 0) {
      for (const file of partial) {
        log.error(`format-staged: ${file} has unstaged changes.`);
      }
      log.error(
        "format-staged: stage the whole file or stash the edit, then retry.",
      );
      return 1;
    }
  }

  const writes = [];
  for (const file of targets) {
    const path = resolve(root, file);
    const source = readFileSync(path, "utf8");
    let formatted;
    try {
      const config = await prettier.resolveConfig(path);
      formatted = await prettier.format(source, { ...config, filepath: path });
    } catch (error) {
      log.error(`format-staged: Prettier failed on ${file}.`);
      log.error(String(error?.message ?? error));
      return 1;
    }
    if (formatted !== source) {
      writes.push({ file, path, formatted });
    }
  }

  for (const { path, formatted } of writes) {
    writeFileSync(path, formatted);
  }

  if (staged && writes.length > 0) {
    git(root, ["add", "--", ...writes.map(({ file }) => file)]);
  }

  if (writes.length === 0) {
    log.log("format-staged: nothing to change.");
  } else if (staged) {
    log.log(
      `format-staged: formatted and re-staged ${writes.length} of ${targets.length} staged files.`,
    );
  } else {
    log.log(
      `format-staged: formatted ${writes.length} of ${targets.length} files.`,
    );
  }
  return 0;
}

const entry = process.argv[1] ? realpathSync(process.argv[1]) : "";
if (entry === realpathSync(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  const unknown = args.filter((arg) => arg.startsWith("--") && arg !== "--");
  if (unknown.length > 0) {
    console.error(`format-staged: unknown option ${unknown[0]}.`);
    process.exitCode = 2;
  } else {
    const explicit = args.filter((arg) => arg !== "--");
    try {
      process.exitCode = await main({ explicit });
    } catch (error) {
      console.error(`format-staged: ${error.message}`);
      process.exitCode = 1;
    }
  }
}
