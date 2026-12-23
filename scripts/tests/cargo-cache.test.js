// Exercise the gate cache directories, the cargo wrapper, and sccache mode.
//
// `pnpm test:scripts` runs this suite. The directory tests pass env, platform,
// And home explicitly so they never read or write the real cache.
import { describe, expect, test } from "vitest";
import cargoCache from "../cargo-cache.js";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import main from "../cargo-gate.js";
import nodePath from "node:path";

/** @typedef {import("../cargo-cache.js").CacheOptions} CacheOptions */
/** @typedef {import("../cargo-cache.js").Spawn} Spawn */
/** @typedef {import("../cargo-cache.js").SpawnCall} SpawnCall */
/** @typedef {import("../cargo-cache.js").SpawnResult} SpawnResult */

const { join, resolve } = nodePath,
  HOME = "/home/agent",
  ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url))),
  okSpawnResult = { status: 0, stdout: "sccache 0.21.0\n" },
  missingSccacheResult = { status: 0 },
  {
    assertSccacheCargoCall,
    cargoSpawnAfterClean,
    commandSpawn,
    errorStatus,
    fakeMissingSccache,
    fakeSpawn,
    noInstall,
    testDirectoryCases,
  } = {
    /**
    @param {SpawnCall} call
    @returns {void}
    */
    assertSccacheCargoCall: (call) => {
      expect({
        args: call.args,
        command: call.command,
        env: {
          CARGO_INCREMENTAL: call.options.env.CARGO_INCREMENTAL,
          CARGO_TARGET_DIR: call.options.env.CARGO_TARGET_DIR,
          RUSTC_WRAPPER: call.options.env.RUSTC_WRAPPER,
          SCCACHE_BASEDIRS: call.options.env.SCCACHE_BASEDIRS,
          SCCACHE_DIR: call.options.env.SCCACHE_DIR,
        },
        stdio: call.options.stdio,
      }).toStrictEqual({
        args: ["clippy", "--workspace"],
        command: "cargo",
        env: {
          CARGO_INCREMENTAL: undefined,
          CARGO_TARGET_DIR: undefined,
          RUSTC_WRAPPER: "sccache",
          SCCACHE_BASEDIRS: ROOT,
          SCCACHE_DIR: resolve("/tmp/sccache"),
        },
        stdio: "inherit",
      });
    },
    /**
    @param {SpawnResult} result
    @returns {Spawn}
    */
    cargoSpawnAfterClean: (result) => {
      /** @type {Spawn} */
      const spawn = (_command, arguments_) => {
        if (arguments_[0] === "clean") {
          return { status: 0 };
        }
        return result;
      };
      return spawn;
    },
    /**
    @param {{ readonly push: (call: SpawnCall) => number }} calls
    @param {Readonly<Record<string, SpawnResult | undefined>>} responses
    @returns {Spawn}
    */
    commandSpawn: (calls, responses) => {
      /** @type {Spawn} */
      const spawn = (command, arguments_, options) => {
        calls.push({ args: arguments_, command, options });
        return responses[command] ?? { status: 0 };
      };
      return spawn;
    },
    /**
    @param {unknown} error
    @returns {number}
    */
    errorStatus: (error) => {
      if (
        typeof error === "object" &&
        error !== null &&
        "status" in error &&
        typeof error.status === "number"
      ) {
        return error.status;
      }
      return -1;
    },
    /**
    @param {SpawnResult} [result]
    @returns {{ calls: SpawnCall[], spawn: Spawn }}
    */
    fakeMissingSccache: (result = missingSccacheResult) => {
      const calls = /** @type {SpawnCall[]} */ ([]),
        spawn = /** @type {Spawn} */ (
          (command, arguments_, options) => {
            calls.push({ args: arguments_, command, options });
            if (command === "sccache") {
              return { error: new Error("sccache is not on PATH") };
            }
            return result;
          }
        );
      return { calls, spawn };
    },
    /**
    @param {SpawnResult} [result]
    @returns {{ calls: SpawnCall[], spawn: Spawn }}
    */
    fakeSpawn: (result = okSpawnResult) => {
      const calls = /** @type {SpawnCall[]} */ ([]),
        spawn = /** @type {Spawn} */ (
          (command, arguments_, options) => {
            calls.push({ args: arguments_, command, options });
            return result;
          }
        );
      return { calls, spawn };
    },
    /** @returns {undefined} */
    noInstall: () => {},
    /** @param {string} leaf */
    testDirectoryCases: (leaf) => {
      const returnValue =
        /** @type {Array<[string, CacheOptions, string]>} */ ([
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
        ]);
      return returnValue;
    },
  },
  {
    cargoEnvironment,
    cleanWorkspaceMembers,
    resolveSccacheBinary,
    resolveSccacheDirectory,
    resolveTargetDirectory,
    isSccacheAvailable,
    sccacheEnvironment,
  } = cargoCache,
  CACHE_ENV = {
    NOTE_HARBOR_CARGO_TARGET: "/tmp/cache",
    NOTE_HARBOR_SCCACHE_BIN: "/tmp/missing-sccache",
  },
  CLI = fileURLToPath(new URL("../cargo-cache.js", import.meta.url)),
  CARGO_FAILURE_STATUS = 101;

