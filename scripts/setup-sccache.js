// Download the pinned sccache binary when the local cache does not have it.
//
// `pnpm setup:sccache` calls this directly. `scripts/cargo-gate.js` also calls
// It when neither sccache on PATH nor the cached binary is usable, so the
// First Rust gate run in a checkout can install sccache on its own.
//
// The release is pinned by version and SHA-256 for each supported platform
// And architecture. A failed download or unsupported platform logs a reason
// And returns undefined so the gate keeps its shared target fallback.
import cargoCache from "./cargo-cache.js";
import entryPath from "./entry.js";
import { homedir } from "node:os";
import { realpathSync } from "node:fs";
import sccacheReleaseModule from "./setup-sccache-release.js";
import sccacheTar from "./setup-sccache-tar.js";

/** @typedef {import("./setup-sccache-tar.js").ReadonlyBuffer} ReadonlyBuffer */
/** @typedef {import("./setup-sccache-release.js").ReleaseTarget} ReleaseTarget */
/** @typedef {import("./setup-sccache-release.js").Release} Release */
/** @typedef {import("./setup-sccache-release.js").FetchResult} FetchResult */
/** @typedef {import("./setup-sccache-release.js").FetchFn} FetchFn */
/** @typedef {{ readonly arch?: string, readonly env?: Readonly<NodeJS.ProcessEnv>, readonly fetchImpl?: FetchFn, readonly home?: string, readonly log?: (line: string) => void, readonly platform?: NodeJS.Platform, readonly release?: Release | undefined, readonly spawn?: import("./cargo-cache.js").Spawn }} EnsureOptions */
/** @typedef {{ readonly arch: string, readonly binary: string, readonly environment: Readonly<NodeJS.ProcessEnv>, readonly fetchImpl: FetchFn, readonly home: string, readonly log: (line: string) => void, readonly platform: NodeJS.Platform, readonly providedRelease: Release | undefined, readonly spawn: import("./cargo-cache.js").Spawn }} EnsureRequest */

const { defaultSpawn, isCachedSccacheAvailable, resolveSccacheBinary } =
    cargoCache,
  { downloadAndInstall, sccacheRelease } = sccacheReleaseModule,
  { extractTarGzFile } = sccacheTar,
  {
    ensureSccache,
    installRelease,
    normalizeReleaseOptions,
    normalizeRuntimeOptions,
    resolveDownloadRelease,
    setExitCode,
  } = {
    /**
    @param {EnsureOptions} [options]
    @returns {Promise<string | undefined>}
    */
    ensureSccache: async (options = {}) => {
      const request = {
          ...normalizeRuntimeOptions(options),
          ...normalizeReleaseOptions(options),
        },
        binary = resolveSccacheBinary({
          env: request.environment,
          home: request.home,
          platform: request.platform,
        });
      if (
        isCachedSccacheAvailable(request.environment, request.spawn, binary)
      ) {
        return binary;
      }
      return installRelease({ ...request, binary });
    },
    /**
    @param {EnsureRequest} request
    @returns {Promise<string | undefined>}
    */
    installRelease: async (request) => {
      const release = resolveDownloadRelease(request);
      if (release === undefined) {
        return void 0;
      }
      return downloadAndInstall({
        arch: request.arch,
        binary: request.binary,
        fetchImpl: request.fetchImpl,
        log: request.log,
        platform: request.platform,
        release,
      });
    },
    /**
    @param {EnsureOptions} [options]
    @returns {{ readonly arch: string, readonly home: string, readonly platform: NodeJS.Platform, readonly providedRelease: Release | undefined }}
    */
    normalizeReleaseOptions: ({
      arch = process.arch,
      home = homedir(),
      platform = process.platform,
      release: providedRelease,
    } = {}) => ({ arch, home, platform, providedRelease }),
    /**
    @param {EnsureOptions} [options]
    @returns {{ readonly environment: Readonly<NodeJS.ProcessEnv>, readonly fetchImpl: FetchFn, readonly log: (line: string) => void, readonly spawn: import("./cargo-cache.js").Spawn }}
    */
    normalizeRuntimeOptions: ({
      env: environment = process.env,
      fetchImpl = fetch,
      log = console.error,
      spawn = defaultSpawn,
    } = {}) => ({ environment, fetchImpl, log, spawn }),
    /**
    @param {EnsureRequest} request
    @returns {Release | undefined}
    */
    resolveDownloadRelease: (request) => {
      const release =
        request.providedRelease ??
        sccacheRelease(request.platform, request.arch);
      if (release === undefined) {
        request.log(
          `setup-sccache: no prebuilt sccache for ${request.platform}-${request.arch}.`,
        );
        return void 0;
      }
      return release;
    },
    /**
    @param {number} code
    @returns {void}
    */
    setExitCode: (code) => {
      process.exitCode = code;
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
