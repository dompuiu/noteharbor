// Exercise the gate cache directories, the cargo wrapper, and sccache mode.
//
// `pnpm test:scripts` runs this suite. The directory tests pass env, platform,
// And home explicitly so they never read or write the real cache.
import {
  cargoEnv,
  cleanWorkspaceMembers,
  resolveSccacheBinary,
  resolveSccacheDir,
  resolveTargetDir,
  sccacheAvailable,
  sccacheEnv,
} from "../cargo-cache.js";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { main } from "../cargo-gate.js";
import { test } from "node:test";

/**
 * @typedef {import("../cargo-cache.js").CacheOptions} CacheOptions
 * @typedef {import("../cargo-cache.js").Spawn} Spawn
 * @typedef {import("../cargo-cache.js").SpawnCall} SpawnCall
 * @typedef {import("../cargo-cache.js").SpawnResult} SpawnResult
 */

const HOME = "/home/agent",
  CACHE_ENV = {
    NOTE_HARBOR_CARGO_TARGET: "/tmp/cache",
    NOTE_HARBOR_SCCACHE_BIN: "/tmp/missing-sccache",
  },
  ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url))),
  CLI = fileURLToPath(new URL("../cargo-cache.js", import.meta.url)),
  okSpawnResult = { status: 0, stdout: "sccache 0.21.0\n" },
  CARGO_FAILURE_STATUS = 101,
  missingSccacheResult = { status: 0 };

/**
 * @param {SpawnResult} [result]
 * @returns {{ calls: SpawnCall[], spawn: Spawn }}
 */
function fakeSpawn(result = okSpawnResult) {
  const calls = /** @type {SpawnCall[]} */ ([]),
    spawn = /** @type {Spawn} */ (
      (command, args, options) => {
        calls.push({ args, command, options });
        return result;
      }
    );
  return { calls, spawn };
}

/**
 * @param {SpawnResult} [result]
 * @returns {{ calls: SpawnCall[], spawn: Spawn }}
 */
function fakeMissingSccache(result = missingSccacheResult) {
  const calls = /** @type {SpawnCall[]} */ ([]),
    spawn = /** @type {Spawn} */ (
      (command, args, options) => {
        calls.push({ args, command, options });
        if (command === "sccache") {
          return { error: new Error("sccache is not on PATH") };
        }
        return result;
      }
    );
  return { calls, spawn };
}

/**
 * @param {(options?: CacheOptions) => string} resolveDir
 * @param {string} leaf
 */
function testDefaultDirs(resolveDir, leaf) {
  for (const [
    name,
    options,
    expected,
  ] of /** @type {Array<[string, CacheOptions, string]>} */ ([
    [
      "falls back to XDG_CACHE_HOME on Linux and macOS",
      {
        env: { XDG_CACHE_HOME: "/tmp/cache-home" },
        home: HOME,
        platform: "linux",
      },
      join("/tmp/cache-home", "noteharbor", leaf),
    ],
    [
      "falls back to ~/.cache when XDG_CACHE_HOME is unset",
      { env: {}, home: HOME, platform: "darwin" },
      join(HOME, ".cache", "noteharbor", leaf),
    ],
    [
      "uses LOCALAPPDATA on Windows",
      {
        env: { LOCALAPPDATA: "/tmp/local-app-data" },
        home: HOME,
        platform: "win32",
      },
      join("/tmp/local-app-data", "noteharbor", leaf),
    ],
    [
      "falls back to AppData/Local on Windows",
      { env: {}, home: HOME, platform: "win32" },
      join(HOME, "AppData", "Local", "noteharbor", leaf),
    ],
  ])) {
    // `node:test` owns the returned promise; void satisfies no-floating-promises
    // Without changing how the runner schedules the case.
    void test(name, () => assert.equal(resolveDir(options), expected));
  }
}

