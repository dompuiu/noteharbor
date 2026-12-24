// Exercise the gate cache directories, the cargo wrapper, and sccache mode.
//
// `pnpm test:scripts` runs this suite. The directory tests pass env, platform,
// And home explicitly so they never read or write the real cache. Shared
// Helpers live in cargo-cache-support.js.
import { describe, expect, test } from "vitest";
import cargoCache from "../cargo-cache.js";
import cargoCacheCases from "./cargo-cache-cases.js";
import cargoCacheSupport from "./cargo-cache-support.js";
import nodePath from "node:path";

const { join, resolve } = nodePath,
  { HOME, fakeSpawn, testDirectoryCases } = cargoCacheSupport,
  { sccacheDirectoryCases, targetDirectoryCases, verifySccacheEnvironment } =
    cargoCacheCases,
  {
    cargoEnvironment,
    isSccacheAvailable,
    resolveSccacheBinary,
    resolveSccacheDirectory,
    resolveTargetDirectory,
    sccacheEnvironment,
  } = cargoCache;

describe("cargo cache target defaults", () => {
  test.each(targetDirectoryCases)("%s", (name, options, expected) => {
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
});

describe("cargo cache sccache defaults", () => {
  test.each(sccacheDirectoryCases)("%s", (name, options, expected) => {
    expect.hasAssertions();
    expect(resolveSccacheDirectory(options)).toBe(expected);
  });

  test.each(testDirectoryCases("sccache"))("%s", (name, options, expected) => {
    expect.hasAssertions();
    expect(resolveSccacheDirectory(options)).toBe(expected);
  });
});

describe("cargo cache binary default", () => {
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
});

describe("cargo cache binary override", () => {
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
});

describe("cargo cache cargo environment", () => {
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
});

describe("cargo cache sccache environment", () => {
  test("sccacheEnvironment wraps rustc and leaves the worktree target alone", () => {
    expect.hasAssertions();

    verifySccacheEnvironment();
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
});

describe("cargo cache sccache version check", () => {
  test("sccacheAvailable checks sccache --version", () => {
    expect.hasAssertions();

    const { calls, spawn } = fakeSpawn();

    expect(isSccacheAvailable({}, spawn)).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0].command).toBe("sccache");
    expect(calls[0].args).toStrictEqual(["--version"]);
  });
});

describe("cargo cache sccache newer version", () => {
  test("sccacheAvailable accepts newer versions", () => {
    expect.hasAssertions();

    const { spawn } = fakeSpawn({ status: 0, stdout: "sccache 1.0.0\n" });

    expect(isSccacheAvailable({}, spawn)).toBe(true);
  });
});
