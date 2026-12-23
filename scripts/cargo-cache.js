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

/** @typedef {{ readonly env?: Readonly<NodeJS.ProcessEnv>, readonly platform?: NodeJS.Platform, readonly home?: string }} CacheOptions */
/** @typedef {{ readonly name: string, readonly override: string, readonly preset: string }} CacheSpec */
/** @typedef {import("node:child_process").IOType | readonly (import("node:child_process").IOType | null | undefined)[]} SpawnStdio */
/** @typedef {{ readonly env: Readonly<NodeJS.ProcessEnv>, readonly encoding?: BufferEncoding, readonly stdio: SpawnStdio }} SpawnOptions */
/** @typedef {{ readonly error?: Readonly<Error>, readonly status?: number, readonly stdout?: string, readonly signal?: NodeJS.Signals }} SpawnResult */
/** @typedef {(command: string, args: readonly string[], options: Readonly<SpawnOptions>) => SpawnResult} Spawn */
/** @typedef {{ readonly command: string, readonly args: readonly string[], readonly options: Readonly<SpawnOptions> }} SpawnCall */

const { join, resolve } = nodePath,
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
  {
    cacheRoot,
    cargoEnvironment,
    cleanWorkspaceMembers,
    defaultSpawn,
    isCachedSccacheAvailable,
    isSccacheAvailable,
    isVersionAtLeast,
    parseWorkspaceMembers,
    resolveCacheDirectory,
    resolveSccacheBinary,
    resolveSccacheDirectory,
    resolveTargetDirectory,
    sccacheBinaryName,
    sccacheEnvironment,
    setExitCode,
    workspaceMembers,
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
    // `cargo clean -p` waits on cargo's build lock, so a parallel gate cannot
    // Delete artifacts from under a running build.
    /**
    @param {{ readonly environment?: Readonly<NodeJS.ProcessEnv>, readonly spawn?: Spawn, readonly members?: readonly string[] | null }} [options]
    @returns {number}
    */
    cleanWorkspaceMembers: ({
      environment = process.env,
      spawn,
      members,
    } = {}) => {
      let memberList = members;
      if (memberList === undefined) {
        memberList = workspaceMembers(environment, spawn ?? defaultSpawn);
      }
      if (memberList === null || memberList.length === 0) {
        return 0;
      }
      const arguments_ = [
          "clean",
          ...memberList.flatMap((name) => ["-p", name]),
        ],
        result = (spawn ?? defaultSpawn)("cargo", arguments_, {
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
    @param {string} command
    @param {readonly string[]} arguments_
    @param {Readonly<SpawnOptions>} options
    @returns {SpawnResult}
    */
    defaultSpawn: (command, arguments_, options) => {
      /** @type {import("node:child_process").StdioOptions} */
      let stdio = "inherit";
      if (typeof options.stdio === "string") {
        stdio = options.stdio;
      } else {
        stdio = [...options.stdio];
      }
      const result = spawnSync(command, [...arguments_], {
        encoding: "utf8",
        env: { ...options.env },
        stdio,
      });
      return {
        error: result.error,
        signal: result.signal ?? undefined,
        status: result.status ?? undefined,
        stdout: result.stdout,
      };
    },
    /**
    @param {Readonly<NodeJS.ProcessEnv>} [environment]
    @param {Spawn} [spawn]
    @param {string} [binary]
    @returns {boolean}
    */
    isCachedSccacheAvailable: (environment, spawn, binary) => {
      const sourceEnvironment = environment ?? process.env,
        spawner = spawn ?? defaultSpawn,
        binaryPath = binary ?? resolveSccacheBinary({ env: sourceEnvironment });
      return (
        existsSync(binaryPath) &&
        isSccacheAvailable(sourceEnvironment, spawner, binaryPath)
      );
    },
    /**
    @param {Readonly<NodeJS.ProcessEnv>} [environment]
    @param {Spawn} [spawn]
    @param {string} [command]
    @returns {boolean}
    */
    isSccacheAvailable: (environment, spawn, command = "sccache") => {
      const sourceEnvironment = environment ?? process.env,
        result = (spawn ?? defaultSpawn)(command, ["--version"], {
          encoding: "utf8",
          env: sourceEnvironment,
          stdio: ["ignore", "pipe", "ignore"],
        });
      if (result.error || result.status !== 0) {
        return false;
      }
      return isVersionAtLeast(result.stdout, MIN_SCCACHE_VERSION);
    },
    /**
    @param {string | undefined} output
    @param {readonly number[]} minimum
    @returns {boolean}
    */
    isVersionAtLeast: (output, minimum) => {
      const match = /\b(?<major>\d+)\.(?<minor>\d+)(?:\.(?<patch>\d+))?/.exec(
        output ?? "",
      );
      if (!match) {
        return false;
      }
      {
        const [, major, minor, patch = "0"] = match,
          parts = [Number(major), Number(minor), Number(patch)],
          index = parts.findIndex((part, index_) => part !== minimum[index_]);
        return index === -1 || parts[index] > minimum[index];
      }
    },
    /**
    @param {string} source
    @returns {string[]}
    */
    parseWorkspaceMembers: (source) => {
      const parsed = /** @type {unknown} */ (JSON.parse(source));
      if (
        typeof parsed !== "object" ||
        parsed === null ||
        !("packages" in parsed) ||
        !Array.isArray(parsed.packages)
      ) {
        return [];
      }
      {
        /** @type {string[]} */
        const members = [];
        for (const entry of /** @type {readonly unknown[]} */ (
          parsed.packages
        )) {
          if (
            typeof entry !== "object" ||
            entry === null ||
            !("name" in entry) ||
            typeof entry.name !== "string"
          ) {
            return [];
          }
          members.push(entry.name);
        }
        return members;
      }
    },
    /**
    @param {CacheSpec} spec
    @param {CacheOptions} [options]
    @returns {string}
    */
    resolveCacheDirectory: ({ name, override, preset }, options = {}) => {
      const {
          env: environment = process.env,
          platform = process.platform,
          home = homedir(),
        } = options,
        overrideValue = environment[override];
      if (overrideValue !== undefined && overrideValue !== "") {
        return resolve(overrideValue);
      }
      {
        const presetValue = environment[preset];
        if (presetValue !== undefined && presetValue !== "") {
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
    @param {number} code
    @returns {void}
    */
    setExitCode: (code) => {
      process.exitCode = code;
    },
    /**
    @param {Readonly<NodeJS.ProcessEnv>} [environment]
    @param {Spawn} [spawn]
    @returns {string[]}
    */
    workspaceMembers: (environment, spawn) => {
      const sourceEnvironment = environment ?? process.env,
        result = (spawn ?? defaultSpawn)(
          "cargo",
          ["metadata", "--no-deps", "--format-version", "1"],
          {
            encoding: "utf8",
            env: sourceEnvironment,
            stdio: ["ignore", "pipe", "ignore"],
          },
        );
      if (result.error || result.status !== 0) {
        return [];
      }
      return parseWorkspaceMembers(result.stdout ?? "{}");
    },
  },
  entry = entryPath(process.argv[1]),
  moduleExports = {
    cargoEnvironment,
    cleanWorkspaceMembers,
    defaultSpawn,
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
