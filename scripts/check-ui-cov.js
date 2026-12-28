#!/usr/bin/env node
// Line coverage for an editor UI app (React by default, Solid when selected).
//
// Instrumented runs stay out of the commit path. Run this after UI changes:
//
//   $ pnpm test:editor:ui:cov               run the suite, check floors and the baseline
//   $ pnpm test:editor:ui:cov:status        is the last green run still valid for this tree?
//   $ pnpm clean:editor:ui:cov              drop the coverage report and the stamp
//   $ pnpm test:editor:ui-solid:cov          Run the Solid app variant of the same gate
//
// The overall floor catches broad regressions. Each directory below carries
// Its own floor so a high global number cannot hide a drop there. Files over
// PER_FILE_MIN_LINES need their own floor too, so a large file cannot ride
// The aggregate.
//
// Floors are the backstop. A green run also records each row in the selected
// App's baseline file (`ui-coverage-baseline.json` for React,
// `ui-solid-coverage-baseline.json` for Solid), and a later run fails when a
// Row falls more than RATCHET_TOLERANCE points below its recorded value. The
// Baseline only moves up. To pin a row lower on purpose, edit the baseline in
// The same commit that drops the row and say why in the commit message.
import checkUiCovConfig from "./check-ui-cov-config.js";
import checkUiCovReport from "./check-ui-cov-report.js";
import checkUiCovRunner from "./check-ui-cov-runner.js";
import checkUiCovStamp from "./check-ui-cov-stamp.js";

const { COMMAND } = checkUiCovConfig,
  { logStampStatus, reportStatusError } = checkUiCovReport,
  { clean, run } = checkUiCovRunner,
  { readStamp, treeKey } = checkUiCovStamp,
  { status } = {
    /** @returns {void} */
    status: () => {
      const stamp = readStamp();
      if (stamp === undefined) {
        return;
      }
      if (stamp.key !== treeKey()) {
        reportStatusError(
          "UI coverage: stamp is stale. UI files changed since the last green " +
            `run. Run pnpm ${COMMAND}.`,
        );
        return;
      }
      logStampStatus(stamp);
    },
  },
  mode = process.argv
    .slice(2)
    .find((argument) => !argument.startsWith("--app="));

switch (mode) {
  case "--status": {
    status();
    break;
  }
  case "--clean": {
    clean();
    break;
  }
  case undefined: {
    run();
    break;
  }
  default: {
    console.error(`Unknown argument: ${mode}`);
    process.exitCode = 2;
  }
}
