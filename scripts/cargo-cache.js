// Resolve the cache directories the Rust gate shares across worktrees.
//
// `pnpm lint:editor:rust` and `pnpm test:editor:rust` run cargo through
// `scripts/cargo-gate.js`. When sccache is on PATH or in the cached binary
// From `pnpm setup:sccache`, the gate wraps rustc with it, sets SCCACHE_DIR
// Here, and leaves each worktree on its own `./target` with incremental
// Compilation enabled. Without a usable sccache, it falls back to the shared
// CARGO_TARGET_DIR here and removes the workspace members before every run:
// Cargo keys a path package's artifacts by name and version, not by path, so
// Their artifacts must never come from another worktree. Plain `cargo run`,
// `tauri dev`, and rust-analyzer keep the worktree's own `./target`.
//
// `node scripts/cargo-cache.js --print` prints the target directory and
// `--print-sccache` prints the sccache directory so each can be deleted by
// Hand. NOTE_HARBOR_CARGO_TARGET, NOTE_HARBOR_SCCACHE_DIR, and
// NOTE_HARBOR_SCCACHE_BIN override a pre-set CARGO_TARGET_DIR and SCCACHE_DIR,
// The cached sccache binary path, and the platform defaults; README documents
// The defaults.
import { existsSync, realpathSync } from "node:fs";
import entryPath from "./entry.js";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import nodePath from "node:path";
import { spawnSync } from "node:child_process";

/** @typedef {{ env?: NodeJS.ProcessEnv, platform?: NodeJS.Platform, home?: string }} CacheOptions */
/** @typedef {{ name: string, override: string, preset: string }} CacheSpec */
/** @typedef {{ env: NodeJS.ProcessEnv, encoding?: BufferEncoding, stdio?: import("node:child_process").StdioOptions }} SpawnOptions */
/** @typedef {{ error?: Error, status?: number, stdout?: string, signal?: NodeJS.Signals }} SpawnResult */
/** @typedef {(command: string, args: readonly string[], options: SpawnOptions) => SpawnResult} Spawn */
/** @typedef {{ command: string, args: readonly string[], options: SpawnOptions }} SpawnCall */

