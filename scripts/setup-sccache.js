// Download the pinned sccache binary when the local cache does not have it.
//
// `pnpm setup:sccache` calls this directly. `scripts/cargo-gate.js` also calls
// It when neither sccache on PATH nor the cached binary is usable, so the
// First Rust gate run in a checkout can install sccache on its own.
//
// The release is pinned by version and SHA-256 for each supported platform
// And architecture. A failed download or unsupported platform logs a reason
// And returns undefined so the gate keeps its shared target fallback.
import {
  chmodSync,
  mkdirSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import cargoCache from "./cargo-cache.js";
import { createHash } from "node:crypto";
import entryPath from "./entry.js";
import { gunzipSync } from "node:zlib";
import { homedir } from "node:os";
import nodePath from "node:path";
import { spawnSync } from "node:child_process";

/** @typedef {{ target: string, sha256: string }} ReleaseTarget */
/** @typedef {{ asset: string, url: string, sha256: string, binary: string }} Release */
/** @typedef {{ ok: boolean, status: number, arrayBuffer: () => Promise<ArrayBuffer | Uint8Array> }} FetchResult */
/** @typedef {(url: string, init: { signal: AbortSignal }) => Promise<FetchResult>} FetchFn */
/** @typedef {{   env?: NodeJS.ProcessEnv,   platform?: NodeJS.Platform,   arch?: string,   home?: string,   fetchImpl?: FetchFn,   log?: (line: string) => void,   release?: Release | undefined,   spawn?: import("./cargo-cache.js").Spawn, }} EnsureOptions */

const functions = {
    /**
    @param {string} url
    @param {FetchFn} fetchImpl
    @returns {Promise<Buffer>}
    */
    download: async function download(url, fetchImpl) {
      const response = await fetchImpl(url, {
        signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new Error(`download failed with HTTP ${response.status}`);
      }
      return Buffer.from(
        /** @type {ArrayBuffer} */ (await response.arrayBuffer()),
      );
    },
    /**
    @param {{   arch: string,   binary: string,   fetchImpl: FetchFn,   log: (line: string) => void,   platform: NodeJS.Platform,   release: Release, }} context
    @returns {Promise<string | undefined>}
    */
    downloadAndInstall: async function downloadAndInstall({
      arch,
      binary,
      fetchImpl,
      log,
      platform,
      release,
    }) {
      try {
        log(
          `setup-sccache: downloading sccache ${SCCACHE_VERSION} for ` +
            `${platform}-${arch}.`,
        );
        const archive = await fetchVerified(release, fetchImpl);
        installBinary(archive, release, binary);
        return binary;
      } catch (error) {
        log(
          `setup-sccache: ${/** @type {Error} */ (error).message}. ` +
            `Falling back to the shared target directory.`,
        );
        return;
      }
    },
    /**
    @param {EnsureOptions} [options]
    @returns {Promise<string | undefined>}
    */
    ensureSccache: async function ensureSccache(options = {}) {
      const {
          env: environment = process.env,
          platform = process.platform,
          arch = process.arch,
          home = homedir(),
          fetchImpl = fetch,
          log = console.error,
          release: providedRelease,
          spawn = defaultSpawn,
        } = options,
        binary = resolveSccacheBinary({ env: environment, home, platform });
      if (isCachedSccacheAvailable(environment, spawn, binary)) {
        return binary;
      }
      {
        const release = providedRelease ?? sccacheRelease(platform, arch);
        if (!release) {
          log(`setup-sccache: no prebuilt sccache for ${platform}-${arch}.`);
          return;
        }
        return await downloadAndInstall({
          arch,
          binary,
          fetchImpl,
          log,
          platform,
          release,
        });
      }
    },
    /**
    @param {Buffer} archive
    @param {string} filename
    @returns {Buffer}
    */
    extractTarGzFile: function extractTarGzFile(archive, filename) {
      const found = findTarEntry(gunzipSync(archive), filename);
      if (found) {
        return found;
      }
      throw new Error(`archive did not contain ${filename}`);
    },
    /**
    @param {Release} release
    @param {FetchFn} fetchImpl
    @returns {Promise<Buffer>}
    */
    fetchVerified: async function fetchVerified(release, fetchImpl) {
      const archive = await download(release.url, fetchImpl),
        actual = createHash("sha256").update(archive).digest("hex");
      if (actual !== release.sha256) {
        throw new Error(`checksum mismatch for ${release.asset}`);
      }
      return archive;
    },
    /**
    @param {Buffer} tar
    @param {string} filename
    @returns {Buffer | undefined}
    */
    findTarEntry: function findTarEntry(tar, filename) {
      let offset = 0;
      while (offset + TAR_BLOCK_SIZE <= tar.length) {
        const entry = readTarEntry(tar, offset, filename);
        if (entry === undefined) {
          return;
        }
        if (entry.data) {
          return entry.data;
        }
        offset = entry.nextOffset;
      }
      return;
    },
    /**
    @param {Buffer} archive
    @param {Release} release
    @param {string} binary
    @returns {void}
    */
    installBinary: function installBinary(archive, release, binary) {
      const executable = extractTarGzFile(archive, release.binary);
      mkdirSync(dirname(binary), { recursive: true });
      replaceBinary(binary, executable);
    },
    /**
    @param {Buffer} header
    @returns {{ fullName: string, size: number }}
    */
    parseTarHeader: function parseTarHeader(header) {
      const size = Number.parseInt(
        tarString(header, TAR_SIZE_OFFSET, TAR_SIZE_END).trim() || "0",
        8,
      );
      if (!Number.isFinite(size) || size < 0) {
        throw new Error("archive has an invalid tar entry size");
      }
      {
        const name = tarString(header, 0, TAR_NAME_LENGTH),
          prefix = tarString(header, TAR_PREFIX_OFFSET, TAR_PREFIX_END);
        if (prefix) {
          return { fullName: `${prefix}/${name}`, size };
        }
        return { fullName: name, size };
      }
    },
    /**
    @param {Buffer} tar
    @param {number} offset
    @param {string} filename
    @returns {{ data: Buffer | undefined, nextOffset: number } | undefined}
    */
    readTarEntry: function readTarEntry(tar, offset, filename) {
      const header = tar.subarray(offset, offset + TAR_BLOCK_SIZE),
        { fullName, size } = parseTarHeader(header);
      if (header.every((byte) => byte === 0)) {
        return;
      }
      {
        const dataStart = offset + TAR_BLOCK_SIZE;
        if (
          tarEntryType(header) === "0" &&
          (fullName === filename || fullName.endsWith(`/${filename}`))
        ) {
          return {
            data: Buffer.from(tar.subarray(dataStart, dataStart + size)),
            nextOffset: dataStart,
          };
        }
        return {
          data: undefined,
          nextOffset:
            dataStart + Math.ceil(size / TAR_BLOCK_SIZE) * TAR_BLOCK_SIZE,
        };
      }
    },
    /**
    @param {string} binary
    @param {Buffer} executable
    @returns {void}
    */
    replaceBinary: function replaceBinary(binary, executable) {
      const temporary = `${binary}.${process.pid}.tmp`;
      try {
        writeFileSync(temporary, executable);
        chmodSync(temporary, EXECUTABLE_FILE_MODE);
        rmSync(binary, { force: true });
        renameSync(temporary, binary);
      } finally {
        rmSync(temporary, { force: true });
      }
    },
    /**
    @param {NodeJS.Platform} [platform]
    @param {string} [arch]
    @returns {Release | undefined}
    */
    sccacheRelease: function sccacheRelease(
      platform = process.platform,
      arch = process.arch,
    ) {
      const spec = RELEASE_TARGETS[`${platform}-${arch}`];
      if (!spec) {
        return;
      }
      {
        const asset = `sccache-v${SCCACHE_VERSION}-${spec.target}.tar.gz`;
        return {
          asset,
          binary: sccacheBinaryName(platform),
          sha256: spec.sha256,
          url:
            `https://github.com/mozilla/sccache/releases/download/` +
            `v${SCCACHE_VERSION}/${asset}`,
        };
      }
    },
    /**
    @param {number} code
    @returns {void}
    */
    setExitCode: function setExitCode(code) {
      process.exitCode = code;
    },
    /**
    @param {Buffer} header
    @returns {string}
    */
    tarEntryType: function tarEntryType(header) {
      if (header[TAR_TYPE_OFFSET] === 0) {
        return "0";
      }
      return String.fromCodePoint(header[TAR_TYPE_OFFSET]);
    },
    /**
    @param {Buffer} buffer
    @param {number} start
    @param {number} end
    @returns {string}
    */
    tarString: function tarString(buffer, start, end) {
      const slice = buffer.subarray(start, end),
        zero = slice.indexOf(0);
      let endIndex = zero;
      if (zero === -1) {
        endIndex = slice.length;
      }
      return slice.subarray(0, endIndex).toString("utf8");
    },
  },
  {
    download,
    downloadAndInstall,
    ensureSccache,
    extractTarGzFile,
    fetchVerified,
    findTarEntry,
    installBinary,
    parseTarHeader,
    readTarEntry,
    replaceBinary,
    sccacheRelease,
    setExitCode,
    tarEntryType,
    tarString,
  } = functions,
  { isCachedSccacheAvailable, resolveSccacheBinary, sccacheBinaryName } =
    cargoCache,
  { dirname } = nodePath,
  SCCACHE_VERSION = "0.21.0",
  DOWNLOAD_TIMEOUT_MS = 60_000,
  EXECUTABLE_FILE_MODE = 0o755,
  TAR_BLOCK_SIZE = 512,
  TAR_NAME_LENGTH = 100,
  TAR_PREFIX_OFFSET = 345,
  TAR_PREFIX_END = 500,
  TAR_SIZE_OFFSET = 124,
  TAR_SIZE_END = 136,
  TAR_TYPE_OFFSET = 156,
  RELEASE_TARGETS = /** @type {Record<string, ReleaseTarget>} */ ({
    "darwin-arm64": {
      sha256:
        "64d017986906adbec6cadbae46d3c43ede9ce9a330c5a79fc4f00aaa80abecb1",
      target: "aarch64-apple-darwin",
    },
    "darwin-x64": {
      sha256:
        "6147262d206bc0ab3ceff0bae4abdcbc22e9e0ff9993aea1f1d56217b84157de",
      target: "x86_64-apple-darwin",
    },
    "linux-arm64": {
      sha256:
        "3665b29aa28a6bf40eb13cbc559a0597822d3cf6c868015de1dacd8372266918",
      target: "aarch64-unknown-linux-musl",
    },
    "linux-x64": {
      sha256:
        "178e37c0b0d48f8f95f72b6ea9e1f2c1327be93822dc98de36d25c851dc65c80",
      target: "x86_64-unknown-linux-musl",
    },
    "win32-arm64": {
      sha256:
        "48c797c348701e6afd1f16df28edbfb16713163c08829608b14aae40c65c7b5c",
      target: "aarch64-pc-windows-msvc",
    },
    "win32-x64": {
      sha256:
        "70c0123db19dca4599c572908846b974c4e1a24525e34a311ce2c6476504ca22",
      target: "x86_64-pc-windows-msvc",
    },
  }),
  entry = entryPath(process.argv[1]),
  defaultSpawn = /** @type {import("./cargo-cache.js").Spawn} */ (spawnSync),
  moduleExports = {
    ensureSccache,
    extractTarGzFile,
    sccacheRelease,
  };

if (entry === realpathSync(import.meta.filename)) {
  const binary = await ensureSccache();
  if (binary) {
    console.log(binary);
  } else {
    console.error("setup-sccache: could not install sccache.");
    setExitCode(1);
  }
}

export default moduleExports;