for (const [
  name,
  options,
  expected,
] of /** @type {Array<[string, CacheOptions, string]>} */ ([
  [
    "NOTE_HARBOR_CARGO_TARGET wins over CARGO_TARGET_DIR",
    {
      env: {
        CARGO_TARGET_DIR: "/tmp/other-target",
        NOTE_HARBOR_CARGO_TARGET: "/tmp/note-harbor-target",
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
])) {
  void test(name, () => assert.equal(resolveTargetDir(options), expected));
}
testDefaultDirs(resolveTargetDir, "cargo-target");

for (const [
  name,
  options,
  expected,
] of /** @type {Array<[string, CacheOptions, string]>} */ ([
  [
    "NOTE_HARBOR_SCCACHE_DIR wins over SCCACHE_DIR",
    {
      env: {
        NOTE_HARBOR_SCCACHE_DIR: "/tmp/note-harbor-sccache",
        SCCACHE_DIR: "/tmp/other-sccache",
      },
      home: HOME,
    },
    resolve("/tmp/note-harbor-sccache"),
  ],
  [
    "uses an already-set SCCACHE_DIR",
    { env: { SCCACHE_DIR: "/tmp/other-sccache" }, home: HOME },
    resolve("/tmp/other-sccache"),
  ],
])) {
  void test(name, () => assert.equal(resolveSccacheDir(options), expected));
}
testDefaultDirs(resolveSccacheDir, "sccache");

void test("resolveSccacheBinary defaults to the noteharbor bin cache", () => {
  assert.equal(
    resolveSccacheBinary({
      env: { XDG_CACHE_HOME: "/tmp/cache-home" },
      home: HOME,
      platform: "linux",
    }),
    join("/tmp/cache-home", "noteharbor", "bin", "sccache"),
  );
  assert.equal(
    resolveSccacheBinary({
      env: { LOCALAPPDATA: "/tmp/local-app-data" },
      home: HOME,
      platform: "win32",
    }),
    join("/tmp/local-app-data", "noteharbor", "bin", "sccache.exe"),
  );
});

void test("NOTE_HARBOR_SCCACHE_BIN overrides the sccache binary path", () => {
  assert.equal(
    resolveSccacheBinary({
      env: { NOTE_HARBOR_SCCACHE_BIN: "/tmp/custom/sccache" },
      home: HOME,
      platform: "linux",
    }),
    resolve("/tmp/custom/sccache"),
  );
});

void test("cargoEnv sets the target dir and turns incremental off", () => {
  const env = cargoEnv({ CARGO_INCREMENTAL: "1", PATH: "/bin" }, "/tmp/cache");
  assert.equal(env.CARGO_TARGET_DIR, "/tmp/cache");
  assert.equal(env.CARGO_INCREMENTAL, "0");
  assert.equal(env.PATH, "/bin");
});

void test("sccacheEnv wraps rustc and leaves the worktree target alone", () => {
  const env = sccacheEnv(
    {
      CARGO_INCREMENTAL: "0",
      CARGO_TARGET_DIR: "/tmp/shared",
      PATH: "/bin",
    },
    { basedir: "/work/tree", dir: "/tmp/sccache" },
  );
  assert.equal(env.RUSTC_WRAPPER, "sccache");
  assert.equal(env.SCCACHE_DIR, "/tmp/sccache");
  assert.equal(env.SCCACHE_BASEDIRS, "/work/tree");
  assert.equal(env.SCCACHE_ALLOW_INCREMENTAL, "cache");
  assert.equal(
    env.SCCACHE_BASEDIRS_VERBATIM_ENV_DEPS,
    "CARGO_MANIFEST_DIR,CARGO_MANIFEST_PATH",
  );
  assert.equal(env.CARGO_TARGET_DIR, undefined);
  assert.equal(env.CARGO_INCREMENTAL, undefined);
  assert.equal(env.PATH, "/bin");
});

void test("sccacheEnv can point RUSTC_WRAPPER at the cached binary", () => {
  const env = sccacheEnv(
    { PATH: "/bin" },
    {
      basedir: "/work/tree",
      command: "/tmp/bin/sccache",
      dir: "/tmp/sccache",
    },
  );
  assert.equal(env.RUSTC_WRAPPER, "/tmp/bin/sccache");
});

void test("sccacheAvailable checks sccache --version", () => {
  const { calls, spawn } = fakeSpawn();
  assert.equal(sccacheAvailable({}, spawn), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].command, "sccache");
  assert.deepEqual(calls[0].args, ["--version"]);
});

void test("sccacheAvailable accepts newer versions", () => {
  const { spawn } = fakeSpawn({ status: 0, stdout: "sccache 1.0.0\n" });
  assert.equal(sccacheAvailable({}, spawn), true);
});

void test("sccacheAvailable rejects versions older than 0.21.0", () => {
  for (const stdout of [
    "sccache 0.20.9\n",
    "sccache 0.9.1\n",
    "not a version\n",
    undefined,
  ]) {
    const { spawn } = fakeSpawn({ status: 0, stdout });
    assert.equal(sccacheAvailable({}, spawn), false, String(stdout));
  }
});

void test("sccacheAvailable is false when sccache is missing", () => {
  const { spawn } = fakeSpawn({ error: new Error("sccache is not on PATH") });
  assert.equal(sccacheAvailable({}, spawn), false);
});

void test("sccacheAvailable is false when sccache fails", () => {
  const { spawn } = fakeSpawn({ status: 1 });
  assert.equal(sccacheAvailable({}, spawn), false);
});

void test("cleanWorkspaceMembers removes each member by name", () => {
  const { calls, spawn } = fakeSpawn(),
    code = cleanWorkspaceMembers(
      { CARGO_TARGET_DIR: "/tmp/cache" },
      { members: ["a", "b"], spawn },
    );
  assert.equal(code, 0);
  assert.deepEqual(calls[0].args, ["clean", "-p", "a", "-p", "b"]);
});

void test("cleanWorkspaceMembers skips the clean when there are no members", () => {
  const { calls, spawn } = fakeSpawn(),
    code = cleanWorkspaceMembers({}, { members: [], spawn });
  assert.equal(code, 0);
  assert.equal(calls.length, 0);
});

void test("cleanWorkspaceMembers reports a failed clean", () => {
  const { spawn } = fakeSpawn({ status: 2 }),
    code = cleanWorkspaceMembers({}, { members: ["a"], spawn });
  assert.equal(code, 2);
});

void test("main cleans the members before running cargo without sccache", () => {
  const { calls, spawn } = fakeMissingSccache(),
    code = main(["clippy", "--workspace"], {
      env: CACHE_ENV,
      install: null,
      members: ["a", "b"],
      spawn,
    });

  assert.equal(code, 0);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0].args, ["clean", "-p", "a", "-p", "b"]);
  assert.deepEqual(calls[1].args, ["clippy", "--workspace"]);
  assert.equal(calls[1].options.stdio, "inherit");
  assert.equal(calls[1].options.env.CARGO_TARGET_DIR, resolve("/tmp/cache"));
  assert.equal(calls[1].options.env.CARGO_INCREMENTAL, "0");
});

