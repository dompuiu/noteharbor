// Probe sccache and cargo workspace members and clean shared build artifacts.
import cachePaths from "./cargo-cache-paths.js";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";

/** @typedef {import("node:child_process").IOType | readonly (import("node:child_process").IOType | null | undefined)[]} SpawnStdio */
/** @typedef {{ readonly env: Readonly<NodeJS.ProcessEnv>, readonly encoding?: BufferEncoding, readonly stdio: SpawnStdio }} SpawnOptions */
/** @typedef {{ readonly error?: Readonly<Error>, readonly status?: number, readonly stdout?: string, readonly signal?: NodeJS.Signals }} SpawnResult */
/** @typedef {(command: string, args: readonly string[], options: Readonly<SpawnOptions>) => SpawnResult} Spawn */
/** @typedef {{ readonly command: string, readonly args: readonly string[], readonly options: Readonly<SpawnOptions> }} SpawnCall */

const { resolveSccacheBinary } = cachePaths,
  MIN_SCCACHE_MAJOR = 0,
  MIN_SCCACHE_MINOR = 21,
  MIN_SCCACHE_PATCH = 0,
  MIN_SCCACHE_VERSION = [
    MIN_SCCACHE_MAJOR,
    MIN_SCCACHE_MINOR,
    MIN_SCCACHE_PATCH,
  ],
  {
    cleanWorkspaceMembers,
    defaultSpawn,
    isCachedSccacheAvailable,
    isSccacheAvailable,
    isVersionAtLeast,
    parseMemberEntries,
    parseWorkspaceMembers,
    resolveWorkspaceMembers,
    runCargoClean,
    setExitCode,
    workspaceMembers,
  } = {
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
      const memberList = resolveWorkspaceMembers(environment, spawn, members);
      if (memberList === null || memberList.length === 0) {
        return 0;
      }
      return runCargoClean(memberList, environment, spawn);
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
        ({ stdio } = options);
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
    @param {readonly unknown[]} entries
    @returns {string[]}
    */
    parseMemberEntries: (entries) => {
      /** @type {string[]} */
      const members = [];
      for (const entry of entries) {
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
      return parseMemberEntries(
        /** @type {readonly unknown[]} */ (parsed.packages),
      );
    },
    /**
    @param {Readonly<NodeJS.ProcessEnv>} environment
    @param {Spawn | undefined} spawn
    @param {readonly string[] | null | undefined} members
    @returns {readonly string[] | null}
    */
    resolveWorkspaceMembers: (environment, spawn, members) => {
      if (members !== undefined) {
        return members;
      }
      return workspaceMembers(environment, spawn ?? defaultSpawn);
    },
    /**
    @param {readonly string[]} memberList
    @param {Readonly<NodeJS.ProcessEnv>} environment
    @param {Spawn | undefined} spawn
    @returns {number}
    */
    runCargoClean: (memberList, environment, spawn) => {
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
  moduleExports = {
    cleanWorkspaceMembers,
    defaultSpawn,
    isCachedSccacheAvailable,
    isSccacheAvailable,
    isVersionAtLeast,
    parseWorkspaceMembers,
    setExitCode,
    workspaceMembers,
  };

export default moduleExports;
