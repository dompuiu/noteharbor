// Exercise the pinned sccache download, checksum check, and tar extraction.
//
// Tests use a synthetic archive and temp binary path, so they never touch the
// Network or the real user cache. Shared helpers live in the sibling support
// Module setup-sccache-support.js.
import { describe, expect, test } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import nodePath from "node:path";
import setupSccache from "../setup-sccache.js";
import setupSccacheSupport from "./setup-sccache-support.js";
import { tmpdir } from "node:os";

const { ensureSccache, extractTarGzFile, sccacheRelease } = setupSccache,
  { assertDownloadedBinary, requireRelease, sha256, tarEntry, tarGz } =
    setupSccacheSupport,
  { join } = nodePath;

describe("sccache setup", () => {
  test("sccacheRelease maps supported platforms", () => {
    expect.hasAssertions();

    const linux = requireRelease(sccacheRelease("linux", "x64")),
      arm64 = requireRelease(sccacheRelease("win32", "arm64")),
      x64 = requireRelease(sccacheRelease("win32", "x64"));

    expect([linux.asset, arm64.asset]).toStrictEqual([
      "sccache-v0.21.0-x86_64-unknown-linux-musl.tar.gz",
      "sccache-v0.21.0-aarch64-pc-windows-msvc.tar.gz",
    ]);
    expect(linux.url).toBe(
      "https://github.com/mozilla/sccache/releases/download/v0.21.0/" +
        "sccache-v0.21.0-x86_64-unknown-linux-musl.tar.gz",
    );
    expect([linux.binary, x64.binary]).toStrictEqual([
      "sccache",
      "sccache.exe",
    ]);
  });

  test("sccacheRelease rejects unsupported platforms", () => {
    expect.hasAssertions();

    expect(sccacheRelease("linux", "ia32")).toBeUndefined();
  });

  test("extractTarGzFile pulls the named file from the archive", () => {
    expect.hasAssertions();

    const archive = tarGz([
      tarEntry("sccache-v0.21.0/README.md", Buffer.from("readme")),
      tarEntry("sccache-v0.21.0/sccache", Buffer.from("binary bytes")),
    ]);

    expect(extractTarGzFile(archive, "sccache").toString("utf8")).toBe(
      "binary bytes",
    );
  });

  test("extractTarGzFile throws when the file is missing", () => {
    expect.hasAssertions();

    const archive = tarGz([tarEntry("pkg/other", Buffer.from("other"))]);

    expect(() => extractTarGzFile(archive, "sccache")).toThrow(
      /did not contain sccache/,
    );
  });

  test("ensureSccache downloads, verifies, and writes the binary", async () => {
    expect.hasAssertions();

    const directory = mkdtempSync(join(tmpdir(), "noteharbor-sccache-")),
      binary = join(directory, "sccache"),
      archive = tarGz([
        tarEntry("sccache-v0.21.0/sccache", Buffer.from("#!/bin/sh\n")),
      ]),
      release = {
        asset: "test.tar.gz",
        binary: "sccache",
        sha256: sha256(archive),
        url: "https://example.test/test.tar.gz",
      },
      logs = /** @type {string[]} */ ([]);
    let requested = "";
    try {
      const result = await ensureSccache({
        arch: "x64",
        env: { NOTE_HARBOR_SCCACHE_BIN: binary },
        fetchImpl: async (url) => {
          requested = url;
          await Promise.resolve();
          return {
            arrayBuffer: async () => {
              await Promise.resolve();
              return archive;
            },
            ok: true,
            status: 200,
          };
        },
        home: directory,
        log: (line) => {
          logs.push(line);
        },
        platform: "linux",
        release,
      });

      assertDownloadedBinary({ binary, logs, release, requested, result });
    } finally {
      rmSync(directory, { force: true, recursive: true });
    }
  });

  test("ensureSccache reuses a usable binary without fetching", async () => {
    expect.hasAssertions();

    const directory = mkdtempSync(join(tmpdir(), "noteharbor-sccache-")),
      binary = join(directory, "sccache");
    writeFileSync(binary, "existing");
    let probed = "";
    try {
      const result = await ensureSccache({
        arch: "x64",
        env: { NOTE_HARBOR_SCCACHE_BIN: binary },
        fetchImpl: async () => {
          await Promise.resolve();
          throw new Error("fetch should not run");
        },
        home: directory,
        log: () => {},
        platform: "linux",
        spawn: (command) => {
          probed = command;
          return { status: 0, stdout: "sccache 0.21.0\n" };
        },
      });

      expect(result).toBe(binary);
      expect(probed).toBe(binary);
    } finally {
      rmSync(directory, { force: true, recursive: true });
    }
  });

  test("ensureSccache replaces an unusable cached binary", async () => {
    expect.hasAssertions();

    const directory = mkdtempSync(join(tmpdir(), "noteharbor-sccache-")),
      binary = join(directory, "sccache"),
      archive = tarGz([
        tarEntry("sccache-v0.21.0/sccache", Buffer.from("replacement")),
      ]),
      logs = /** @type {string[]} */ ([]);
    writeFileSync(binary, "broken");
    try {
      const result = await ensureSccache({
        arch: "x64",
        env: { NOTE_HARBOR_SCCACHE_BIN: binary },
        fetchImpl: async () => {
          const returnValue = {
            arrayBuffer: async () => {
              await Promise.resolve();
              return archive;
            },
            ok: true,
            status: 200,
          };
          await Promise.resolve();
          return returnValue;
        },
        home: directory,
        log: (line) => {
          logs.push(line);
        },
        platform: "linux",
        release: {
          asset: "test.tar.gz",
          binary: "sccache",
          sha256: sha256(archive),
          url: "https://example.test/test.tar.gz",
        },
        spawn: () => ({ error: new Error("not executable") }),
      });

      expect(result).toBe(binary);
      expect(readFileSync(binary, "utf8")).toBe("replacement");
      expect(logs[0]).toMatch(/downloading sccache/);
    } finally {
      rmSync(directory, { force: true, recursive: true });
    }
  });
});
