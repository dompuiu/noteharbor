// Select and run the commit gates that match staged paths.
import gates from "./gates.js";
import preCommitPath from "./pre-commit-path.js";

/** @typedef {import("./gates.js").Gate} Gate */
/** @typedef {import("./gates.js").GateFailure} GateFailure */
/** @typedef {import("./pre-commit-path.js").Context} Context */
/** @typedef {import("./pre-commit-path.js").Output} Output */
/** @typedef {import("./pre-commit-path.js").SpawnResult} SpawnResult */
/** @typedef {{ readonly banner: () => string, readonly output: Output, readonly setBanner: (banner: string) => void }} RunState */

const { GATES } = gates,
  { isDependencyAvailable } = preCommitPath,
  {
    findTriggered,
    missingDependency,
    printFailure,
    reportFailure,
    runGate,
    runGateBody,
    runGateScript,
    runGates,
    runProbe,
    runScript,
    showBanner,
    stagedDiffArguments,
    stagedPaths,
  } = {
    /**
    @param {Context} context
    @param {Output} output
    @returns {Gate[] | undefined}
    */
    findTriggered: (context, output) => {
      try {
        return GATES.filter((gate) => stagedPaths(gate, context).length > 0);
      } catch (error) {
        let message = String(error);
        if (
          typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof error.message === "string"
        ) {
          ({ message } = error);
        }
        output.error(`pre-commit: ${message}`);
        return void 0;
      }
    },
    /**
    @param {Gate} gate
    @param {Context} context
    @param {Output} output
    @returns {number | undefined}
    */
    missingDependency: (gate, context, output) => {
      const missing = gate.deps.find(
        (dependency) => !isDependencyAvailable(dependency, context),
      );
      if (missing === undefined) {
        return void 0;
      }
      output.error(`pre-commit: ${missing.missing.message}`);
      if (
        missing.missing.install !== undefined &&
        missing.missing.install !== ""
      ) {
        output.error(`  Install: ${missing.missing.install}`);
      }
      if (missing.optional === true) {
        return 0;
      }
      return 1;
    },
    /**
    @param {GateFailure} failure
    @param {Output} output
    @returns {void}
    */
    printFailure: (failure, output) => {
      output.error("");
      output.error(`pre-commit: ${failure.message}`);
      const width = Math.max(
        ...failure.hints.map(({ label }) => `${label}:`.length),
      );
      for (const { label, text } of failure.hints) {
        output.error(`  ${`${label}:`.padEnd(width)} ${text}`);
      }
    },
    /**
    @param {SpawnResult} result
    @param {GateFailure} failure
    @param {Output} output
    @returns {number}
    */
    reportFailure: (result, failure, output) => {
      if (result.error !== undefined) {
        output.error(`pre-commit: ${result.error.message}`);
      }
      printFailure(failure, output);
      return 1;
    },
    /**
    @param {Gate} gate
    @param {Context} context
    @param {RunState} state
    @returns {number}
    */
    runGate: (gate, context, state) => {
      const dependency = missingDependency(gate, context, state.output);
      if (dependency !== undefined) {
        return dependency;
      }
      return runGateBody(gate, context, state);
    },
    /**
    @param {Gate} gate
    @param {Context} context
    @param {RunState} state
    @returns {number}
    */
    runGateBody: (gate, context, state) => {
      const probe = runProbe(gate, context, state.output);
      if (probe !== undefined) {
        return probe;
      }
      showBanner(gate, state);
      return runGateScript(gate, context, state);
    },
    /**
    @param {Gate} gate
    @param {Context} context
    @param {RunState} state
    @returns {number}
    */
    runGateScript: (gate, context, state) => {
      const result = runScript(gate, gate.args ?? [], context);
      if (result.status === 0) {
        return 0;
      }
      return reportFailure(result, gate.failure, state.output);
    },
    /**
    @param {readonly Gate[]} triggered
    @param {Context} context
    @param {Output} output
    @returns {number}
    */
    runGates: (triggered, context, output) => {
      let lastBanner = "";
      /** @type {RunState} */
      const state = {
        banner: () => lastBanner,
        output,
        setBanner: (banner) => {
          lastBanner = banner;
        },
      };
      for (const gate of triggered) {
        const result = runGate(gate, context, state);
        if (result !== 0) {
          return result;
        }
      }
      return 0;
    },
    /**
    @param {Gate} gate
    @param {Context} context
    @param {Output} output
    @returns {number | undefined}
    */
    runProbe: (gate, context, output) => {
      if (gate.probe === undefined) {
        return void 0;
      }
      const probe = runScript(gate, gate.probe.args, context);
      if (probe.status === gate.probe.skipStatus) {
        return 0;
      }
      if (probe.status !== 0) {
        return reportFailure(probe, gate.probe.failure, output);
      }
      return void 0;
    },
    /**
    @param {Gate} gate
    @param {readonly string[]} arguments_
    @param {Context} context
    @returns {SpawnResult}
    */
    runScript: (gate, arguments_, context) => {
      const result = context.spawn(
        "pnpm",
        ["run", "--silent", gate.script, ...arguments_],
        {
          cwd: context.root,
          env: context.env,
          stdio: "inherit",
        },
      );
      return result;
    },
    /**
    @param {Gate} gate
    @param {RunState} state
    @returns {void}
    */
    showBanner: (gate, state) => {
      if (gate.banner === "" || gate.banner === state.banner()) {
        return;
      }

      state.output.log(`pre-commit: ${gate.banner}`);
      state.setBanner(gate.banner);
    },
    /**
    @param {Gate} gate
    @returns {string[]}
    */
    stagedDiffArguments: (gate) => {
      const diffFilter = gate.diffFilter ?? "ACDMR";
      return [
        "-c",
        "core.quotepath=false",
        "diff",
        "--cached",
        "--name-only",
        `--diff-filter=${diffFilter}`,
        "-z",
        "--",
        ...gate.paths,
      ];
    },
    /**
    @param {Gate} gate
    @param {Context} context
    @returns {string[]}
    */
    stagedPaths: (gate, context) => {
      const result = context.spawn("git", stagedDiffArguments(gate), {
        cwd: context.root,
        encoding: "utf8",
        env: context.env,
        stdio: ["ignore", "pipe", "pipe"],
      });
      if (result.error !== undefined) {
        throw new Error(result.error.message);
      }
      if (result.status !== 0) {
        const detail = (result.stderr ?? "").trim();
        throw new Error(
          detail || `git diff exited with status ${String(result.status)}`,
        );
      }
      return (result.stdout ?? "").split("\0").filter(Boolean);
    },
  },
  moduleExports = {
    findTriggered,
    missingDependency,
    printFailure,
    reportFailure,
    runGate,
    runGateBody,
    runGateScript,
    runGates,
    runProbe,
    runScript,
    showBanner,
    stagedPaths,
  };

export default moduleExports;
