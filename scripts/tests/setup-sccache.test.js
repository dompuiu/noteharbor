// Exercise the pinned sccache download, checksum check, and tar extraction.
//
// Tests use a synthetic archive and temp binary path, so they never touch the
// Network or the real user cache.
import { describe, expect, test } from "vitest";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import nodePath from "node:path";
import setupSccache from "../setup-sccache.js";
import { tmpdir } from "node:os";

/** @typedef {import("../setup-sccache.js").ReadonlyBuffer} ReadonlyBuffer */
/** @typedef {{ readonly write: ((value: string) => number) & ((value: string, offset: number, length: number, encoding?: BufferEncoding) => number) }} MutableBuffer */

const TAR_BLOCK_SIZE = 512,
  TAR_NAME_LENGTH = 100,
  TAR_PERMISSION_OFFSET = 100,
  TAR_UID_OFFSET = 108,
  TAR_GID_OFFSET = 116,
  TAR_OCTAL_FIELD_LENGTH = 8,
  TAR_SIZE_OFFSET = 124,
  TAR_NUMERIC_FIELD_LENGTH = 12,
  TAR_SIZE_DIGITS = 11,
  TAR_MTIME_OFFSET = 136,
  TAR_CHECKSUM_OFFSET = 148,
  TAR_CHECKSUM_DIGITS = 6,
  TAR_TYPE_OFFSET = 156,
  TAR_MAGIC_OFFSET = 257,
  TAR_MAGIC_LENGTH = 6,
  TAR_VERSION_OFFSET = 263,
  TAR_VERSION_LENGTH = 2,
  TAR_OCTAL_RADIX = 8,
  TAR_END_ARCHIVE_BYTES = 1024,
  EXECUTABLE_MASK = 0o111,
  {
    assertDownloadedBinary,
    bufferFromBytes,
    paddedBody,
    requireRelease,
    sha256,
    tarChecksum,
    tarEntry,
    tarGz,
    writeTarChecksum,
    writeTarField,
    writeTarHeaderFields,
    writeTarMeta,
  } = {
    /**
    @param {{ readonly binary: string, readonly logs: readonly string[], readonly release: { readonly asset: string, readonly binary: string, readonly sha256: string, readonly url: string }, readonly requested: string | undefined, readonly result: string | undefined }} context
    @returns {void}
    */
    assertDownloadedBinary: ({ binary, logs, release, requested, result }) => {
      expect(result).toBe(binary);
      expect(requested).toBe(release.url);
      expect(readFileSync(binary, "utf8")).toBe("#!/bin/sh\n");
      expect(logs[0]).toMatch(/downloading sccache 0\.21\.0/);

      if (process.platform !== "win32") {
        expect(statSync(binary).mode & EXECUTABLE_MASK).not.toBe(0);
      }
    },
    /**
    @param {ReadonlyBuffer} contents
    @returns {Buffer}
    */
    bufferFromBytes: (contents) => {
      const buffer = Buffer.alloc(contents.length);
      for (let index = 0; index < contents.length; index += 1) {
        const byte = contents.at(index);
        if (byte !== undefined) {
          buffer[index] = byte;
        }
      }
      return buffer;
    },
    /**
    @param {ReadonlyBuffer} contents
    @returns {Buffer}
    */
    paddedBody: (contents) => {
      const body = Buffer.alloc(
        Math.ceil(contents.length / TAR_BLOCK_SIZE) * TAR_BLOCK_SIZE,
      );
      for (let index = 0; index < contents.length; index += 1) {
        const byte = contents.at(index);
        if (byte !== undefined) {
          body[index] = byte;
        }
      }
      return body;
    },
    /**
    @param {{ readonly asset: string, readonly binary: string, readonly sha256: string, readonly url: string } | undefined} release
    @returns {{ readonly asset: string, readonly binary: string, readonly sha256: string, readonly url: string }}
    */
    requireRelease: (release) => {
      if (release === undefined) {
        throw new Error("expected supported sccache releases");
      }
      return release;
    },
    /**
    @param {ReadonlyBuffer} buffer
    @returns {string}
    */
    sha256: (buffer) =>
      createHash("sha256").update(bufferFromBytes(buffer)).digest("hex"),
    /**
    @param {ReadonlyBuffer} header
    @returns {number}
    */
    tarChecksum: (header) => {
      let sum = 0;
      for (let index = 0; index < header.length; index += 1) {
        const byte = header.at(index);
        if (byte !== undefined) {
          sum += byte;
        }
      }
      return sum;
    },
    /**
    @param {string} name
    @param {ReadonlyBuffer} contents
    @returns {Buffer}
    */
    tarEntry: (name, contents) => {
      const header = Buffer.alloc(TAR_BLOCK_SIZE),
        body = paddedBody(contents);
      writeTarField(header, { length: TAR_NAME_LENGTH, offset: 0 }, name);
      writeTarHeaderFields(header, contents);
      writeTarMeta(header);
      writeTarChecksum(header, tarChecksum(header));
      return Buffer.concat([header, body]);
    },
    /**
    @param {readonly ReadonlyBuffer[]} entries
    @returns {Buffer}
    */
    tarGz: (entries) => {
      const returnValue = gzipSync(
        Buffer.concat([
          ...entries.map((entry) => bufferFromBytes(entry)),
          Buffer.alloc(TAR_END_ARCHIVE_BYTES),
        ]),
      );
      return returnValue;
    },
    /**
    @param {MutableBuffer} header
    @param {number} sum
    @returns {void}
    */
    writeTarChecksum: (header, sum) => {
      writeTarField(
        header,
        { length: TAR_OCTAL_FIELD_LENGTH, offset: TAR_CHECKSUM_OFFSET },
        `${sum.toString(TAR_OCTAL_RADIX).padStart(TAR_CHECKSUM_DIGITS, "0")}\0 `,
      );
    },
    /**
    @param {MutableBuffer} header
    @param {{ readonly length: number, readonly offset: number }} field
    @param {string} value
    @returns {void}
    */
    writeTarField: (header, { offset, length }, value) => {
      header.write(value, offset, length, "utf8");
    },
    /**
    @param {MutableBuffer} header
    @param {ReadonlyBuffer} contents
    @returns {void}
    */
    writeTarHeaderFields: (header, contents) => {
      writeTarField(
        header,
        { length: TAR_OCTAL_FIELD_LENGTH, offset: TAR_PERMISSION_OFFSET },
        "0000755\0",
      );
      writeTarField(
        header,
        { length: TAR_OCTAL_FIELD_LENGTH, offset: TAR_UID_OFFSET },
        "0000000\0",
      );
      writeTarField(
        header,
        { length: TAR_OCTAL_FIELD_LENGTH, offset: TAR_GID_OFFSET },
        "0000000\0",
      );
      writeTarField(
        header,
        { length: TAR_NUMERIC_FIELD_LENGTH, offset: TAR_SIZE_OFFSET },
        `${contents.length.toString(TAR_OCTAL_RADIX).padStart(TAR_SIZE_DIGITS, "0")}\0`,
      );
      writeTarField(
        header,
        { length: TAR_NUMERIC_FIELD_LENGTH, offset: TAR_MTIME_OFFSET },
        "00000000000\0",
      );
      const spaces = " ".repeat(TAR_TYPE_OFFSET - TAR_CHECKSUM_OFFSET);
      header.write(spaces, TAR_CHECKSUM_OFFSET, spaces.length, "utf8");
      writeTarField(header, { length: 1, offset: TAR_TYPE_OFFSET }, "0");
    },
    /**
    @param {MutableBuffer} header
    @returns {void}
    */
    writeTarMeta: (header) => {
      writeTarField(
        header,
        { length: TAR_MAGIC_LENGTH, offset: TAR_MAGIC_OFFSET },
        "ustar\0",
      );
      writeTarField(
        header,
        { length: TAR_VERSION_LENGTH, offset: TAR_VERSION_OFFSET },
        "00",
      );
    },
  },
  { ensureSccache, extractTarGzFile, sccacheRelease } = setupSccache,
  { join } = nodePath,
  SHA256_HEX_LENGTH = 64;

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

