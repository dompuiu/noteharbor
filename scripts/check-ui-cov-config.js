// Configuration and types for React editor UI coverage floors and exemptions.
import { fileURLToPath, pathToFileURL } from "node:url";
import nodePath from "node:path";

/** @typedef {{ readonly count: number, readonly covered: number }} LineCounts */
/** @typedef {{ readonly filename: string, readonly summary: { readonly lines: LineCounts } }} CoverageFile */
/** @typedef {{ readonly name: string, readonly count: number, readonly covered: number, readonly floor: number, readonly percent: number, readonly baseline: number | undefined }} CoverageRow */
/** @typedef {{ readonly suffix: string, readonly reason: string }} Exemption */
/** @typedef {{ readonly filename: string, readonly count: number, readonly covered: number, readonly percent: number }} FileFailure */
/** @typedef {{ readonly floor: number, readonly name: string, readonly path: string }} CoverageDirectory */
/** @typedef {{ readonly drop: number, readonly floorOk: boolean, readonly ratchetOk: boolean, readonly row: CoverageRow }} RowOutcome */
/** @typedef {{ readonly at: string, readonly key: string, readonly rows: Readonly<Record<string, number>> }} CoverageStamp */
/** @typedef {{ readonly name: string, readonly count: number, readonly covered: number, readonly floor: number }} CoverageRowInput */

const { join, relative } = nodePath,
  OVERALL_FLOOR = 95,
  DIRECTORIES = /** @type {readonly CoverageDirectory[]} */ ([
    { floor: 87, name: "components", path: "/src/components/" },
    { floor: 94, name: "note-form", path: "/src/components/note-form/" },
    { floor: 88.5, name: "lib", path: "/src/lib/" },
  ]),
  PER_FILE_MIN_LINES = 100,
  PER_FILE_FLOOR = 29,
  RATCHET_TOLERANCE = 0.5,
  RATCHET_EPSILON = 1e-9,
  PERCENT_SCALE = 100,
  DECIMAL_ROUNDING_SCALE = 10,
  METRIC_NAME_WIDTH = 10,
  METRIC_PERCENT_WIDTH = 5,
  ROOT = fileURLToPath(new URL("..", import.meta.url)),
  UI_ROOT = join(ROOT, "apps", "editor", "ui-react"),
  REPORT_DIR = join(ROOT, "target", "ui-coverage"),
  REPORT_PATH = join(REPORT_DIR, "coverage-summary.json"),
  BASELINE_PATH = new URL("ui-coverage-baseline.json", import.meta.url),
  STAMP_PATH = pathToFileURL(join(ROOT, "target", "ui-coverage-stamp.json")),
  KEY_PATHS = [
    "apps/editor/ui-react",
    "pnpm-lock.yaml",
    "package.json",
    "scripts/check-ui-cov.js",
    "scripts/ui-coverage-baseline.json",
  ],
  // Files that cannot be measured by this suite, with the reason each one is
  // Left out of the aggregate and the per-file rule.
  EXEMPTIONS = /** @type {readonly Exemption[]} */ ([
    {
      reason: "app entry wiring only; it mounts React and holds no logic",
      suffix: "/src/main.tsx",
    },
  ]),
  moduleExports = {
    BASELINE_PATH,
    DECIMAL_ROUNDING_SCALE,
    DIRECTORIES,
    EXEMPTIONS,
    KEY_PATHS,
    METRIC_NAME_WIDTH,
    METRIC_PERCENT_WIDTH,
    OVERALL_FLOOR,
    PERCENT_SCALE,
    PER_FILE_FLOOR,
    PER_FILE_MIN_LINES,
    RATCHET_EPSILON,
    RATCHET_TOLERANCE,
    REPORT_DIR,
    REPORT_PATH,
    ROOT,
    STAMP_PATH,
    UI_ROOT,
    join,
    relative,
  };

export default moduleExports;
