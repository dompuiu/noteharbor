// Import boundary rules for apps/editor/ui-react/src.
//
// The dependency-cruiser compiler API requires TypeScript 7.1 or newer;
// TypeScript 7.0 lacks that API.

const SRC = "apps/editor/ui-react/src/",
  TEST_FILE = "[.](?:test|spec)[.](?:ts|tsx)$",
  moduleExports = /** @type {import("dependency-cruiser").IConfiguration} */ ({
    forbidden: [
      {
        comment:
          "A circular import makes two modules depend on each other at load time. Break the cycle by moving the shared code into a lower module.",
        from: {},
        name: "no-circular",
        severity: "error",
        to: { circular: true },
      },
      {
        comment:
          "UI sources must not import files outside apps/editor/ui-react/src. Move shared code into src instead of reaching up the tree.",
        from: { path: `^${SRC}` },
        name: "not-to-outside-src",
        severity: "error",
        to: {
          dependencyTypesNot: ["core"],
          pathNot: [`^${SRC}`, "^node_modules/"],
        },
      },
      {
        comment:
          "src/types is the bottom layer. It may import domain types and third-party packages, but not components or lib.",
        from: { path: `^${SRC}types/` },
        name: "types-do-not-import-components-or-lib",
        severity: "error",
        to: { path: `^${SRC}(?:components|lib)/` },
      },
      {
        comment:
          "src/lib is the logic layer below components. Move shared contracts into src/types instead of importing components from lib.",
        from: { path: `^${SRC}lib/` },
        name: "lib-does-not-import-components",
        severity: "error",
        to: { path: `^${SRC}components/` },
      },
      {
        comment:
          "Application code must not import a test file. Put shared helpers in tests/support or a regular module.",
        from: { path: `^${SRC}`, pathNot: TEST_FILE },
        name: "app-does-not-import-tests",
        severity: "error",
        to: { path: TEST_FILE },
      },
    ],
    options: {
      doNotFollow: { path: ["node_modules"] },
      tsConfig: { fileName: "apps/editor/ui-react/tsconfig.json" },
      // Count type-only imports so the layer rules catch `import type` edges.
      tsPreCompilationDeps: true,
    },
  });

export default moduleExports;
