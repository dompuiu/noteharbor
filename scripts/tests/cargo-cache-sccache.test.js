// Exercise cargo-gate sccache detection, installation, and fallback paths.
//
// `pnpm test:scripts` runs this suite. Shared helpers live in the sibling
// Support module cargo-cache-support.js.
import { describe, expect, test } from "vitest";
import cargoCacheSupport from "./cargo-cache-support.js";
import main from "../cargo-gate.js";
import nodePath from "node:path";

/** @typedef {import("../cargo-cache.js").SpawnCall} SpawnCall */

const { resolve } = nodePath,
  {
    CACHE_ENV,
    assertSccacheCargoCall,
    commandSpawn,
    fakeMissingSccache,
    fakeSpawn,
    noInstall,
  } = cargoCacheSupport;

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
