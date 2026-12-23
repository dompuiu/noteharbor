#!/usr/bin/env node
// Line coverage for the React editor UI.
//
// Instrumented runs stay out of the commit path. Run this after UI changes:
//
//   $ pnpm test:editor:ui:cov        run the suite, check floors and the baseline
//   $ pnpm test:editor:ui:cov:status is the last green run still valid for this tree?
//   $ pnpm clean:editor:ui:cov       drop the coverage report and the stamp
//
// The overall floor catches broad regressions. Each directory below carries
// Its own floor so a high global number cannot hide a drop there. Files over
// PER_FILE_MIN_LINES need their own floor too, so a large file cannot ride
// The aggregate.
//
// Floors are the backstop. A green run also records each row in
// `ui-coverage-baseline.json`, and a later run fails when a row falls more than
// RATCHET_TOLERANCE points below its recorded value. The baseline only moves
// Up. To pin a row lower on purpose, edit `ui-coverage-baseline.json` in the
// Same commit that drops the row and say why in the commit message.
import checkUiCovReport from "./check-ui-cov-report.js";
import checkUiCovRunner from "./check-ui-cov-runner.js";
import checkUiCovStamp from "./check-ui-cov-stamp.js";

const { logStampStatus, reportStatusError } = checkUiCovReport,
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
            "run. Run pnpm test:editor:ui:cov.",
        );
        return;
      }
      logStampStatus(stamp);
    },
  },
  [mode] = process.argv.slice(2);

if (mode === "--status") {
  status();
} else if (mode === "--clean") {
  clean();
} else if (mode) {
  console.error(`Unknown argument: ${mode}`);
  process.exitCode = 2;
} else {
  run();
}
