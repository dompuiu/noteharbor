// Download, verify, and install the pinned sccache release binary.
import {
  chmodSync,
  mkdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import cargoCache from "./cargo-cache.js";
import { createHash } from "node:crypto";
import nodePath from "node:path";
import sccacheTar from "./setup-sccache-tar.js";

/** @typedef {import("./setup-sccache-tar.js").ReadonlyBuffer} ReadonlyBuffer */
/** @typedef {{ readonly target: string, readonly sha256: string }} ReleaseTarget */
/** @typedef {{ readonly asset: string, readonly url: string, readonly sha256: string, readonly binary: string }} Release */
/** @typedef {{ readonly ok: boolean, readonly status: number, readonly arrayBuffer: () => Promise<ArrayBuffer | Uint8Array> }} FetchResult */
/** @typedef {(url: string, init: { readonly signal: Readonly<AbortSignal> }) => Promise<FetchResult>} FetchFn */

const { sccacheBinaryName } = cargoCache,
  { extractTarGzFile } = sccacheTar,
  { dirname } = nodePath,
  SCCACHE_VERSION = "0.21.0",
  DOWNLOAD_TIMEOUT_MS = 60_000,
  EXECUTABLE_FILE_MODE = 0o755,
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
    downloadRelease,
    errorMessage,
    fetchVerified,
    installBinary,
    logDownloadStart,
    replaceBinary,
    sccacheRelease,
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
        logDownloadStart(log, platform, arch);
        return await downloadRelease({ binary, fetchImpl, release });
      } catch (error) {
        log(
          `setup-sccache: ${errorMessage(error)}. ` +
            `Falling back to the shared target directory.`,
        );
        return void 0;
      }
    },
    /**
    @param {{ readonly binary: string, readonly fetchImpl: FetchFn, readonly release: Release }} context
    @returns {Promise<string>}
    */
    downloadRelease: async ({ binary, fetchImpl, release }) => {
      const archive = await fetchVerified(release, fetchImpl);
      installBinary(archive, release, binary);
      return binary;
    },
    /**
    @param {unknown} error
    @returns {string}
    */
    errorMessage: (error) => {
      if (
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof error.message === "string"
      ) {
        return error.message;
      }
      return String(error);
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
    @param {(line: string) => void} log
    @param {NodeJS.Platform} platform
    @param {string} arch
    @returns {void}
    */
    logDownloadStart: (log, platform, arch) => {
      log(
        `setup-sccache: downloading sccache ${SCCACHE_VERSION} for ` +
          `${platform}-${arch}.`,
      );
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
  },
  moduleExports = {
    download,
    downloadAndInstall,
    fetchVerified,
    installBinary,
    replaceBinary,
    sccacheRelease,
  };

export default moduleExports;
