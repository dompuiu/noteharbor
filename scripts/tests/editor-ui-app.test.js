// Exercise the shared editor UI app selector used by dev, build, and launch.
import { describe, expect, test } from "vitest";
import editorUiApp from "../editor-ui-app.js";

/** @typedef {{ readonly arguments_: readonly string[], readonly environment?: Readonly<Record<string, string>>, readonly name: string, readonly rest: readonly string[], readonly title: string }} AppCase */
/** @typedef {{ readonly arguments_: readonly string[], readonly environment?: Readonly<Record<string, string>>, readonly message: string, readonly title: string }} ErrorCase */

const { resolveUiApp } = editorUiApp,
  appCases = /** @type {readonly AppCase[]} */ ([
    {
      arguments_: [],
      name: "react",
      rest: [],
      title: "defaults to the React app",
    },
    {
      arguments_: [],
      environment: { NOTE_HARBOR_UI: " solid " },
      name: "solid",
      rest: [],
      title: "reads a trimmed, case-insensitive NOTE_HARBOR_UI",
    },
    {
      arguments_: [],
      environment: { NOTE_HARBOR_UI: "" },
      name: "react",
      rest: [],
      title: "treats an empty NOTE_HARBOR_UI as unset",
    },
    {
      arguments_: ["--ui", "solid", "--watch"],
      environment: { NOTE_HARBOR_UI: "react" },
      name: "solid",
      rest: ["--watch"],
      title: "lets --ui win over the environment and strips its value",
    },
    {
      arguments_: ["--ui=react", "build"],
      environment: { NOTE_HARBOR_UI: "solid" },
      name: "react",
      rest: ["build"],
      title: "supports the --ui=value spelling",
    },
  ]),
  errorCases = /** @type {readonly ErrorCase[]} */ ([
    {
      arguments_: [],
      environment: { NOTE_HARBOR_UI: "vue" },
      message: 'Unknown editor UI app "vue"',
      title: "rejects an unknown environment value",
    },
    {
      arguments_: ["--ui", "solid", "--ui=react"],
      message: "Specify --ui only once",
      title: "rejects a duplicate --ui option",
    },
    {
      arguments_: ["--ui"],
      message: "Missing editor UI app after --ui",
      title: "rejects a missing --ui value",
    },
  ]);

describe("editor UI app selection", () => {
  test.each(appCases)("$title", ({ arguments_, environment, name, rest }) => {
    expect.hasAssertions();

    const resolved = resolveUiApp({ arguments_, environment });

    expect(resolved.directory).toBe(`apps/editor/ui-${name}`);
    expect(resolved.name).toBe(name);
    expect(resolved.packageName).toBe(`editor_ui_${name}`);
    expect(resolved.rest).toStrictEqual(rest);
  });

  test.each(errorCases)("$title", ({ arguments_, environment, message }) => {
    expect.hasAssertions();

    expect(() => resolveUiApp({ arguments_, environment })).toThrow(message);
  });
});