describe("cargo cache defaults", () => {
  test.each(
    /** @type {Array<[string, CacheOptions, string]>} */ ([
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
    ]),
  )("%s", (name, options, expected) => {
    expect.hasAssertions();
    expect(resolveTargetDirectory(options)).toBe(expected);
  });

  test.each(testDirectoryCases("cargo-target"))(
    "%s",
    (name, options, expected) => {
      expect.hasAssertions();
      expect(resolveTargetDirectory(options)).toBe(expected);
    },
  );

  test.each(
    /** @type {Array<[string, CacheOptions, string]>} */ ([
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
    ]),
  )("%s", (name, options, expected) => {
    expect.hasAssertions();
    expect(resolveSccacheDirectory(options)).toBe(expected);
  });

  test.each(testDirectoryCases("sccache"))("%s", (name, options, expected) => {
    expect.hasAssertions();
    expect(resolveSccacheDirectory(options)).toBe(expected);
  });
});

describe("cargo cache", () => {
  test("resolveSccacheBinary defaults to the noteharbor bin cache", () => {
    expect.hasAssertions();
    expect(
      resolveSccacheBinary({
        env: { XDG_CACHE_HOME: "/tmp/cache-home" },
        home: HOME,
        platform: "linux",
      }),
    ).toBe(join("/tmp/cache-home", "noteharbor", "bin", "sccache"));
    expect(
      resolveSccacheBinary({
        env: { LOCALAPPDATA: "/tmp/local-app-data" },
        home: HOME,
        platform: "win32",
      }),
    ).toBe(join("/tmp/local-app-data", "noteharbor", "bin", "sccache.exe"));
  });

  test("honors NOTE_HARBOR_SCCACHE_BIN over the sccache binary path", () => {
    expect.hasAssertions();
    expect(
      resolveSccacheBinary({
        env: { NOTE_HARBOR_SCCACHE_BIN: "/tmp/custom/sccache" },
        home: HOME,
        platform: "linux",
      }),
    ).toBe(resolve("/tmp/custom/sccache"));
  });

  test("cargoEnvironment sets the target dir and turns incremental off", () => {
    expect.hasAssertions();

    const environment = cargoEnvironment(
      { CARGO_INCREMENTAL: "1", PATH: "/bin" },
      "/tmp/cache",
    );

    expect(environment.CARGO_TARGET_DIR).toBe("/tmp/cache");
    expect(environment.CARGO_INCREMENTAL).toBe("0");
    expect(environment.PATH).toBe("/bin");
  });

  test("sccacheEnvironment wraps rustc and leaves the worktree target alone", () => {
    expect.hasAssertions();

    const environment = sccacheEnvironment({
      basedir: "/work/tree",
      dir: "/tmp/sccache",
      environment: {
        CARGO_INCREMENTAL: "0",
        CARGO_TARGET_DIR: "/tmp/shared",
        PATH: "/bin",
      },
    });

    expect({
      CARGO_INCREMENTAL: environment.CARGO_INCREMENTAL,
      CARGO_TARGET_DIR: environment.CARGO_TARGET_DIR,
      PATH: environment.PATH,
      RUSTC_WRAPPER: environment.RUSTC_WRAPPER,
      SCCACHE_ALLOW_INCREMENTAL: environment.SCCACHE_ALLOW_INCREMENTAL,
      SCCACHE_BASEDIRS: environment.SCCACHE_BASEDIRS,
      SCCACHE_BASEDIRS_VERBATIM_ENV_DEPS:
        environment.SCCACHE_BASEDIRS_VERBATIM_ENV_DEPS,
      SCCACHE_DIR: environment.SCCACHE_DIR,
    }).toStrictEqual({
      CARGO_INCREMENTAL: undefined,
      CARGO_TARGET_DIR: undefined,
      PATH: "/bin",
      RUSTC_WRAPPER: "sccache",
      SCCACHE_ALLOW_INCREMENTAL: "cache",
      SCCACHE_BASEDIRS: "/work/tree",
      SCCACHE_BASEDIRS_VERBATIM_ENV_DEPS:
        "CARGO_MANIFEST_DIR,CARGO_MANIFEST_PATH",
      SCCACHE_DIR: "/tmp/sccache",
    });
  });

  test("sccacheEnvironment can point RUSTC_WRAPPER at the cached binary", () => {
    expect.hasAssertions();

    const environment = sccacheEnvironment({
      basedir: "/work/tree",
      command: "/tmp/bin/sccache",
      dir: "/tmp/sccache",
      environment: { PATH: "/bin" },
    });

    expect(environment.RUSTC_WRAPPER).toBe("/tmp/bin/sccache");
  });

  test("sccacheAvailable checks sccache --version", () => {
    expect.hasAssertions();

    const { calls, spawn } = fakeSpawn();

    expect(isSccacheAvailable({}, spawn)).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0].command).toBe("sccache");
    expect(calls[0].args).toStrictEqual(["--version"]);
  });

  test("sccacheAvailable accepts newer versions", () => {
    expect.hasAssertions();

    const { spawn } = fakeSpawn({ status: 0, stdout: "sccache 1.0.0\n" });

    expect(isSccacheAvailable({}, spawn)).toBe(true);
  });
});