describe("sccache setup 2", () => {
  test("ensureSccache rejects a checksum mismatch", async () => {
    expect.hasAssertions();

    const directory = mkdtempSync(join(tmpdir(), "noteharbor-sccache-")),
      binary = join(directory, "sccache"),
      archive = tarGz([tarEntry("pkg/sccache", Buffer.from("binary"))]),
      logs = /** @type {string[]} */ ([]);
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
          sha256: "0".repeat(SHA256_HEX_LENGTH),
          url: "https://example.test/test.tar.gz",
        },
      });

      expect(result).toBeUndefined();
      expect(existsSync(binary)).toBe(false);
      expect(logs.at(-1)).toMatch(/checksum mismatch/);
    } finally {
      rmSync(directory, { force: true, recursive: true });
    }
  });

  test("ensureSccache reports a failed download", async () => {
    expect.hasAssertions();

    const directory = mkdtempSync(join(tmpdir(), "noteharbor-sccache-")),
      binary = join(directory, "sccache"),
      logs = /** @type {string[]} */ ([]);
    try {
      const result = await ensureSccache({
        arch: "x64",
        env: { NOTE_HARBOR_SCCACHE_BIN: binary },
        fetchImpl: async () => {
          const returnValue = {
            arrayBuffer: async () => {
              await Promise.resolve();
              return new ArrayBuffer(0);
            },
            ok: false,
            status: 404,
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
          sha256: "0".repeat(SHA256_HEX_LENGTH),
          url: "https://example.test/test.tar.gz",
        },
      });

      expect(result).toBeUndefined();
      expect(logs.at(-1)).toMatch(/HTTP 404/);
    } finally {
      rmSync(directory, { force: true, recursive: true });
    }
  });
});
