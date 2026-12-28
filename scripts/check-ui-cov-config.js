// Configuration and types for editor UI coverage floors and exemptions.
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
/** @typedef {{ readonly baselineFile: string, readonly command: string, readonly directories: readonly CoverageDirectory[], readonly exemptions: readonly Exemption[], readonly label: string, readonly overallFloor: number, readonly reportDirectory: string, readonly shortFilePattern: RegExp, readonly sourcePathMarker: string, readonly stampFile: string, readonly uiDirectory: string }} AppCoverageConfig */

const { join, relative } = nodePath,
  APP_CONFIGS = /** @type {Readonly<Record<string, AppCoverageConfig>>} */ ({
    react: {
      baselineFile: "ui-coverage-baseline.json",
      command: "test:editor:ui:cov",
      directories: [
        { floor: 87, name: "components", path: "/src/components/" },
        { floor: 94, name: "note-form", path: "/src/components/note-form/" },
        { floor: 88.5, name: "lib", path: "/src/lib/" },
      ],
      exemptions: [
        {
          reason: "app entry wiring only; it mounts React and holds no logic",
          suffix: "/src/main.tsx",
        },
      ],
      label: "editor_ui_react",
      overallFloor: 95,
      reportDirectory: "ui-coverage",
      shortFilePattern: /.*ui-react\//,
      sourcePathMarker: "/apps/editor/ui-react/",
      stampFile: "ui-coverage-stamp.json",
      uiDirectory: "ui-react",
    },
    solid: {
      baselineFile: "ui-solid-coverage-baseline.json",
      command: "test:editor:ui-solid:cov",
      directories: [],
      exemptions: [
        {
          reason: "app entry wiring only; it mounts Solid and holds no logic",
          suffix: "/src/main.tsx",
        },
      ],
      label: "editor_ui_solid",
      overallFloor: 95,
      reportDirectory: "ui-solid-coverage",
      shortFilePattern: /.*ui-solid\//,
      sourcePathMarker: "/apps/editor/ui-solid/",
      stampFile: "ui-solid-coverage-stamp.json",
      uiDirectory: "ui-solid",
    },
  }),
  APP_ARGUMENT = "--app=",
  requestedApp = process.argv
    .find((argument) => argument.startsWith(APP_ARGUMENT))
    ?.slice(APP_ARGUMENT.length),
  { selectConfig } = {
    /**
    @param {string | undefined} selection
    @returns {AppCoverageConfig}
    */
    selectConfig: (selection) => {
      if (selection === "solid") {
        return APP_CONFIGS.solid;
      }
      if (selection === undefined || selection === "react") {
        return APP_CONFIGS.react;
      }
      throw new Error(
        `Unknown UI coverage app ${JSON.stringify(selection)}. Use "react" or "solid".`,
      );
    },
  },
  selected = selectConfig(requestedApp),
  PER_FILE_MIN_LINES = 100,
  PER_FILE_FLOOR = 29,
  RATCHET_TOLERANCE = 0.5,
  RATCHET_EPSILON = 1e-9,
  PERCENT_SCALE = 100,
  DECIMAL_ROUNDING_SCALE = 10,
  METRIC_NAME_WIDTH = 10,
  METRIC_PERCENT_WIDTH = 5,
  ROOT = fileURLToPath(new URL("..", import.meta.url)),
  UI_ROOT = join(ROOT, "apps", "editor", selected.uiDirectory),
  REPORT_DIR = join(ROOT, "target", selected.reportDirectory),
  REPORT_PATH = join(REPORT_DIR, "coverage-summary.json"),
  BASELINE_PATH = new URL(selected.baselineFile, import.meta.url),
  STAMP_PATH = pathToFileURL(join(ROOT, "target", selected.stampFile)),
  KEY_PATHS = [
    `apps/editor/${selected.uiDirectory}`,
    "pnpm-lock.yaml",
    "package.json",
    "scripts/check-ui-cov-config.js",
    "scripts/check-ui-cov-helpers.js",
    "scripts/check-ui-cov-report.js",
    "scripts/check-ui-cov-runner.js",
    "scripts/check-ui-cov-stamp.js",
    "scripts/check-ui-cov-values.js",
    "scripts/check-ui-cov.js",
    `scripts/${selected.baselineFile}`,
  ],
  moduleExports = {
    BASELINE_PATH,
    COMMAND: selected.command,
    DECIMAL_ROUNDING_SCALE,
    DIRECTORIES: selected.directories,
    EXEMPTIONS: selected.exemptions,
    KEY_PATHS,
    LABEL: selected.label,
    METRIC_NAME_WIDTH,
    METRIC_PERCENT_WIDTH,
    OVERALL_FLOOR: selected.overallFloor,
    PERCENT_SCALE,
    PER_FILE_FLOOR,
    PER_FILE_MIN_LINES,
    RATCHET_EPSILON,
    RATCHET_TOLERANCE,
    REPORT_DIR,
    REPORT_PATH,
    ROOT,
    SHORT_FILE_PATTERN: selected.shortFilePattern,
    SOURCE_PATH_MARKER: selected.sourcePathMarker,
    STAMP_PATH,
    UI_ROOT,
    join,
    relative,
  };

export default moduleExports;