describe("cargo cache 2", () => {
  test("sccacheAvailable rejects versions older than 0.21.0", () => {
    expect.hasAssertions();

    for (const stdout of [
      "sccache 0.20.9\n",
      "sccache 0.9.1\n",
      "not a version\n",
      undefined,
    ]) {
      const { spawn } = fakeSpawn({ status: 0, stdout });

      expect(isSccacheAvailable({}, spawn), String(stdout)).toBe(false);
    }
  });

  test("sccacheAvailable is false when sccache is missing", () => {
    expect.hasAssertions();

    const { spawn } = fakeSpawn({ error: new Error("sccache is not on PATH") });

    expect(isSccacheAvailable({}, spawn)).toBe(false);
  });

  test("sccacheAvailable is false when sccache fails", () => {
    expect.hasAssertions();

    const { spawn } = fakeSpawn({ status: 1 });

    expect(isSccacheAvailable({}, spawn)).toBe(false);
  });

  test("cleanWorkspaceMembers removes each member by name", () => {
    expect.hasAssertions();

    const { calls, spawn } = fakeSpawn(),
      code = cleanWorkspaceMembers({
        environment: { CARGO_TARGET_DIR: "/tmp/cache" },
        members: ["a", "b"],
        spawn,
      });

    expect(code).toBe(0);
    expect(calls[0].args).toStrictEqual(["clean", "-p", "a", "-p", "b"]);
  });

  test("cleanWorkspaceMembers skips the clean when there are no members", () => {
    expect.hasAssertions();

    const { calls, spawn } = fakeSpawn(),
      code = cleanWorkspaceMembers({ environment: {}, members: [], spawn });

    expect(code).toBe(0);
    expect(calls).toHaveLength(0);
  });

  test("cleanWorkspaceMembers reports a failed clean", () => {
    expect.hasAssertions();

    const { spawn } = fakeSpawn({ status: 2 }),
      code = cleanWorkspaceMembers({ environment: {}, members: ["a"], spawn });

    expect(code).toBe(2);
  });

  test("main cleans the members before running cargo without sccache", () => {
    expect.hasAssertions();

    const { calls, spawn } = fakeMissingSccache(),
      code = main(["clippy", "--workspace"], {
        env: CACHE_ENV,
        install: noInstall,
        members: ["a", "b"],
        spawn,
      });

    expect(code).toBe(0);
    expect(calls).toHaveLength(2);
    expect({
      args: [calls[0].args, calls[1].args],
      cargoIncremental: calls[1].options.env.CARGO_INCREMENTAL,
      cargoTarget: calls[1].options.env.CARGO_TARGET_DIR,
      stdio: calls[1].options.stdio,
    }).toStrictEqual({
      args: [
        ["clean", "-p", "a", "-p", "b"],
        ["clippy", "--workspace"],
      ],
      cargoIncremental: "0",
      cargoTarget: resolve("/tmp/cache"),
      stdio: "inherit",
    });
  });
});

