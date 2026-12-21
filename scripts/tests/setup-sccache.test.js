// Exercise the pinned sccache download, checksum check, and tar extraction.
//
// Tests use a synthetic archive and temp binary path, so they never touch the
// Network or the real user cache.
import {
  ensureSccache,
  extractTarGzFile,
  sccacheRelease,
} from "../setup-sccache.js";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import { test } from "node:test";
import { tmpdir } from "node:os";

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
  TAR_HEADER_SPACE = 0x20,
  TAR_OCTAL_RADIX = 8,
  TAR_END_ARCHIVE_BYTES = 1024,
  EXECUTABLE_MASK = 0o111,
  SHA256_HEX_LENGTH = 64;

/**
 * @param {Buffer} header
 * @param {{ length: number, offset: number }} field
 * @param {string} value
 * @returns {void}
 */
function writeTarField(header, { offset, length }, value) {
  header.write(value, offset, length, "utf8");
}

/**
 * @param {Buffer} header
 * @param {Buffer} contents
 * @returns {void}
 */
function writeTarHeaderFields(header, contents) {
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
  header.fill(TAR_HEADER_SPACE, TAR_CHECKSUM_OFFSET, TAR_TYPE_OFFSET);
  writeTarField(header, { length: 1, offset: TAR_TYPE_OFFSET }, "0");
}

/**
 * @param {Buffer} header
 * @returns {void}
 */
function writeTarMeta(header) {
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
}

/**
 * @param {Buffer} header
 * @returns {number}
 */
function tarChecksum(header) {
  let sum = 0;
  for (const byte of header) {
    sum += byte;
  }
  return sum;
}

/**
 * @param {Buffer} header
 * @param {number} sum
 * @returns {void}
 */
function writeTarChecksum(header, sum) {
  writeTarField(
    header,
    { length: TAR_OCTAL_FIELD_LENGTH, offset: TAR_CHECKSUM_OFFSET },
    `${sum.toString(TAR_OCTAL_RADIX).padStart(TAR_CHECKSUM_DIGITS, "0")}\0 `,
  );
}

/**
 * @param {Buffer} contents
 * @returns {Buffer}
 */
function paddedBody(contents) {
  const body = Buffer.alloc(
    Math.ceil(contents.length / TAR_BLOCK_SIZE) * TAR_BLOCK_SIZE,
  );
  contents.copy(body);
  return body;
}

/**
 * @param {string} name
 * @param {Buffer} contents
 * @returns {Buffer}
 */
function tarEntry(name, contents) {
  const header = Buffer.alloc(TAR_BLOCK_SIZE),
    body = paddedBody(contents);
  writeTarField(header, { length: TAR_NAME_LENGTH, offset: 0 }, name);
  writeTarHeaderFields(header, contents);
  writeTarMeta(header);
  writeTarChecksum(header, tarChecksum(header));
  return Buffer.concat([header, body]);
}

/**
 * @param {Buffer[]} entries
 * @returns {Buffer}
 */
function tarGz(entries) {
  return gzipSync(
    Buffer.concat([...entries, Buffer.alloc(TAR_END_ARCHIVE_BYTES)]),
  );
}

/**
 * @param {Buffer} buffer
 * @returns {string}
 */
function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

/**
 * @param {{
 *   binary: string,
 *   logs: string[],
 *   release: { asset: string, binary: string, sha256: string, url: string },
 *   requested: string | null,
 *   result: string | null,
 * }} context
 * @returns {void}
 */
function assertDownloadedBinary({ binary, logs, release, requested, result }) {
  assert.equal(result, binary);
  assert.equal(requested, release.url);
  assert.equal(readFileSync(binary, "utf8"), "#!/bin/sh\n");
  assert.match(logs[0], /downloading sccache 0\.21\.0/);
  if (process.platform !== "win32") {
    assert.notEqual(statSync(binary).mode & EXECUTABLE_MASK, 0);
  }
}

void test("sccacheRelease maps supported platforms and rejects the rest", () => {
  const linux = sccacheRelease("linux", "x64"),
    arm64 = sccacheRelease("win32", "arm64"),
    x64 = sccacheRelease("win32", "x64");
  assert.ok(linux);
  assert.ok(arm64);
  assert.ok(x64);
  assert.equal(linux.asset, "sccache-v0.21.0-x86_64-unknown-linux-musl.tar.gz");
  assert.equal(
    linux.url,
    `https://github.com/mozilla/sccache/releases/download/v0.21.0/${
      linux.asset
    }`,
  );
  assert.equal(linux.binary, "sccache");
  assert.equal(arm64.asset, "sccache-v0.21.0-aarch64-pc-windows-msvc.tar.gz");
  assert.equal(x64.binary, "sccache.exe");
  assert.equal(sccacheRelease("linux", "ia32"), null);
});

void test("extractTarGzFile pulls the named file from the archive", () => {
  const archive = tarGz([
    tarEntry("sccache-v0.21.0/README.md", Buffer.from("readme")),
    tarEntry("sccache-v0.21.0/sccache", Buffer.from("binary bytes")),
  ]);
  assert.equal(
    extractTarGzFile(archive, "sccache").toString("utf8"),
    "binary bytes",
  );
});

