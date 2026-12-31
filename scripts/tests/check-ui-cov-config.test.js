// Exercise the coverage app selector through the real module entry point.
import { describe, expect, test } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import nodePath from "node:path";
import { spawnSync } from "node:child_process";

/** @typedef {{ readonly baseline: string, readonly label: string, readonly reportDir: string, readonly stamp: string, readonly uiRoot: string }} CoverageConfigView */
/** @typedef {{ readonly arguments_: readonly string[], readonly title: string, readonly view: CoverageConfigView }} ConfigCase */

const { join } = nodePath,
  ROOT = fileURLToPath(new URL("../..", import.meta.url)),
  CONFIG_URL = pathToFileURL(join(ROOT, "scripts/check-ui-cov-config.js")).href,
  INSPECT_SOURCE = [
    `import config from ${JSON.stringify(CONFIG_URL)};`,
    "console.log(JSON.stringify({",
    "  baseline: config.BASELINE_PATH.href,",
    "  label: config.LABEL,",
    "  reportDir: config.REPORT_DIR,",
    "  stamp: config.STAMP_PATH.href,",
    "  uiRoot: config.UI_ROOT,",
    "}));",
  ].join("\n"),
  runConfig =
    /** @type {(arguments_: readonly string[]) => import("node:child_process").SpawnSyncReturns<string>} */ (
      (arguments_) => {
        const result = spawnSync(
          process.execPath,
          ["--input-type=module", "-e", INSPECT_SOURCE, "--", ...arguments_],
          { cwd: ROOT, encoding: "utf8" },
        );
        return result;
      }
    ),
  buildView =
    /** @type {(name: string, short: string) => CoverageConfigView} */ (
      (name, short) => {
        const view = {
          baseline: pathToFileURL(
            join(ROOT, "scripts", `${short}-coverage-baseline.json`),
          ).href,
          label: `editor_ui_${name}`,
          reportDir: join(ROOT, "target", `${short}-coverage`),
          stamp: pathToFileURL(
            join(ROOT, "target", `${short}-coverage-stamp.json`),
          ).href,
          uiRoot: join(ROOT, "apps/editor", `ui-${name}`),
        };
        return view;
      }
    ),
  cases = /** @type {readonly ConfigCase[]} */ ([
    {
      arguments_: [],
      title: "defaults to the Solid coverage gate",
      view: buildView("solid", "ui-solid"),
    },
    {
      arguments_: ["--app=react"],
      title: "selects the React coverage paths and baseline",
      view: buildView("react", "ui"),
    },
  ]);

describe("coverage app selection", () => {
  test.each(cases)("$title", ({ arguments_, view }) => {
    expect.hasAssertions();

    const result = runConfig(arguments_),
      parsed = /** @type {unknown} */ (JSON.parse(result.stdout));

    expect(result.status).toBe(0);
    expect(parsed).toStrictEqual(view);
  });
});

describe("coverage app selection errors", () => {
  test("rejects an unknown coverage app", () => {
    expect.hasAssertions();

    const result = runConfig(["--app=vue"]);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Unknown UI coverage app "vue"');
  });
});
