// Exercise the shared gate target directory and the cargo wrapper.
//
// `pnpm test:scripts` runs this suite. The directory tests pass env, platform,
// and home explicitly so they never read or write the real cache.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  cargoEnv,
  cleanWorkspaceMembers,
  resolveTargetDir,
} from "./cargo-cache.js";
import { main } from "./cargo-gate.js";

const HOME = "/home/agent";
const CACHE_ENV = { NOTE_HARBOR_CARGO_TARGET: "/tmp/cache" };
const CLI = fileURLToPath(new URL("./cargo-cache.js", import.meta.url));

function fakeSpawn(result = { status: 0 }) {
  const calls = [];
  const spawn = (command, args, options) => {
    calls.push({ command, args, options });
    return result;
  };
  return { calls, spawn };
}

// node:test owns the returned promise; void satisfies no-floating-promises
// without changing how the runner schedules the case.
for (const [name, options, expected] of [
  [
    "NOTE_HARBOR_CARGO_TARGET wins over CARGO_TARGET_DIR",
    {
      env: {
        NOTE_HARBOR_CARGO_TARGET: "/tmp/note-harbor-target",
        CARGO_TARGET_DIR: "/tmp/other-target",
      },
      home: HOME,
    },
    resolve("/tmp/note-harbor-target"),
  ],
  [
    "uses an already-set CARGO_TARGET_DIR",
    { env: { CARGO_TARGET_DIR: "/tmp/other-target" }, home: HOME },
    resolve("/tmp/other-target"),
  ],
  [
    "falls back to XDG_CACHE_HOME on Linux and macOS",
    {
      env: { XDG_CACHE_HOME: "/tmp/cache-home" },
      platform: "linux",
      home: HOME,
    },
    join("/tmp/cache-home", "noteharbor", "cargo-target"),
  ],
  [
    "falls back to ~/.cache when XDG_CACHE_HOME is unset",
    { env: {}, platform: "darwin", home: HOME },
    join(HOME, ".cache", "noteharbor", "cargo-target"),
  ],
  [
    "uses LOCALAPPDATA on Windows",
    {
      env: { LOCALAPPDATA: "/tmp/local-app-data" },
      platform: "win32",
      home: HOME,
    },
    join("/tmp/local-app-data", "noteharbor", "cargo-target"),
  ],
  [
    "falls back to AppData/Local on Windows",
    { env: {}, platform: "win32", home: HOME },
    join(HOME, "AppData", "Local", "noteharbor", "cargo-target"),
  ],
]) {
  void test(name, () => assert.equal(resolveTargetDir(options), expected));
}

void test("cargoEnv sets the target dir and turns incremental off", () => {
  const env = cargoEnv({ PATH: "/bin", CARGO_INCREMENTAL: "1" }, "/tmp/cache");
  assert.equal(env.CARGO_TARGET_DIR, "/tmp/cache");
  assert.equal(env.CARGO_INCREMENTAL, "0");
  assert.equal(env.PATH, "/bin");
});

void test("cleanWorkspaceMembers removes each member by name", () => {
  const { calls, spawn } = fakeSpawn();
  const code = cleanWorkspaceMembers(
    { CARGO_TARGET_DIR: "/tmp/cache" },
    { spawn, members: ["a", "b"] },
  );
  assert.equal(code, 0);
  assert.deepEqual(calls[0].args, ["clean", "-p", "a", "-p", "b"]);
});

void test("cleanWorkspaceMembers skips the clean when there are no members", () => {
  const { calls, spawn } = fakeSpawn();
  const code = cleanWorkspaceMembers({}, { spawn, members: [] });
  assert.equal(code, 0);
  assert.equal(calls.length, 0);
});

void test("cleanWorkspaceMembers reports a failed clean", () => {
  const { spawn } = fakeSpawn({ status: 2 });
  const code = cleanWorkspaceMembers({}, { spawn, members: ["a"] });
  assert.equal(code, 2);
});

void test("main cleans the members before running cargo", () => {
  const { calls, spawn } = fakeSpawn();
  const code = main(["clippy", "--workspace"], {
    env: CACHE_ENV,
    spawn,
    members: ["a", "b"],
  });

  assert.equal(code, 0);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0].args, ["clean", "-p", "a", "-p", "b"]);
  assert.deepEqual(calls[1].args, ["clippy", "--workspace"]);
  assert.equal(calls[1].options.stdio, "inherit");
  assert.equal(calls[1].options.env.CARGO_TARGET_DIR, resolve("/tmp/cache"));
  assert.equal(calls[1].options.env.CARGO_INCREMENTAL, "0");
});

void test("main skips the command when the member clean fails", () => {
  const { calls, spawn } = fakeSpawn({ status: 1 });
  const code = main(["test"], {
    env: CACHE_ENV,
    spawn,
    members: ["a"],
  });
  assert.equal(code, 1);
  assert.equal(calls.length, 1);
});

void test("main refuses an empty argument list without spawning", () => {
  const { calls, spawn } = fakeSpawn();
  const code = main([], { spawn, members: [] });
  assert.equal(code, 2);
  assert.equal(calls.length, 0);
});

void test("main reports a cargo launch failure", () => {
  const code = main(["test"], {
    env: CACHE_ENV,
    spawn: (command, args, _options) =>
      args[0] === "clean"
        ? { status: 0 }
        : { error: new Error("cargo is not on PATH") },
    members: ["a"],
  });
  assert.equal(code, 1);
});

void test("main reports a cargo killed by a signal", () => {
  const code = main(["test"], {
    env: CACHE_ENV,
    spawn: (command, args) =>
      args[0] === "clean" ? { status: 0 } : { status: null, signal: "SIGTERM" },
    members: ["a"],
  });
  assert.equal(code, 1);
});

void test("main propagates a non-zero cargo status", () => {
  const code = main(["test"], {
    env: CACHE_ENV,
    spawn: (command, args) =>
      args[0] === "clean" ? { status: 0 } : { status: 101 },
    members: ["a"],
  });
  assert.equal(code, 101);
});

void test("--print prints the resolved directory", () => {
  const out = execFileSync(process.execPath, [CLI, "--print"], {
    encoding: "utf8",
    env: { ...process.env, NOTE_HARBOR_CARGO_TARGET: "/tmp/cli-cache" },
  }).trim();
  assert.equal(out, resolve("/tmp/cli-cache"));
});

void test("refuses arguments other than --print", () => {
  assert.throws(
    () => execFileSync(process.execPath, [CLI, "--bogus"], { stdio: "pipe" }),
    (error) => error.status === 2,
  );
});
