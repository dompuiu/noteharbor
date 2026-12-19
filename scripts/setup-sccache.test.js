// Exercise the pinned sccache download, checksum check, and tar extraction.
//
// Tests use a synthetic archive and temp binary path, so they never touch the
// network or the real user cache.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import {
  ensureSccache,
  extractTarGzFile,
  sccacheRelease,
} from "./setup-sccache.js";

function tarEntry(name, contents) {
  const header = Buffer.alloc(512);
  header.write(name, 0, 100, "utf8");
  header.write("0000755\0", 100, 8, "utf8");
  header.write("0000000\0", 108, 8, "utf8");
  header.write("0000000\0", 116, 8, "utf8");
  header.write(
    `${contents.length.toString(8).padStart(11, "0")}\0`,
    124,
    12,
    "utf8",
  );
  header.write("00000000000\0", 136, 12, "utf8");
  header.fill(0x20, 148, 156);
  header.write("0", 156, 1, "utf8");
  header.write("ustar\0", 257, 6, "utf8");
  header.write("00", 263, 2, "utf8");
  let sum = 0;
  for (const byte of header) {
    sum += byte;
  }
  header.write(`${sum.toString(8).padStart(6, "0")}\0 `, 148, 8, "utf8");
  const body = Buffer.alloc(Math.ceil(contents.length / 512) * 512);
  contents.copy(body);
  return Buffer.concat([header, body]);
}

function tarGz(entries) {
  return gzipSync(Buffer.concat([...entries, Buffer.alloc(1024)]));
}

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

void test("sccacheRelease maps supported platforms and rejects the rest", () => {
  const linux = sccacheRelease("linux", "x64");
  assert.equal(linux.asset, "sccache-v0.21.0-x86_64-unknown-linux-musl.tar.gz");
  assert.equal(
    linux.url,
    `https://github.com/mozilla/sccache/releases/download/v0.21.0/${
      linux.asset
    }`,
  );
  assert.equal(linux.binary, "sccache");
  assert.equal(
    sccacheRelease("win32", "arm64").asset,
    "sccache-v0.21.0-aarch64-pc-windows-msvc.tar.gz",
  );
  assert.equal(sccacheRelease("win32", "x64").binary, "sccache.exe");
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
  const dir = mkdtempSync(join(tmpdir(), "noteharbor-sccache-"));
  const binary = join(dir, "sccache");
  const archive = tarGz([
    tarEntry("sccache-v0.21.0/sccache", Buffer.from("#!/bin/sh\n")),
  ]);
  const release = {
    asset: "test.tar.gz",
    url: "https://example.test/test.tar.gz",
    sha256: sha256(archive),
    binary: "sccache",
  };
  const logs = [];
  let requested = null;
  try {
    const result = await ensureSccache({
      env: { NOTE_HARBOR_SCCACHE_BIN: binary },
      platform: "linux",
      arch: "x64",
      home: dir,
      log: (line) => logs.push(line),
      release,
      fetchImpl: async (url) => {
        requested = url;
        return {
          ok: true,
          status: 200,
          arrayBuffer: async () => archive,
        };
      },
    });

    assert.equal(result, binary);
    assert.equal(requested, release.url);
    assert.equal(readFileSync(binary, "utf8"), "#!/bin/sh\n");
    assert.match(logs[0], /downloading sccache 0\.21\.0/);
    if (process.platform !== "win32") {
      assert.notEqual(statSync(binary).mode & 0o111, 0);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

void test("ensureSccache reuses a usable binary without fetching", async () => {
  const dir = mkdtempSync(join(tmpdir(), "noteharbor-sccache-"));
  const binary = join(dir, "sccache");
  writeFileSync(binary, "existing");
  let probed = null;
  try {
    const result = await ensureSccache({
      env: { NOTE_HARBOR_SCCACHE_BIN: binary },
      platform: "linux",
      arch: "x64",
      home: dir,
      log: () => {},
      spawn: (command) => {
        probed = command;
        return { status: 0, stdout: "sccache 0.21.0\n" };
      },
      fetchImpl: async () => {
        throw new Error("fetch should not run");
      },
    });
    assert.equal(result, binary);
    assert.equal(probed, binary);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

void test("ensureSccache replaces an unusable cached binary", async () => {
  const dir = mkdtempSync(join(tmpdir(), "noteharbor-sccache-"));
  const binary = join(dir, "sccache");
  writeFileSync(binary, "broken");
  const archive = tarGz([
    tarEntry("sccache-v0.21.0/sccache", Buffer.from("replacement")),
  ]);
  const logs = [];
  try {
    const result = await ensureSccache({
      env: { NOTE_HARBOR_SCCACHE_BIN: binary },
      platform: "linux",
      arch: "x64",
      home: dir,
      log: (line) => logs.push(line),
      spawn: () => ({ error: new Error("not executable") }),
      release: {
        asset: "test.tar.gz",
        url: "https://example.test/test.tar.gz",
        sha256: sha256(archive),
        binary: "sccache",
      },
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        arrayBuffer: async () => archive,
      }),
    });
    assert.equal(result, binary);
    assert.equal(readFileSync(binary, "utf8"), "replacement");
    assert.match(logs[0], /downloading sccache/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

void test("ensureSccache rejects a checksum mismatch", async () => {
  const dir = mkdtempSync(join(tmpdir(), "noteharbor-sccache-"));
  const binary = join(dir, "sccache");
  const archive = tarGz([tarEntry("pkg/sccache", Buffer.from("binary"))]);
  const logs = [];
  try {
    const result = await ensureSccache({
      env: { NOTE_HARBOR_SCCACHE_BIN: binary },
      platform: "linux",
      arch: "x64",
      home: dir,
      log: (line) => logs.push(line),
      release: {
        asset: "test.tar.gz",
        url: "https://example.test/test.tar.gz",
        sha256: "0".repeat(64),
        binary: "sccache",
      },
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        arrayBuffer: async () => archive,
      }),
    });
    assert.equal(result, null);
    assert.equal(existsSync(binary), false);
    assert.match(logs.at(-1), /checksum mismatch/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

void test("ensureSccache reports a failed download", async () => {
  const dir = mkdtempSync(join(tmpdir(), "noteharbor-sccache-"));
  const binary = join(dir, "sccache");
  const logs = [];
  try {
    const result = await ensureSccache({
      env: { NOTE_HARBOR_SCCACHE_BIN: binary },
      platform: "linux",
      arch: "x64",
      home: dir,
      log: (line) => logs.push(line),
      release: {
        asset: "test.tar.gz",
        url: "https://example.test/test.tar.gz",
        sha256: "0".repeat(64),
        binary: "sccache",
      },
      fetchImpl: async () => ({
        ok: false,
        status: 404,
        arrayBuffer: async () => new ArrayBuffer(0),
      }),
    });
    assert.equal(result, null);
    assert.match(logs.at(-1), /HTTP 404/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
