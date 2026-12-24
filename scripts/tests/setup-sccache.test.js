// Exercise the pinned sccache download, checksum check, and tar extraction.
//
// Tests use a synthetic archive and temp binary path, so they never touch the
// Network or the real user cache. Shared helpers live in the sibling support
// Module setup-sccache-support.js.
import { describe, expect, test } from "vitest";
import setupSccache from "../setup-sccache.js";
import setupSccacheCaseHelpers from "./setup-sccache-case-helpers.js";

const { sccacheRelease } = setupSccache,
  {
    verifyDownload,
    verifyExtractMissing,
    verifyExtractNamed,
    verifyReleaseMap,
    verifyReplace,
    verifyReuse,
  } = setupSccacheCaseHelpers;

describe("sccache setup releases", () => {
  test("sccacheRelease maps supported platforms", () => {
    expect.hasAssertions();

    verifyReleaseMap();
  });

  test("sccacheRelease rejects unsupported platforms", () => {
    expect.hasAssertions();

    expect(sccacheRelease("linux", "ia32")).toBeUndefined();
  });
});

describe("sccache setup archive extraction", () => {
  test("extractTarGzFile pulls the named file from the archive", () => {
    expect.hasAssertions();

    verifyExtractNamed();
  });

  test("extractTarGzFile throws when the file is missing", () => {
    expect.hasAssertions();

    verifyExtractMissing();
  });
});

describe("sccache setup download", () => {
  test("ensureSccache downloads, verifies, and writes the binary", async () => {
    expect.hasAssertions();

    await verifyDownload();
  });
});

describe("sccache setup reuse", () => {
  test("ensureSccache reuses a usable binary without fetching", async () => {
    expect.hasAssertions();

    await verifyReuse();
  });
});

describe("sccache setup replace", () => {
  test("ensureSccache replaces an unusable cached binary", async () => {
    expect.hasAssertions();

    await verifyReplace();
  });
});
