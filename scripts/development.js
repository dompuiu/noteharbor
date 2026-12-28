#!/usr/bin/env node
// Starts the Rust API and the Vite UI for development.
//
// Several Editor instances may run at once (one per Git worktree). The API
// Prefers `PORT` (default 3002) but falls back to an ephemeral port when that
// Port is taken, so this script reads the port the server actually bound and
// Hands it to Vite through `NOTE_HARBOR_API_PORT`. Vite keeps its own
// Automatic port pick (5173, 5174, ...).

import { createInterface } from "node:readline";
import editorUiApp from "./editor-ui-app.js";
import { spawn } from "node:child_process";

/** @typedef {import("node:child_process").ChildProcess} ChildProcess */
/** @typedef {{ readonly pid?: number, readonly exitCode: number | null, readonly signalCode: NodeJS.Signals | null, readonly kill: (signal?: NodeJS.Signals | number) => boolean }} ManagedProcess */
/** @typedef {import("node:child_process").IOType | readonly (import("node:child_process").IOType | null | undefined)[]} StartStdio */
/** @typedef {{ readonly env?: Readonly<NodeJS.ProcessEnv>, readonly stdio?: StartStdio }} StartOptions */
const isWindows = process.platform === "win32",
  FORCED_KILL_TIMEOUT_MS = 2000,
  EXIT_POLL_INTERVAL_MS = 100,
  /** @type {Set<ChildProcess>} */
  children = new Set(),
  uiApp = editorUiApp.resolveUiApp({ arguments_: process.argv.slice(2) }),
  state =
    /** @type {{ apiPort: string | undefined, isShuttingDown: boolean }} */ ({
      apiPort: undefined,
      isShuttingDown: false,
    }),
  {
    anyChildAlive,
    handleServerLine,
    killTree,
    launchUi,
    portEnvironment,
    scheduleForcedShutdown,
    shutdown,
    spawnStdio,
    start,
    terminateChild,
  } = {
    /**
    @param {readonly ManagedProcess[]} pending
    @returns {boolean}
    */
    anyChildAlive: (pending) => {
      const isAlive = pending.some(
        /** @param {ManagedProcess} child */ (child) =>
          child.exitCode === null && child.signalCode === null,
      );
      return isAlive;
    },
    /**
    @param {string} line
    @returns {void}
    */
    handleServerLine: (line) => {
      console.log(line);
      const match = /Server listening on https?:\/\/\S+:(?<port>\d+)/.exec(
          line,
        ),
        [, apiPort] = match ?? [];
      if (!match || state.apiPort !== undefined) {
        return;
      }
      state.apiPort = apiPort;
      launchUi();
    },
    /**
    @param {ManagedProcess | null | undefined} child
    @param {NodeJS.Signals} [signal]
    @returns {void}
    */
    killTree: (child, signal = "SIGTERM") => {
      const pid = child?.pid;
      if (
        child === undefined ||
        child === null ||
        pid === undefined ||
        child.exitCode !== null ||
        child.signalCode !== null
      ) {
        return;
      }
      terminateChild(child, pid, signal);
    },
    /** @returns {void} */
    launchUi: () => {
      const ui = start("pnpm", ["--filter", uiApp.packageName, "dev"], {
        env: { NOTE_HARBOR_API_PORT: state.apiPort },
      });
      ui.on("exit", (code, signal) => {
        if (state.isShuttingDown) {
          return;
        }
        console.error(`[dev] UI exited (${signal ?? code})`);
        shutdown(code ?? 1);
      });
      ui.on(
        "error",
        /** @param {Readonly<Error>} error */ (error) => {
          console.error(`[dev] cannot start the UI: ${error.message}`);
          shutdown(1);
        },
      );
    },
    /**
    @param {string | undefined} port
    @returns {NodeJS.ProcessEnv}
    */
    portEnvironment: (port) => {
      if (port !== undefined && port !== "") {
        return { PORT: port };
      }
      return {};
    },
    /**
    @param {readonly ManagedProcess[]} pending
    @param {number} code
    @returns {void}
    */
    scheduleForcedShutdown: (pending, code) => {
      // Escalate and never leave orphans behind: a pane closing must not leave a
      // Detached server or Vite holding 3002/5173 for the next pane.
      const forced = setTimeout(() => {
          for (const child of pending) {
            killTree(child, "SIGKILL");
          }
          process.exit(code);
        }, FORCED_KILL_TIMEOUT_MS),
        poll = setInterval(() => {
          if (anyChildAlive(pending)) {
            return;
          }
          clearInterval(poll);
          clearTimeout(forced);
          process.exit(code);
        }, EXIT_POLL_INTERVAL_MS);
    },
    /**
    @param {number} code
    @returns {void}
    */
    shutdown: (code) => {
      if (state.isShuttingDown) {
        return;
      }
      state.isShuttingDown = true;
      process.exitCode = code;
      const pending = [...children];
      for (const child of pending) {
        killTree(child, "SIGTERM");
      }
      scheduleForcedShutdown(pending, code);
    },
    /**
    @param {StartStdio} stdio
    @returns {import("node:child_process").StdioOptions}
    */
    spawnStdio: (stdio) => {
      if (typeof stdio === "string") {
        return stdio;
      }
      return [...stdio];
    },
    /**
    @param {string} command
    @param {readonly string[]} arguments_
    @param {StartOptions} [options]
    @returns {ChildProcess}
    */
    start: (
      command,
      arguments_,
      { env: environment = {}, stdio = "inherit" } = {},
    ) => {
      const child = spawn(command, [...arguments_], {
        // Own process group on POSIX so the whole tree can be signalled.
        detached: !isWindows,
        env: { ...process.env, ...environment },
        // `pnpm` is a .cmd shim on Windows; a shell resolves it.
        shell: isWindows,
        stdio: spawnStdio(stdio),
      });
      children.add(child);
      child.on("exit", () => {
        children.delete(child);
      });
      return child;
    },
    /**
    @param {ManagedProcess} child
    @param {number} pid
    @param {NodeJS.Signals} signal
    @returns {void}
    */
    terminateChild: (child, pid, signal) => {
      if (isWindows) {
        spawn("taskkill", ["/pid", String(pid), "/T", "/F"], {
          stdio: "ignore",
        });
        return;
      }
      try {
        process.kill(-pid, signal);
      } catch {
        try {
          child.kill(signal);
        } catch {
          // Already gone.
        }
      }
    },
  },
  // Only forward PORT when the caller pinned one; otherwise the server uses its
  // Default (3002) and is free to fall back to an ephemeral port when busy.
  pinnedPort = process.env.PORT?.trim(),
  server = start("cargo", ["run", "-p", "editor_server_rust"], {
    env: portEnvironment(pinnedPort),
    stdio: ["ignore", "pipe", "pipe"],
  });