/**
 * @param {SpawnCall} call
 * @returns {void}
 */
function assertSccacheCargoCall(call) {
  assert.equal(call.command, "cargo");
  assert.deepEqual(call.args, ["clippy", "--workspace"]);
  assert.equal(call.options.stdio, "inherit");
  assert.equal(call.options.env.RUSTC_WRAPPER, "sccache");
  assert.equal(call.options.env.SCCACHE_DIR, resolve("/tmp/sccache"));
  assert.equal(call.options.env.SCCACHE_BASEDIRS, ROOT);
  assert.equal(call.options.env.CARGO_TARGET_DIR, undefined);
  assert.equal(call.options.env.CARGO_INCREMENTAL, undefined);
}

void test("main uses sccache without cleaning workspace members", () => {
  const { calls, spawn } = fakeSpawn(),
    code = main(["clippy", "--workspace"], {
      env: {
        CARGO_INCREMENTAL: "0",
        CARGO_TARGET_DIR: "/tmp/shared",
        NOTE_HARBOR_SCCACHE_DIR: "/tmp/sccache",
      },
      members: ["a", "b"],
      spawn,
    });

  assert.equal(code, 0);
  assert.equal(calls.length, 2);
  assertSccacheCargoCall(calls[1]);
});

void test("main detects sccache and skips the clean", () => {
  const { calls, spawn } = fakeSpawn(),
    code = main(["test"], {
      env: { NOTE_HARBOR_SCCACHE_DIR: "/tmp/sccache" },
      members: ["a"],
      spawn,
    });

  assert.equal(code, 0);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].command, "sccache");
  assert.deepEqual(calls[0].args, ["--version"]);
  assert.equal(calls[1].command, "cargo");
  assert.deepEqual(calls[1].args, ["test"]);
});

