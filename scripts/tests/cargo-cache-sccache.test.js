// Exercise cargo-gate sccache detection, installation, and fallback paths.
//
// `pnpm test:scripts` runs this suite. Shared helpers live in the sibling
// Support module cargo-cache-support.js.
import { describe, expect, test } from "vitest";
import cargoCacheSccacheCases from "./cargo-cache-sccache-cases.js";

const {
  verifyFallsBackOnSetupFailure,
  verifyFallsBackOnTooOld,
  verifyInstallsSccache,
  verifyNoCleanWithSccache,
  verifySccacheBinOverride,
  verifySccacheSkipClean,
  verifySkipsCleanFailure,
} = cargoCacheSccacheCases;

describe("cargo cache 3 sccache use", () => {
  test("main uses sccache without cleaning workspace members", () => {
    expect.hasAssertions();

    verifyNoCleanWithSccache();
  });

  test("main detects sccache and skips the clean", () => {
    expect.hasAssertions();

    verifySccacheSkipClean();
  });

  test("main honors NOTE_HARBOR_SCCACHE_BIN over sccache on PATH", () => {
    expect.hasAssertions();

    verifySccacheBinOverride();
  });
});

describe("cargo cache 3 install", () => {
  test("main installs sccache when it is missing", () => {
    expect.hasAssertions();

    verifyInstallsSccache();
  });
});

describe("cargo cache 3 fallbacks", () => {
  test("main falls back to the shared target when sccache setup fails", () => {
    expect.hasAssertions();

    verifyFallsBackOnSetupFailure();
  });

  test("main falls back when sccache is too old", () => {
    expect.hasAssertions();

    verifyFallsBackOnTooOld();
  });

  test("main skips the command when the member clean fails", () => {
    expect.hasAssertions();

    verifySkipsCleanFailure();
  });
});
