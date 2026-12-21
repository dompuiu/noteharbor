#!/usr/bin/env node
// Starts the Rust API and the Vite UI for development.
//
// Several Editor instances may run at once (one per Git worktree). The API
// Prefers `PORT` (default 3002) but falls back to an ephemeral port when that
// Port is taken, so this script reads the port the server actually bound and
// Hands it to Vite through `NOTE_HARBOR_API_PORT`. Vite keeps its own
// Automatic port pick (5173, 5174, ...).

import { createInterface } from "node:readline";
import { spawn } from "node:child_process";

const functions = {
    /**
    @param {ChildProcess | null | undefined} child
    @param {NodeJS.Signals} [signal]
    @returns {void}
    */
    killTree: function killTree(child, signal = "SIGTERM") {
      if (!child || child.exitCode !== null || child.signalCode !== null) {
        return;
      }
      const pid = /** @type {number} */ (child.pid);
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
    /**
    @param {string | undefined} port
    @returns {NodeJS.ProcessEnv}
    */
    portEnvironment: function portEnvironment(port) {
      if (port) {
        return { PORT: port };
      }
      return {};
    },
    /**
    @param {number} code
    @returns {void}
    */
    shutdown: function shutdown(code) {
      if (state.isShuttingDown) {
        return;
      }
      state.isShuttingDown = true;
      process.exitCode = code;
      const pending = [...children];
      for (const child of pending) {
        killTree(child, "SIGTERM");
      }

      // Escalate and never leave orphans behind: a pane closing must not leave a
      // Detached server or Vite holding 3002/5173 for the next pane.
      {
        const forced = setTimeout(() => {
            for (const child of pending) {
              killTree(child, "SIGKILL");
            }
            process.exit(code);
          }, FORCED_KILL_TIMEOUT_MS),
          poll = setInterval(() => {
            const isAlive = pending.some(
              (child) => child.exitCode === null && child.signalCode === null,
            );
            if (isAlive) {
              return;
            }
            clearInterval(poll);
            clearTimeout(forced);
            process.exit(code);
          }, EXIT_POLL_INTERVAL_MS);
      }
    },
    /**
    @param {string} command
    @param {string[]} arguments_
    @param {StartOptions} [options]
    @returns {ChildProcess}
    */
    start: function start(
      command,
      arguments_,
      { env: environment = {}, stdio = "inherit" } = {},
    ) {
      const child = spawn(command, arguments_, {
        // Own process group on POSIX so the whole tree can be signalled.
        detached: !isWindows,
        env: { ...process.env, ...environment },
        // `pnpm` is a .cmd shim on Windows; a shell resolves it.
        shell: isWindows,
        stdio,
      });
      children.add(child);
      child.on("exit", () => children.delete(child));
      return child;
    },
  },
  { killTree, portEnvironment, shutdown, start } = functions,
  /** @typedef {import("node:child_process").ChildProcess} ChildProcess */
  /** @typedef {{ env?: NodeJS.ProcessEnv, stdio?: import("node:child_process").StdioOptions }} StartOptions */
  isWindows = process.platform === "win32",
  // Only forward PORT when the caller pinned one; otherwise the server uses its
  // Default (3002) and is free to fall back to an ephemeral port when busy.
  pinnedPort = process.env.PORT?.trim() || undefined,
  FORCED_KILL_TIMEOUT_MS = 2000,
  EXIT_POLL_INTERVAL_MS = 100,
  /** @type {Set<ChildProcess>} */
  children = new Set(),
  server = start("cargo", ["run", "-p", "editor_server_rust"], {
    env: portEnvironment(pinnedPort),
    stdio: ["ignore", "pipe", "pipe"],
  }),
  lines = createInterface({
    input: /** @type {import("node:stream").Readable} */ (server.stdout),
  }),
  // A pane closing sends SIGHUP to the shell's process group; without a listener
  // Node would exit immediately and leave the detached children running.
  signals = { SIGHUP: 129, SIGINT: 130, SIGQUIT: 131, SIGTERM: 143 },
  state =
    /** @type {{ apiPort: string | undefined, isShuttingDown: boolean }} */ ({
      apiPort: undefined,
      isShuttingDown: false,
    });

/** @type {import("node:stream").Readable} */ (server.stderr).pipe(
  process.stderr,
);

lines.on("line", (line) => {
  console.log(line);
  const match = /Server listening on https?:\/\/\S+:(?<port>\d+)/.exec(line);
  if (!match || state.apiPort) {
    return;
  }

  state.apiPort = match[1];

  {
    const ui = start("pnpm", ["--filter", "editor_ui_react", "dev"], {
      env: { NOTE_HARBOR_API_PORT: state.apiPort },
    });
    ui.on("exit", (code, signal) => {
      if (state.isShuttingDown) {
        return;
      }
      console.error(`[dev] UI exited (${signal ?? code})`);
      shutdown(code ?? 1);
    });
    ui.on("error", (error) => {
      console.error(`[dev] cannot start the UI: ${error.message}`);
      shutdown(1);
    });
  }
});

server.on("exit", (code, signal) => {
  if (state.isShuttingDown) {
    return;
  }
  if (!state.apiPort) {
    console.error("[dev] the server exited before reporting a port");
  }
  let exitStatus = 0;
  if (signal) {
    exitStatus = 1;
  }
  if (typeof code === "number") {
    exitStatus = code;
  }
  shutdown(exitStatus);
});

server.on("error", (error) => {
  console.error(`[dev] cannot start cargo: ${error.message}`);
  shutdown(1);
});

for (const [signal, code] of Object.entries(signals)) {
  process.on(signal, () => shutdown(code));
}

process.on("exit", () => {
  for (const child of children) {
    killTree(child);
  }
});
