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

const { defaultSpawn, isCachedSccacheAvailable, resolveSccacheBinary } =
    cargoCache,
  { downloadAndInstall, sccacheRelease } = sccacheReleaseModule,
  { extractTarGzFile } = sccacheTar,
  { ensureSccache, setExitCode } = {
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