void test("main honors NOTE_HARBOR_SCCACHE_BIN over sccache on PATH", () => {
  const calls = /** @type {SpawnCall[]} */ ([]),
    env = {
      ...CACHE_ENV,
      NOTE_HARBOR_SCCACHE_DIR: "/tmp/sccache",
    },
    spawn = /** @type {Spawn} */ (
      (command, args, options) => {
        calls.push({ args, command, options });
        if (command === "sccache") {
          return { status: 0, stdout: "sccache 0.21.0\n" };
        }
        if (command === "/tmp/installed-sccache") {
          return { status: 0, stdout: "sccache 0.21.0\n" };
        }
        return { status: 0 };
      }
    ),
    code = main(["test"], {
      env,
      install: () => "/tmp/installed-sccache",
      members: ["a"],
      spawn,
    });

  assert.equal(code, 0);
  assert.deepEqual(
    calls.map(({ command, args }) => [command, ...args]),
    [
      ["/tmp/installed-sccache", "--version"],
      ["cargo", "test"],
    ],
  );
  assert.equal(calls[1].options.env.RUSTC_WRAPPER, "/tmp/installed-sccache");
});

void test("main installs sccache when it is missing", () => {
  const calls = /** @type {SpawnCall[]} */ ([]),
    env = {
      ...CACHE_ENV,
      NOTE_HARBOR_SCCACHE_DIR: "/tmp/sccache",
    },
    spawn = /** @type {Spawn} */ (
      (command, args, options) => {
        calls.push({ args, command, options });
        if (command === "/tmp/installed-sccache") {
          return { status: 0, stdout: "sccache 0.21.0\n" };
        }
        return { status: 0 };
      }
    );
  let installedWith = null;
  {
    const code = main(["test"], {
      env,
      install: (installEnv) => {
        installedWith = installEnv;
        return "/tmp/installed-sccache";
      },
      members: ["a"],
      spawn,
    });

    assert.equal(code, 0);
  }
  assert.equal(installedWith, env);
  assert.deepEqual(
    calls.map(({ command, args }) => [command, ...args]),
    [
      ["/tmp/installed-sccache", "--version"],
      ["cargo", "test"],
    ],
  );
  assert.equal(calls[1].options.env.RUSTC_WRAPPER, "/tmp/installed-sccache");
  assert.equal(calls[1].options.env.SCCACHE_DIR, resolve("/tmp/sccache"));
});

void test("main falls back to the shared target when sccache setup fails", () => {
  const { calls, spawn } = fakeMissingSccache(),
    code = main(["test"], {
      env: CACHE_ENV,
      install: () => null,
      members: ["a"],
      spawn,
    });

  assert.equal(code, 0);
  assert.deepEqual(
    calls.map(({ command, args }) => [command, ...args]),
    [
      ["cargo", "clean", "-p", "a"],
      ["cargo", "test"],
    ],
  );
  assert.equal(calls[1].options.env.CARGO_TARGET_DIR, resolve("/tmp/cache"));
  assert.equal(calls[1].options.env.CARGO_INCREMENTAL, "0");
});

