// Exercise the gate cache directories, the cargo wrapper, and sccache mode.
//
// `pnpm test:scripts` runs this suite. The directory tests pass env, platform,
// And home explicitly so they never read or write the real cache. Shared
// Helpers live in cargo-cache-support.js.
import { describe, expect, test } from "vitest";
import cargoCache from "../cargo-cache.js";
import cargoCacheSupport from "./cargo-cache-support.js";
import nodePath from "node:path";

/** @typedef {import("../cargo-cache.js").CacheOptions} CacheOptions */

const { join, resolve } = nodePath,
  { HOME, fakeSpawn, testDirectoryCases } = cargoCacheSupport,
  {
    cargoEnvironment,
    isSccacheAvailable,
    resolveSccacheBinary,
    resolveSccacheDirectory,
    resolveTargetDirectory,
    sccacheEnvironment,
  } = cargoCache;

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
