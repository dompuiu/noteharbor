// Resolve the shared Cargo and sccache cache directories and environments.
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import nodePath from "node:path";

/** @typedef {{ readonly env?: Readonly<NodeJS.ProcessEnv>, readonly platform?: NodeJS.Platform, readonly home?: string }} CacheOptions */
/** @typedef {{ readonly name: string, readonly override: string, readonly preset: string }} CacheSpec */

const { join, resolve } = nodePath,
  WORKTREE_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url))),
  TARGET_CACHE = {
    name: "cargo-target",
    override: "NOTE_HARBOR_CARGO_TARGET",
    preset: "CARGO_TARGET_DIR",
  },
  SCCACHE_CACHE = {
    name: "sccache",
    override: "NOTE_HARBOR_SCCACHE_DIR",
    preset: "SCCACHE_DIR",
  },
  {
    cacheRoot,
    cargoEnvironment,
    resolveCacheDirectory,
    resolvePresetDirectory,
    resolveSccacheBinary,
    resolveSccacheDirectory,
    resolveTargetDirectory,
    sccacheBinaryName,
    sccacheEnvironment,
    settingValue,
  } = {
    /**
    @param {{ readonly env: Readonly<NodeJS.ProcessEnv>, readonly platform: NodeJS.Platform, readonly home: string }} options
    @returns {string}
    */
    cacheRoot: ({ env: environment, platform, home }) => {
      if (platform === "win32") {
        const localAppData = environment.LOCALAPPDATA;
        if (localAppData !== undefined && localAppData !== "") {
          return localAppData;
        }
        return join(home, "AppData", "Local");
      }
      const cacheHome = environment.XDG_CACHE_HOME;
      if (cacheHome !== undefined && cacheHome !== "") {
        return cacheHome;
      }
      return join(home, ".cache");
    },
    /**
    @param {Readonly<NodeJS.ProcessEnv>} [environment]
    @param {string} [directory]
    @returns {NodeJS.ProcessEnv}
    */
    cargoEnvironment: (environment, directory) => {
      const sourceEnvironment = environment ?? process.env,
        targetDirectory =
          directory ?? resolveTargetDirectory({ env: sourceEnvironment });
      return {
        ...sourceEnvironment,
        CARGO_INCREMENTAL: "0",
        CARGO_TARGET_DIR: targetDirectory,
      };
    },
    /**
    @param {CacheSpec} spec
    @param {CacheOptions} [options]
    @returns {string}
    */
    resolveCacheDirectory: (spec, options = {}) => {
      const {
          env: environment = process.env,
          platform = process.platform,
          home = homedir(),
        } = options,
        overrideValue = settingValue(environment, spec.override);
      if (overrideValue !== undefined) {
        return resolve(overrideValue);
      }
      return resolvePresetDirectory(spec, environment, { home, platform });
    },
    /**
    @param {CacheSpec} spec
    @param {Readonly<NodeJS.ProcessEnv>} environment
    @param {{ readonly home: string, readonly platform: NodeJS.Platform }} location
    @returns {string}
    */
    resolvePresetDirectory: (spec, environment, { home, platform }) => {
      const presetValue = settingValue(environment, spec.preset);
      if (presetValue !== undefined) {
        return resolve(presetValue);
      }
      return join(
        cacheRoot({ env: environment, home, platform }),
        "noteharbor",
        spec.name,
      );
    },
    /**
    @param {CacheOptions} [options]
    @returns {string}
    */
    resolveSccacheBinary: (options = {}) => {
      const {
          env: environment = process.env,
          platform = process.platform,
          home = homedir(),
        } = options,
        sccacheBinary = environment.NOTE_HARBOR_SCCACHE_BIN;
      if (sccacheBinary !== undefined && sccacheBinary !== "") {
        return resolve(sccacheBinary);
      }
      return join(
        cacheRoot({ env: environment, home, platform }),
        "noteharbor",
        "bin",
        sccacheBinaryName(platform),
      );
    },
    /**
    @param {CacheOptions} [options]
    @returns {string}
    */
    resolveSccacheDirectory: (options) =>
      resolveCacheDirectory(SCCACHE_CACHE, options),
    /**
    @param {CacheOptions} [options]
    @returns {string}
    */
    resolveTargetDirectory: (options) =>
      resolveCacheDirectory(TARGET_CACHE, options),
    /**
    @param {NodeJS.Platform} [platform]
    @returns {string}
    */
    sccacheBinaryName: (platform = process.platform) => {
      if (platform === "win32") {
        return "sccache.exe";
      }
      return "sccache";
    },
    /**
    @param {{ readonly environment?: Readonly<NodeJS.ProcessEnv>, readonly dir?: string, readonly basedir?: string, readonly command?: string }} [options]
    @returns {NodeJS.ProcessEnv}
    */
    sccacheEnvironment: ({
      environment = process.env,
      dir,
      basedir = WORKTREE_ROOT,
      command = "sccache",
    } = {}) => {
      const next = { ...environment };
      delete next.CARGO_TARGET_DIR;
      delete next.CARGO_INCREMENTAL;
      next.RUSTC_WRAPPER = command;
      next.SCCACHE_DIR = dir ?? resolveSccacheDirectory({ env: environment });
      next.SCCACHE_BASEDIRS = basedir;
      next.SCCACHE_BASEDIRS_VERBATIM_ENV_DEPS =
        "CARGO_MANIFEST_DIR,CARGO_MANIFEST_PATH";
      next.SCCACHE_ALLOW_INCREMENTAL = "cache";
      return next;
    },
    /**
    @param {Readonly<NodeJS.ProcessEnv>} environment
    @param {string} key
    @returns {string | undefined}
    */
    settingValue: (environment, key) => {
      const value = environment[key];
      if (value === undefined || value === "") {
        return void 0;
      }
      return value;
    },
  },
  moduleExports = {
    cacheRoot,
    cargoEnvironment,
    resolveCacheDirectory,
    resolveSccacheBinary,
    resolveSccacheDirectory,
    resolveTargetDirectory,
    sccacheBinaryName,
    sccacheEnvironment,
  };

export default moduleExports;
