/* oxlint-disable eslint/max-lines-per-function -- Cargo failure cases assert console output alongside return codes. */
// Exercise workspace cleaning, cargo failures, and the cargo-cache CLI.
//
// `pnpm test:scripts` runs this suite. Shared helpers live in the sibling
// Support module cargo-cache-support.js.
import { describe, expect, test, vi } from "vitest";
import cargoCache from "../cargo-cache.js";
import cargoCacheCases from "./cargo-cache-cases.js";
import cargoCacheSupport from "./cargo-cache-support.js";
import { execFileSync } from "node:child_process";
import main from "../cargo-gate.js";
import nodePath from "node:path";

const { resolve } = nodePath,
  {
    CACHE_ENV,
    CARGO_FAILURE_STATUS,
    CLI,
    cargoSpawnAfterClean,
    errorStatus,
    fakeSpawn,
    noInstall,
  } = cargoCacheSupport,
  { cleanWorkspaceMembers, isSccacheAvailable } = cargoCache,
  { verifyMainCleansMembers } = cargoCacheCases,
  ignoreConsoleError = function ignoreConsoleError() {
    // Expected error output is asserted through the console spy.
  };

describe("cargo cache old versions", () => {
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
});

describe("cargo cache missing sccache", () => {
  test("sccacheAvailable is false when sccache is missing", () => {
    expect.hasAssertions();

    const { spawn } = fakeSpawn({ error: new Error("sccache is not on PATH") });

    expect(isSccacheAvailable({}, spawn)).toBe(false);
  });
});

describe("cargo cache failing sccache", () => {
  test("sccacheAvailable is false when sccache fails", () => {
    expect.hasAssertions();

    const { spawn } = fakeSpawn({ status: 1 });

    expect(isSccacheAvailable({}, spawn)).toBe(false);
  });
});

describe("cargo cache clean members", () => {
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
});

describe("cargo cache clean empty members", () => {
  test("cleanWorkspaceMembers skips the clean when there are no members", () => {
    expect.hasAssertions();

    const { calls, spawn } = fakeSpawn(),
      code = cleanWorkspaceMembers({ environment: {}, members: [], spawn });

    expect(code).toBe(0);
    expect(calls).toHaveLength(0);
  });
});

describe("cargo cache clean failure", () => {
  test("cleanWorkspaceMembers reports a failed clean", () => {
    expect.hasAssertions();

    const { spawn } = fakeSpawn({ status: 2 }),
      code = cleanWorkspaceMembers({ environment: {}, members: ["a"], spawn });

    expect(code).toBe(2);
  });
});

describe("cargo cache main clean", () => {
  test("main cleans the members before running cargo without sccache", () => {
    expect.hasAssertions();

    verifyMainCleansMembers();
  });
});

describe("cargo cache empty args", () => {
  test("main refuses an empty argument list without spawning", () => {
    expect.hasAssertions();

    const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(ignoreConsoleError),
      { calls, spawn } = fakeSpawn(),
      code = main([], { members: [], spawn });

    expect(code).toBe(2);
    expect(calls).toHaveLength(0);
    expect(consoleError).toHaveBeenCalledWith(
      "cargo-gate: pass cargo arguments, e.g. test --workspace.",
    );

    consoleError.mockRestore();
  });
});

describe("cargo cache launch failure", () => {
  test("main reports a cargo launch failure", () => {
    expect.hasAssertions();

    const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(ignoreConsoleError),
      code = main(["test"], {
        env: CACHE_ENV,
        install: noInstall,
        members: ["a"],
        spawn: cargoSpawnAfterClean({
          error: new Error("cargo is not on PATH"),
        }),
      });

    expect(code).toBe(1);
    expect(consoleError).toHaveBeenCalledWith(
      "cargo-gate: cargo is not on PATH",
    );

    consoleError.mockRestore();
  });
});

describe("cargo cache signal failure", () => {
  test("main reports a cargo killed by a signal", () => {
    expect.hasAssertions();

    const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(ignoreConsoleError),
      code = main(["test"], {
        env: CACHE_ENV,
        install: noInstall,
        members: ["a"],
        spawn: cargoSpawnAfterClean({ signal: "SIGTERM", status: undefined }),
      });

    expect(code).toBe(1);
    expect(consoleError).toHaveBeenCalledWith(
      "cargo-gate: cargo was killed by SIGTERM.",
    );

    consoleError.mockRestore();
  });
});

describe("cargo cache nonzero status", () => {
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
});

describe("cargo cache cli target", () => {
  test("--print prints the resolved target directory", () => {
    expect.hasAssertions();

    const out = execFileSync(process.execPath, [CLI, "--print"], {
      encoding: "utf8",
      env: { ...process.env, NOTE_HARBOR_CARGO_TARGET: "/tmp/cli-cache" },
    }).trim();

    expect(out).toBe(resolve("/tmp/cli-cache"));
  });
});

describe("cargo cache cli sccache", () => {
  test("--print-sccache prints the resolved sccache directory", () => {
    expect.hasAssertions();

    const out = execFileSync(process.execPath, [CLI, "--print-sccache"], {
      encoding: "utf8",
      env: { ...process.env, NOTE_HARBOR_SCCACHE_DIR: "/tmp/cli-sccache" },
    }).trim();

    expect(out).toBe(resolve("/tmp/cli-sccache"));
  });
});

describe("cargo cache cli invalid argument", () => {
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
