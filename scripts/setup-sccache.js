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
/** @typedef {{ readonly target: string, readonly sha256: string }} ReleaseTarget */
/** @typedef {{ readonly asset: string, readonly url: string, readonly sha256: string, readonly binary: string }} Release */
/** @typedef {{ readonly ok: boolean, readonly status: number, readonly arrayBuffer: () => Promise<ArrayBuffer | Uint8Array> }} FetchResult */
/** @typedef {(url: string, init: { readonly signal: Readonly<AbortSignal> }) => Promise<FetchResult>} FetchFn */
/** @typedef {{ readonly at: (index: number) => number | undefined, readonly indexOf: (value: number) => number, readonly length: number, readonly subarray: (start?: number, end?: number) => Buffer, readonly toString: (encoding?: BufferEncoding) => string }} ReadonlyBuffer */
/** @typedef {{ readonly arch?: string, readonly env?: Readonly<NodeJS.ProcessEnv>, readonly fetchImpl?: FetchFn, readonly home?: string, readonly log?: (line: string) => void, readonly platform?: NodeJS.Platform, readonly release?: Release | undefined, readonly spawn?: import("./cargo-cache.js").Spawn }} EnsureOptions */

const {
    defaultSpawn,
    isCachedSccacheAvailable,
    resolveSccacheBinary,
    sccacheBinaryName,
  } = cargoCache,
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
  RELEASE_TARGETS =
    /** @type {Readonly<Record<string, ReleaseTarget | undefined>>} */ ({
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
  {
    download,
    downloadAndInstall,
    ensureSccache,
    extractTarGzFile,
    fetchVerified,
    findTarEntry,
    installBinary,
    isZeroBlock,
    parseTarHeader,
    readTarEntry,
    replaceBinary,
    sccacheRelease,
    setExitCode,
    tarEntryType,
    tarString,
  } = {
    /**
    @param {string} url
    @param {FetchFn} fetchImpl
    @returns {Promise<Buffer>}
    */
    download: async (url, fetchImpl) => {
      const response = await fetchImpl(url, {
        signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
      });
      if (!response.ok) {
        throw new Error(`download failed with HTTP ${response.status}`);
      }
      {
        const data = await response.arrayBuffer();
        if (ArrayBuffer.isView(data)) {
          return Buffer.from(data.buffer, data.byteOffset, data.byteLength);
        }
        return Buffer.from(data);
      }
    },
    /**
    @param {{ readonly arch: string, readonly binary: string, readonly fetchImpl: FetchFn, readonly log: (line: string) => void, readonly platform: NodeJS.Platform, readonly release: Release }} context
    @returns {Promise<string | undefined>}
    */
    downloadAndInstall: async ({
      arch,
      binary,
      fetchImpl,
      log,
      platform,
      release,
    }) => {
      try {
        log(
          `setup-sccache: downloading sccache ${SCCACHE_VERSION} for ` +
            `${platform}-${arch}.`,
        );
        const archive = await fetchVerified(release, fetchImpl);
        installBinary(archive, release, binary);
        return binary;
      } catch (error) {
        let message = String(error);
        if (
          typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof error.message === "string"
        ) {
          message = error.message;
        }
        log(
          `setup-sccache: ${message}. ` +
            `Falling back to the shared target directory.`,
        );
        return void 0;
      }
    },
    /**
    @param {EnsureOptions} [options]
    @returns {Promise<string | undefined>}
    */
    ensureSccache: async (options = {}) => {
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
        if (release === undefined) {
          log(`setup-sccache: no prebuilt sccache for ${platform}-${arch}.`);
          return void 0;
        }
        return downloadAndInstall({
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
    @param {ReadonlyBuffer} archive
    @param {string} filename
    @returns {Buffer}
    */
    extractTarGzFile: (archive, filename) => {
      const found = findTarEntry(gunzipSync(Buffer.from(archive)), filename);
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
    fetchVerified: async (release, fetchImpl) => {
      const archive = await download(release.url, fetchImpl),
        actual = createHash("sha256").update(archive).digest("hex");
      if (actual !== release.sha256) {
        throw new Error(`checksum mismatch for ${release.asset}`);
      }
      return archive;
    },
    /**
    @param {ReadonlyBuffer} tar
    @param {string} filename
    @returns {Buffer | undefined}
    */
    findTarEntry: (tar, filename) => {
      let offset = 0;
      while (offset + TAR_BLOCK_SIZE <= tar.length) {
        const entry = readTarEntry(tar, offset, filename);
        if (entry === undefined) {
          return void 0;
        }
        if (entry.data) {
          return entry.data;
        }
        offset = entry.nextOffset;
      }
      return void 0;
    },
    /**
    @param {ReadonlyBuffer} archive
    @param {Release} release
    @param {string} binary
    @returns {void}
    */
    installBinary: (archive, release, binary) => {
      const executable = extractTarGzFile(archive, release.binary);
      mkdirSync(dirname(binary), { recursive: true });
      replaceBinary(binary, executable);
    },
    /**
    @param {ReadonlyBuffer} header
    @returns {boolean}
    */
    isZeroBlock: (header) => {
      for (let index = 0; index < TAR_BLOCK_SIZE; index += 1) {
        if (header.at(index) !== 0) {
          return false;
        }
      }
      return true;
    },
    /**
    @param {ReadonlyBuffer} header
    @returns {{ fullName: string, size: number }}
    */
    parseTarHeader: (header) => {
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
    @param {ReadonlyBuffer} tar
    @param {number} offset
    @param {string} filename
    @returns {{ data: Buffer | undefined, nextOffset: number } | undefined}
    */
    readTarEntry: (tar, offset, filename) => {
      const header = tar.subarray(offset, offset + TAR_BLOCK_SIZE),
        { fullName, size } = parseTarHeader(header);
      if (isZeroBlock(header)) {
        return void 0;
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
    @param {ReadonlyBuffer} executable
    @returns {void}
    */
    replaceBinary: (binary, executable) => {
      const temporary = `${binary}.${process.pid}.tmp`;
      try {
        writeFileSync(temporary, Buffer.from(executable));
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
    sccacheRelease: (platform = process.platform, arch = process.arch) => {
      const spec = RELEASE_TARGETS[`${platform}-${arch}`];
      if (spec === undefined) {
        return void 0;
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
    setExitCode: (code) => {
      process.exitCode = code;
    },
    /**
    @param {ReadonlyBuffer} header
    @returns {string}
    */
    tarEntryType: (header) => {
      const type = header.at(TAR_TYPE_OFFSET);
      if (type === undefined || type === 0) {
        return "0";
      }
      return String.fromCodePoint(type);
    },
    /**
    @param {ReadonlyBuffer} buffer
    @param {number} start
    @param {number} end
    @returns {string}
    */
    tarString: (buffer, start, end) => {
      const slice = buffer.subarray(start, end),
        zero = slice.indexOf(0);
      let endIndex = zero;
      if (zero === -1) {
        endIndex = slice.length;
      }
      return slice.subarray(0, endIndex).toString("utf8");
    },
  },
  entry = entryPath(process.argv[1]),
  moduleExports = {
    ensureSccache,
    extractTarGzFile,
    sccacheRelease,
  };

if (entry === realpathSync(import.meta.filename)) {
  const binary = await ensureSccache();
  if (binary !== undefined && binary !== "") {
    console.log(binary);
  } else {
    console.error("setup-sccache: could not install sccache.");
    setExitCode(1);
  }
}

export default moduleExports;
