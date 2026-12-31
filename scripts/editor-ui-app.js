// Resolve which parallel editor UI app a script builds, serves, or launches.
//
// The Solid app is the default. `--ui react` or `NOTE_HARBOR_UI=react`
// Selects the opt-in React app; `--ui` wins over the environment variable.

/** @typedef {{ readonly directory: string, readonly name: "react" | "solid", readonly packageName: string }} UiAppConfig */
/** @typedef {{ readonly arguments_?: readonly string[], readonly environment?: Readonly<Record<string, string | undefined>> }} ResolveOptions */
/** @typedef {{ readonly app: string, readonly rest: readonly string[] }} ExtractedUiOption */

const isUiOption = /** @type {(argument: string) => boolean} */ (
    (argument) => argument === "--ui" || argument.startsWith("--ui=")
  ),
  APP_CONFIGS =
    /** @type {Readonly<Record<"react" | "solid", UiAppConfig>>} */ ({
      react: {
        directory: "apps/editor/ui-react",
        name: "react",
        packageName: "editor_ui_react",
      },
      solid: {
        directory: "apps/editor/ui-solid",
        name: "solid",
        packageName: "editor_ui_solid",
      },
    }),
  { appOptionValue, extractUiOption, resolveUiApp } = {
    /**
    @param {readonly string[]} arguments_
    @param {number} uiIndex
    @param {string} option
    @returns {string}
    */
    appOptionValue: (arguments_, uiIndex, option) => {
      let value = option.slice("--ui=".length);
      if (option === "--ui") {
        value = arguments_[uiIndex + 1] ?? "";
      }
      if (value.trim().length === 0) {
        throw new Error(
          'Missing editor UI app after --ui. Use "react" or "solid".',
        );
      }
      return value;
    },
    /**
    @param {readonly string[]} arguments_
    @returns {ExtractedUiOption}
    */
    extractUiOption: (arguments_) => {
      const uiIndex = arguments_.findIndex((argument) => isUiOption(argument));
      let app = "",
        rest = [...arguments_];
      if (uiIndex !== -1) {
        const option = arguments_[uiIndex];
        app = appOptionValue(arguments_, uiIndex, option);
        rest = arguments_.filter((_, index) => {
          const isOptionValue = option === "--ui" && index === uiIndex + 1;
          return index !== uiIndex && !isOptionValue;
        });
        if (rest.some((argument) => isUiOption(argument))) {
          throw new Error("Specify --ui only once.");
        }
      }
      return { app, rest };
    },
    /**
    @param {ResolveOptions} [options]
    @returns {UiAppConfig & { readonly rest: readonly string[] }}
    */
    resolveUiApp: ({ arguments_ = [], environment = process.env } = {}) => {
      const { app, rest } = extractUiOption(arguments_);
      let configured = app,
        name = "";
      if (configured.length === 0) {
        configured = environment.NOTE_HARBOR_UI ?? "";
      }
      name = configured.trim().toLowerCase();
      if (name.length === 0) {
        name = "solid";
      }
      if (name !== "react" && name !== "solid") {
        throw new Error(
          `Unknown editor UI app ${JSON.stringify(configured)}. Use "react" or "solid".`,
        );
      }
      return { ...APP_CONFIGS[name], rest };
    },
  },
  moduleExports = {
    resolveUiApp,
  };

export default moduleExports;
