// Import boundary rules for apps/editor/ui-react/src.
//
// dependency-cruiser reads typescript from the root node_modules. The UI app
// uses TypeScript 7.0, which does not expose the compiler API that
// dependency-cruiser needs, so the root package.json also installs
// typescript@6 for this tool.

const SRC = "apps/editor/ui-react/src/";
const TEST_FILE = "[.](?:test|spec)[.](?:ts|tsx)$";

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment:
        "A circular import makes two modules depend on each other at load time. Break the cycle by moving the shared code into a lower module.",
      from: {},
      to: { circular: true },
    },
    {
      name: "not-to-outside-src",
      severity: "error",
      comment:
        "UI sources must not import files outside apps/editor/ui-react/src. Move shared code into src instead of reaching up the tree.",
      from: { path: `^${SRC}` },
      to: {
        pathNot: [`^${SRC}`, "^node_modules/"],
        dependencyTypesNot: ["core"],
      },
    },
    {
      name: "types-do-not-import-components-or-lib",
      severity: "error",
      comment:
        "src/types is the bottom layer. It may import domain types and third-party packages, but not components or lib.",
      from: { path: `^${SRC}types/` },
      to: { path: `^${SRC}(?:components|lib)/` },
    },
    {
      name: "lib-does-not-import-components",
      severity: "error",
      comment:
        "src/lib is the logic layer below components. Move shared contracts into src/types instead of importing components from lib.",
      from: { path: `^${SRC}lib/` },
      to: { path: `^${SRC}components/` },
    },
    {
      name: "app-does-not-import-tests",
      severity: "error",
      comment:
        "Application code must not import a test file. Put shared helpers in src/test or a regular module.",
      from: { path: `^${SRC}`, pathNot: TEST_FILE },
      to: { path: TEST_FILE },
    },
  ],
  options: {
    doNotFollow: { path: ["node_modules"] },
    tsConfig: { fileName: "apps/editor/ui-react/tsconfig.json" },
    // Count type-only imports so the layer rules catch `import type` edges.
    tsPreCompilationDeps: true,
  },
};