const functions = {
    /**
    @param {{ env: NodeJS.ProcessEnv, platform: NodeJS.Platform, home: string }} options
    @returns {string}
    */
    cacheRoot: function cacheRoot({ env: environment, platform, home }) {
      if (platform === "win32") {
        return environment.LOCALAPPDATA || join(home, "AppData", "Local");
      }
      return environment.XDG_CACHE_HOME || join(home, ".cache");
    },
    /**
    @param {NodeJS.ProcessEnv} [environment]
    @param {string} [directory]
    @returns {NodeJS.ProcessEnv}
    */
    cargoEnvironment: function cargoEnvironment(environment, directory) {
      const sourceEnvironment = environment ?? process.env,
        targetDirectory =
          directory ?? resolveTargetDirectory({ env: sourceEnvironment });
      return {
        ...sourceEnvironment,
        CARGO_INCREMENTAL: "0",
        CARGO_TARGET_DIR: targetDirectory,
      };
    },
    // `cargo clean -p` waits on cargo's build lock, so a parallel gate cannot
    // Delete artifacts from under a running build.
    /**
    @param {{ environment?: NodeJS.ProcessEnv, spawn?: Spawn, members?: string[] | null }} [options]
    @returns {number}
    */
    cleanWorkspaceMembers: function cleanWorkspaceMembers({
      environment = process.env,
      spawn = defaultSpawn,
      members,
    } = {}) {
      let memberList = members;
      if (memberList === undefined) {
        memberList = workspaceMembers(environment, spawn);
      }
      if (!memberList?.length) {
        return 0;
      }
      const arguments_ = [
          "clean",
          ...memberList.flatMap((name) => ["-p", name]),
        ],
        result = spawn("cargo", arguments_, {
          env: environment,
          stdio: ["ignore", "ignore", "inherit"],
        });
      if (result.error) {
        console.error(`cargo-cache: ${result.error.message}`);
        return 1;
      }
      return result.status ?? 1;
    },
    /**
    @param {NodeJS.ProcessEnv} [environment]
    @param {Spawn} [spawn]
    @param {string} [binary]
    @returns {boolean}
    */
    isCachedSccacheAvailable: function isCachedSccacheAvailable(
      environment,
      spawn,
      binary,
    ) {
      const sourceEnvironment = environment ?? process.env,
        spawner = spawn ?? defaultSpawn,
        binaryPath = binary ?? resolveSccacheBinary({ env: sourceEnvironment });
      return (
        existsSync(binaryPath) &&
        isSccacheAvailable(sourceEnvironment, spawner, binaryPath)
      );
    },
    /**
    @param {NodeJS.ProcessEnv} [environment]
    @param {Spawn} [spawn]
    @param {string} [command]
    @returns {boolean}
    */
    isSccacheAvailable: function isSccacheAvailable(
      environment = process.env,
      spawn = defaultSpawn,
      command = "sccache",
    ) {
      const result = spawn(command, ["--version"], {
        encoding: "utf8",
        env: environment,
        stdio: ["ignore", "pipe", "ignore"],
      });
      if (result.error || result.status !== 0) {
        return false;
      }
      return isVersionAtLeast(result.stdout, MIN_SCCACHE_VERSION);
    },
    /**
    @param {string | undefined} output
    @param {number[]} minimum
    @returns {boolean}
    */
    isVersionAtLeast: function isVersionAtLeast(output, minimum) {
      const match = /\b(?<major>\d+)\.(?<minor>\d+)(?:\.(?<patch>\d+))?/.exec(
        output ?? "",
      );
      if (!match) {
        return false;
      }
      {
        const [, major, minor, patch] = match,
          parts = [Number(major), Number(minor), Number(patch ?? 0)],
          index = parts.findIndex((part, index_) => part !== minimum[index_]);
        return index === -1 || parts[index] > minimum[index];
      }
    },
    /**
    @param {CacheSpec} spec
    @param {CacheOptions} [options]
    @returns {string}
    */
    resolveCacheDirectory: function resolveCacheDirectory(
      { name, override, preset },
      options = {},
    ) {
      const {
          env: environment = process.env,
          platform = process.platform,
          home = homedir(),
        } = options,
        overrideValue = environment[override];
      if (overrideValue) {
        return resolve(overrideValue);
      }
      {
        const presetValue = environment[preset];
        if (presetValue) {
          return resolve(presetValue);
        }
        return join(
          cacheRoot({ env: environment, home, platform }),
          "noteharbor",
          name,
        );
      }
    },
    /**
    @param {CacheOptions} [options]
    @returns {string}
    */
    resolveSccacheBinary: function resolveSccacheBinary(options = {}) {
      const {
        env: environment = process.env,
        platform = process.platform,
        home = homedir(),
      } = options;
      if (environment.NOTE_HARBOR_SCCACHE_BIN) {
        return resolve(environment.NOTE_HARBOR_SCCACHE_BIN);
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
    resolveSccacheDirectory: function resolveSccacheDirectory(options) {
      return resolveCacheDirectory(SCCACHE_CACHE, options);
    },
    /**
    @param {CacheOptions} [options]
    @returns {string}
    */
    resolveTargetDirectory: function resolveTargetDirectory(options) {
      return resolveCacheDirectory(TARGET_CACHE, options);
    },
    /**
    @param {NodeJS.Platform} [platform]
    @returns {string}
    */
    sccacheBinaryName: function sccacheBinaryName(platform = process.platform) {
      if (platform === "win32") {
        return "sccache.exe";
      }
      return "sccache";
    },
    /**
    @param {{ environment?: NodeJS.ProcessEnv, dir?: string, basedir?: string, command?: string }} [options]
    @returns {NodeJS.ProcessEnv}
    */
    sccacheEnvironment: function sccacheEnvironment({
      environment = process.env,
      dir,
      basedir = WORKTREE_ROOT,
      command = "sccache",
    } = {}) {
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
    @param {number} code
    @returns {void}
    */
    setExitCode: function setExitCode(code) {
      process.exitCode = code;
    },
    /**
    @param {NodeJS.ProcessEnv} [environment]
    @param {Spawn} [spawn]
    @returns {string[] | undefined}
    */
    workspaceMembers: function workspaceMembers(
      environment = process.env,
      spawn = defaultSpawn,
    ) {
      const result = spawn(
        "cargo",
        ["metadata", "--no-deps", "--format-version", "1"],
        {
          encoding: "utf8",
          env: environment,
          stdio: ["ignore", "pipe", "ignore"],
        },
      );
      if (result.error || result.status !== 0) {
        return;
      }
      return /** @type {{ packages: Array<{ name: string }> }} */ (
        JSON.parse(/** @type {string} */ (result.stdout))
      ).packages.map((package_) => package_.name);
    },
  },
  {
    cacheRoot,
    isCachedSccacheAvailable,
    cargoEnvironment,
    cleanWorkspaceMembers,
    resolveCacheDirectory,
    resolveSccacheBinary,
    resolveSccacheDirectory,
    resolveTargetDirectory,
    isSccacheAvailable,
    sccacheBinaryName,
    sccacheEnvironment,
    setExitCode,
    isVersionAtLeast,
    workspaceMembers,
  } = functions,
  { join, resolve } = nodePath,
  WORKTREE_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url))),
  MIN_SCCACHE_MAJOR = 0,
  MIN_SCCACHE_MINOR = 21,
  MIN_SCCACHE_PATCH = 0,
  MIN_SCCACHE_VERSION = [
    MIN_SCCACHE_MAJOR,
    MIN_SCCACHE_MINOR,
    MIN_SCCACHE_PATCH,
  ],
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
  entry = entryPath(process.argv[1]),
  defaultSpawn = /** @type {Spawn} */ (spawnSync),
  moduleExports = {
    cargoEnvironment,
    cleanWorkspaceMembers,
    isCachedSccacheAvailable,
    isSccacheAvailable,
    resolveSccacheBinary,
    resolveSccacheDirectory,
    resolveTargetDirectory,
    sccacheBinaryName,
    sccacheEnvironment,
    workspaceMembers,
  };

if (entry === realpathSync(import.meta.filename)) {
  const arguments_ = process.argv.slice(2);
  if (arguments_.length === 1 && arguments_[0] === "--print") {
    console.log(resolveTargetDirectory());
  } else if (arguments_.length === 1 && arguments_[0] === "--print-sccache") {
    console.log(resolveSccacheDirectory());
  } else {
    console.error("cargo-cache: pass --print or --print-sccache.");
    setExitCode(2);
  }
}

export default moduleExports;