void test("main falls back when sccache is too old", () => {
  const calls = /** @type {SpawnCall[]} */ ([]),
    spawn = /** @type {Spawn} */ (
      (command, args, options) => {
        calls.push({ args, command, options });
        if (command === "sccache") {
          return { status: 0, stdout: "sccache 0.9.1\n" };
        }
        return { status: 0 };
      }
    ),
    code = main(["test"], {
      env: {
        LOCALAPPDATA: "/tmp/noteharbor-test-no-sccache",
        NOTE_HARBOR_CARGO_TARGET: "/tmp/cache",
        XDG_CACHE_HOME: "/tmp/noteharbor-test-no-sccache",
      },
      install: null,
      members: ["a"],
      spawn,
    });

  assert.equal(code, 0);
  assert.deepEqual(
    calls.map(({ command, args }) => [command, ...args]),
    [
      ["sccache", "--version"],
      ["cargo", "clean", "-p", "a"],
      ["cargo", "test"],
    ],
  );
});

void test("main skips the command when the member clean fails", () => {
  const { calls, spawn } = fakeMissingSccache({ status: 1 }),
    code = main(["test"], {
      env: CACHE_ENV,
      install: null,
      members: ["a"],
      spawn,
    });
  assert.equal(code, 1);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].args, ["clean", "-p", "a"]);
});

void test("main refuses an empty argument list without spawning", () => {
  const { calls, spawn } = fakeSpawn(),
    code = main([], { members: [], spawn });
  assert.equal(code, 2);
  assert.equal(calls.length, 0);
});

void test("main reports a cargo launch failure", () => {
  const code = main(["test"], {
    env: CACHE_ENV,
    install: null,
    members: ["a"],
    spawn: (command, args, _options) =>
      args[0] === "clean"
        ? { status: 0 }
        : { error: new Error("cargo is not on PATH") },
  });
  assert.equal(code, 1);
});

void test("main reports a cargo killed by a signal", () => {
  const code = main(["test"], {
    env: CACHE_ENV,
    install: null,
    members: ["a"],
    spawn: (command, args) =>
      args[0] === "clean" ? { status: 0 } : { signal: "SIGTERM", status: null },
  });
  assert.equal(code, 1);
});

void test("main propagates a non-zero cargo status", () => {
  const code = main(["test"], {
    env: CACHE_ENV,
    install: null,
    members: ["a"],
    spawn: (command, args) =>
      args[0] === "clean" ? { status: 0 } : { status: CARGO_FAILURE_STATUS },
  });
  assert.equal(code, CARGO_FAILURE_STATUS);
});

void test("--print prints the resolved target directory", () => {
  const out = execFileSync(process.execPath, [CLI, "--print"], {
    encoding: "utf8",
    env: { ...process.env, NOTE_HARBOR_CARGO_TARGET: "/tmp/cli-cache" },
  }).trim();
  assert.equal(out, resolve("/tmp/cli-cache"));
});

void test("--print-sccache prints the resolved sccache directory", () => {
  const out = execFileSync(process.execPath, [CLI, "--print-sccache"], {
    encoding: "utf8",
    env: { ...process.env, NOTE_HARBOR_SCCACHE_DIR: "/tmp/cli-sccache" },
  }).trim();
  assert.equal(out, resolve("/tmp/cli-sccache"));
});

void test("refuses arguments other than --print or --print-sccache", () => {
  assert.throws(
    () => execFileSync(process.execPath, [CLI, "--bogus"], { stdio: "pipe" }),
    (error) => /** @type {{ status?: number }} */ (error).status === 2,
  );
});
