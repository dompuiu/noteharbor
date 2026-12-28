// Shared dependency-cruiser rules for the two parallel editor UI apps.
//
// The dependency-cruiser compiler API requires TypeScript 7.1 or newer;
// TypeScript 7.0 lacks that API.

/** @typedef {import("dependency-cruiser").IForbiddenRuleType} ForbiddenRule */

const TEST_FILE = "[.](?:test|spec)[.](?:ts|tsx)$",
  moduleExports = {
    /**
  @param {string} source
  @returns {ForbiddenRule}
  */
    appTestRule: (source) => {
      /** @type {ForbiddenRule} */
      const rule = {
        comment:
          "Application code must not import a test file. Put shared helpers in tests/support or a regular module.",
        from: { path: `^${source}`, pathNot: TEST_FILE },
        name: "app-does-not-import-tests",
        severity: "error",
        to: { path: TEST_FILE },
      };
      return rule;
    },
    /** @returns {ForbiddenRule} */
    circularRule: () => {
      /** @type {ForbiddenRule} */
      const rule = {
        comment:
          "A circular import makes two modules depend on each other at load time. Break the cycle by moving the shared code into a lower module.",
        from: {},
        name: "no-circular",
        severity: "error",
        to: { circular: true },
      };
      return rule;
    },
    /**
  @param {string} appName
  @param {string} otherAppName
  @returns {import("dependency-cruiser").IConfiguration}
  */
    configFor: (appName, otherAppName) => {
      const source = `apps/editor/${appName}/src/`,
        tsConfig = `apps/editor/${appName}/tsconfig.json`,
        /** @type {import("dependency-cruiser").IConfiguration} */
        config = {
          forbidden: [
            moduleExports.circularRule(),
            moduleExports.outsideSourceRule(source),
            moduleExports.crossAppRule(appName, otherAppName),
            moduleExports.typesRule(source),
            moduleExports.libraryRule(source),
            moduleExports.appTestRule(source),
          ],
          options: moduleExports.options(tsConfig),
        };
      return config;
    },
    /**
  @param {string} appName
  @param {string} otherAppName
  @returns {ForbiddenRule}
  */
    crossAppRule: (appName, otherAppName) => {
      /** @type {ForbiddenRule} */
      const rule = {
        comment:
          "The React and Solid editor apps are parallel builds. Importing the sibling app couples their runtimes; copy the module into this app instead.",
        from: { path: `^apps/editor/${appName}/` },
        name: "no-cross-app-imports",
        severity: "error",
        to: { path: `^apps/editor/${otherAppName}/` },
      };
      return rule;
    },
    /**
  @param {string} source
  @returns {ForbiddenRule}
  */
    libraryRule: (source) => {
      /** @type {ForbiddenRule} */
      const rule = {
        comment:
          "src/lib is the logic layer below components. Move shared contracts into src/types instead of importing components from lib.",
        from: { path: `^${source}lib/` },
        name: "lib-does-not-import-components",
        severity: "error",
        to: { path: `^${source}components/` },
      };
      return rule;
    },
    /**
  @param {string} tsConfig
  @returns {import("dependency-cruiser").IConfiguration["options"]}
  */
    options: (tsConfig) => {
      const value = {
        doNotFollow: { path: ["node_modules"] },
        tsConfig: { fileName: tsConfig },
        // Count type-only imports so the layer rules catch `import type` edges.
        tsPreCompilationDeps: true,
      };
      return value;
    },
    /**
  @param {string} source
  @returns {ForbiddenRule}
  */
    outsideSourceRule: (source) => {
      /** @type {ForbiddenRule} */
      const rule = {
        comment:
          "UI sources must not import files outside this app's src directory. Move shared code into src instead of reaching up the tree.",
        from: { path: `^${source}` },
        name: "not-to-outside-src",
        severity: "error",
        to: {
          dependencyTypesNot: ["core"],
          pathNot: [`^${source}`, "^node_modules/"],
        },
      };
      return rule;
    },
    /**
  @param {string} source
  @returns {ForbiddenRule}
  */
    typesRule: (source) => {
      /** @type {ForbiddenRule} */
      const rule = {
        comment:
          "src/types is the bottom layer. It may import domain types and third-party packages, but not components or lib.",
        from: { path: `^${source}types/` },
        name: "types-do-not-import-components-or-lib",
        severity: "error",
        to: { path: `^${source}(?:components|lib)/` },
      };
      return rule;
    },
  };

export default moduleExports;