void test("extractTarGzFile throws when the file is missing", () => {
  const archive = tarGz([tarEntry("pkg/other", Buffer.from("other"))]);
  assert.throws(
    () => extractTarGzFile(archive, "sccache"),
    /did not contain sccache/,
  );
});

void test("ensureSccache downloads, verifies, and writes the binary", async () => {
  const dir = mkdtempSync(join(tmpdir(), "noteharbor-sccache-")),
    binary = join(dir, "sccache"),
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
  let requested = null;
  try {
    const result = await ensureSccache({
      arch: "x64",
      env: { NOTE_HARBOR_SCCACHE_BIN: binary },
      fetchImpl: async (url) => {
        requested = url;
        return {
          arrayBuffer: async () => archive,
          ok: true,
          status: 200,
        };
      },
      home: dir,
      log: (line) => logs.push(line),
      platform: "linux",
      release,
    });

    assertDownloadedBinary({ binary, logs, release, requested, result });
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});

void test("ensureSccache reuses a usable binary without fetching", async () => {
  const dir = mkdtempSync(join(tmpdir(), "noteharbor-sccache-")),
    binary = join(dir, "sccache");
  writeFileSync(binary, "existing");
  let probed = null;
  try {
    const result = await ensureSccache({
      arch: "x64",
      env: { NOTE_HARBOR_SCCACHE_BIN: binary },
      fetchImpl: async () => {
        throw new Error("fetch should not run");
      },
      home: dir,
      log: () => {},
      platform: "linux",
      spawn: (command) => {
        probed = command;
        return { status: 0, stdout: "sccache 0.21.0\n" };
      },
    });
    assert.equal(result, binary);
    assert.equal(probed, binary);
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});

void test("ensureSccache replaces an unusable cached binary", async () => {
  const dir = mkdtempSync(join(tmpdir(), "noteharbor-sccache-")),
    binary = join(dir, "sccache");
  writeFileSync(binary, "broken");
  {
    const archive = tarGz([
        tarEntry("sccache-v0.21.0/sccache", Buffer.from("replacement")),
      ]),
      logs = /** @type {string[]} */ ([]);
    try {
      const result = await ensureSccache({
        arch: "x64",
        env: { NOTE_HARBOR_SCCACHE_BIN: binary },
        fetchImpl: async () => ({
          arrayBuffer: async () => archive,
          ok: true,
          status: 200,
        }),
        home: dir,
        log: (line) => logs.push(line),
        platform: "linux",
        release: {
          asset: "test.tar.gz",
          binary: "sccache",
          sha256: sha256(archive),
          url: "https://example.test/test.tar.gz",
        },
        spawn: () => ({ error: new Error("not executable") }),
      });
      assert.equal(result, binary);
      assert.equal(readFileSync(binary, "utf8"), "replacement");
      assert.match(logs[0], /downloading sccache/);
    } finally {
      rmSync(dir, { force: true, recursive: true });
    }
  }
});

void test("ensureSccache rejects a checksum mismatch", async () => {
  const dir = mkdtempSync(join(tmpdir(), "noteharbor-sccache-")),
    binary = join(dir, "sccache"),
    archive = tarGz([tarEntry("pkg/sccache", Buffer.from("binary"))]),
    logs = /** @type {string[]} */ ([]);
  try {
    const result = await ensureSccache({
      arch: "x64",
      env: { NOTE_HARBOR_SCCACHE_BIN: binary },
      fetchImpl: async () => ({
        arrayBuffer: async () => archive,
        ok: true,
        status: 200,
      }),
      home: dir,
      log: (line) => logs.push(line),
      platform: "linux",
      release: {
        asset: "test.tar.gz",
        binary: "sccache",
        sha256: "0".repeat(SHA256_HEX_LENGTH),
        url: "https://example.test/test.tar.gz",
      },
    });
    assert.equal(result, null);
    assert.equal(existsSync(binary), false);
    assert.match(/** @type {string} */ (logs.at(-1)), /checksum mismatch/);
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});

void test("ensureSccache reports a failed download", async () => {
  const dir = mkdtempSync(join(tmpdir(), "noteharbor-sccache-")),
    binary = join(dir, "sccache"),
    logs = /** @type {string[]} */ ([]);
  try {
    const result = await ensureSccache({
      arch: "x64",
      env: { NOTE_HARBOR_SCCACHE_BIN: binary },
      fetchImpl: async () => ({
        arrayBuffer: async () => new ArrayBuffer(0),
        ok: false,
        status: 404,
      }),
      home: dir,
      log: (line) => logs.push(line),
      platform: "linux",
      release: {
        asset: "test.tar.gz",
        binary: "sccache",
        sha256: "0".repeat(SHA256_HEX_LENGTH),
        url: "https://example.test/test.tar.gz",
      },
    });
    assert.equal(result, null);
    assert.match(/** @type {string} */ (logs.at(-1)), /HTTP 404/);
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});