describe("cargo cache 3", () => {
  test("main uses sccache without cleaning workspace members", () => {
    expect.hasAssertions();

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

    expect(code).toBe(0);
    expect(calls).toHaveLength(2);

    assertSccacheCargoCall(calls[1]);
  });

  test("main detects sccache and skips the clean", () => {
    expect.hasAssertions();

    const { calls, spawn } = fakeSpawn(),
      code = main(["test"], {
        env: { NOTE_HARBOR_SCCACHE_DIR: "/tmp/sccache" },
        members: ["a"],
        spawn,
      });

    expect(code).toBe(0);
    expect(calls.map(({ args, command }) => [command, ...args])).toStrictEqual([
      ["sccache", "--version"],
      ["cargo", "test"],
    ]);
  });

  test("main honors NOTE_HARBOR_SCCACHE_BIN over sccache on PATH", () => {
    expect.hasAssertions();

    const calls = /** @type {SpawnCall[]} */ ([]),
      environment = {
        ...CACHE_ENV,
        NOTE_HARBOR_SCCACHE_DIR: "/tmp/sccache",
      },
      spawn = commandSpawn(calls, {
        "/tmp/installed-sccache": { status: 0, stdout: "sccache 0.21.0\n" },
        sccache: { status: 0, stdout: "sccache 0.21.0\n" },
      }),
      code = main(["test"], {
        env: environment,
        install: () => "/tmp/installed-sccache",
        members: ["a"],
        spawn,
      });

    expect(code).toBe(0);
    expect(calls.map(({ command, args }) => [command, ...args])).toStrictEqual([
      ["/tmp/installed-sccache", "--version"],
      ["cargo", "test"],
    ]);
    expect(calls[1].options.env.RUSTC_WRAPPER).toBe("/tmp/installed-sccache");
  });

  test("main installs sccache when it is missing", () => {
    expect.hasAssertions();

    const calls = /** @type {SpawnCall[]} */ ([]),
      environment = {
        ...CACHE_ENV,
        NOTE_HARBOR_SCCACHE_DIR: "/tmp/sccache",
      },
      spawn = commandSpawn(calls, {
        "/tmp/installed-sccache": { status: 0, stdout: "sccache 0.21.0\n" },
      }),
      installed = /** @type {Readonly<NodeJS.ProcessEnv>[]} */ ([]);
    {
      const code = main(["test"], {
        env: environment,
        install: (installEnvironment) => {
          installed.push(installEnvironment);
          return "/tmp/installed-sccache";
        },
        members: ["a"],
        spawn,
      });

      expect(code).toBe(0);
    }

    expect(installed[0]).toBe(environment);
    expect(calls.map(({ command, args }) => [command, ...args])).toStrictEqual([
      ["/tmp/installed-sccache", "--version"],
      ["cargo", "test"],
    ]);
    expect(calls[1].options.env.RUSTC_WRAPPER).toBe("/tmp/installed-sccache");
    expect(calls[1].options.env.SCCACHE_DIR).toBe(resolve("/tmp/sccache"));
  });

  test("main falls back to the shared target when sccache setup fails", () => {
    expect.hasAssertions();

    const { calls, spawn } = fakeMissingSccache(),
      code = main(["test"], {
        env: CACHE_ENV,
        install: noInstall,
        members: ["a"],
        spawn,
      });

    expect(code).toBe(0);
    expect(calls.map(({ command, args }) => [command, ...args])).toStrictEqual([
      ["cargo", "clean", "-p", "a"],
      ["cargo", "test"],
    ]);
    expect(calls[1].options.env.CARGO_TARGET_DIR).toBe(resolve("/tmp/cache"));
    expect(calls[1].options.env.CARGO_INCREMENTAL).toBe("0");
  });

  test("main falls back when sccache is too old", () => {
    expect.hasAssertions();

    const calls = /** @type {SpawnCall[]} */ ([]),
      spawn = commandSpawn(calls, {
        sccache: { status: 0, stdout: "sccache 0.9.1\n" },
      }),
      code = main(["test"], {
        env: {
          LOCALAPPDATA: "/tmp/noteharbor-test-no-sccache",
          NOTE_HARBOR_CARGO_TARGET: "/tmp/cache",
          XDG_CACHE_HOME: "/tmp/noteharbor-test-no-sccache",
        },
        install: noInstall,
        members: ["a"],
        spawn,
      });

    expect(code).toBe(0);
    expect(calls.map(({ command, args }) => [command, ...args])).toStrictEqual([
      ["sccache", "--version"],
      ["cargo", "clean", "-p", "a"],
      ["cargo", "test"],
    ]);
  });

  test("main skips the command when the member clean fails", () => {
    expect.hasAssertions();

    const { calls, spawn } = fakeMissingSccache({ status: 1 }),
      code = main(["test"], {
        env: CACHE_ENV,
        install: noInstall,
        members: ["a"],
        spawn,
      });

    expect(code).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0].args).toStrictEqual(["clean", "-p", "a"]);
  });
});

