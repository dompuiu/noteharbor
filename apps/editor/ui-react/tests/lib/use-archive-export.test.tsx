import { describe, expect, test, vi } from "vitest";
import archiveExportScenariosModule from "./use-archive-export.scenarios";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      exportArchive: vi.fn(),
    },
  };
  return returnValue;
});

const { runCases, selectionCases } = archiveExportScenariosModule;

describe("useArchiveExport selection", () => {
  test.each(selectionCases)("%s", async (_title, runScenario) => {
    expect.hasAssertions();

    await runScenario();
  });
});

describe("useArchiveExport run", () => {
  test.each(runCases)("%s", async (_title, runScenario) => {
    expect.hasAssertions();

    await runScenario();
  });
});