if (server.stdout === null || server.stderr === null) {
  throw new Error("development: server pipes are unavailable.");
}

{
  const lines = createInterface({ input: server.stdout }),
    // A pane closing sends SIGHUP to the shell's process group; without a listener
    // Node would exit immediately and leave the detached children running.
    signals = { SIGHUP: 129, SIGINT: 130, SIGQUIT: 131, SIGTERM: 143 };
  server.stderr.pipe(process.stderr);

  lines.on("line", handleServerLine);

  server.on("exit", (code, signal) => {
    if (state.isShuttingDown) {
      return;
    }
    if (state.apiPort === undefined || state.apiPort === "") {
      console.error("[dev] the server exited before reporting a port");
    }
    let exitStatus = 0;
    if (signal !== null) {
      exitStatus = 1;
    }
    if (typeof code === "number") {
      exitStatus = code;
    }
    shutdown(exitStatus);
  });

  server.on(
    "error",
    /** @param {Readonly<Error>} error */ (error) => {
      console.error(`[dev] cannot start cargo: ${error.message}`);
      shutdown(1);
    },
  );

  for (const [signal, code] of Object.entries(signals)) {
    process.on(signal, () => {
      shutdown(code);
    });
  }

  process.on("exit", () => {
    for (const child of children) {
      killTree(child);
    }
  });
}