describe("cargo cache 4", () => {
  test("main refuses an empty argument list without spawning", () => {
    expect.hasAssertions();

    const { calls, spawn } = fakeSpawn(),
      code = main([], { members: [], spawn });

    expect(code).toBe(2);
    expect(calls).toHaveLength(0);
  });

  test("main reports a cargo launch failure", () => {
    expect.hasAssertions();

    const code = main(["test"], {
      env: CACHE_ENV,
      install: noInstall,
      members: ["a"],
      spawn: cargoSpawnAfterClean({
        error: new Error("cargo is not on PATH"),
      }),
    });

    expect(code).toBe(1);
  });

  test("main reports a cargo killed by a signal", () => {
    expect.hasAssertions();

    const code = main(["test"], {
      env: CACHE_ENV,
      install: noInstall,
      members: ["a"],
      spawn: cargoSpawnAfterClean({ signal: "SIGTERM", status: undefined }),
    });

    expect(code).toBe(1);
  });

  test("main propagates a non-zero cargo status", () => {
    expect.hasAssertions();

    const code = main(["test"], {
      env: CACHE_ENV,
      install: noInstall,
      members: ["a"],
      spawn: cargoSpawnAfterClean({ status: CARGO_FAILURE_STATUS }),
    });

    expect(code).toBe(CARGO_FAILURE_STATUS);
  });

  test("--print prints the resolved target directory", () => {
    expect.hasAssertions();

    const out = execFileSync(process.execPath, [CLI, "--print"], {
      encoding: "utf8",
      env: { ...process.env, NOTE_HARBOR_CARGO_TARGET: "/tmp/cli-cache" },
    }).trim();

    expect(out).toBe(resolve("/tmp/cli-cache"));
  });

  test("--print-sccache prints the resolved sccache directory", () => {
    expect.hasAssertions();

    const out = execFileSync(process.execPath, [CLI, "--print-sccache"], {
      encoding: "utf8",
      env: { ...process.env, NOTE_HARBOR_SCCACHE_DIR: "/tmp/cli-sccache" },
    }).trim();

    expect(out).toBe(resolve("/tmp/cli-sccache"));
  });

  test("refuses arguments other than --print or --print-sccache", () => {
    expect.hasAssertions();

    let status = -1;
    try {
      execFileSync(process.execPath, [CLI, "--bogus"], { stdio: "pipe" });
    } catch (error) {
      status = errorStatus(error);
    }

    expect(status).toBe(2);
  });
});
