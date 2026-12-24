import { describe, expect, test } from "vitest";
import asyncResourceScenariosModule from "./use-async-resource.scenarios";

const { asyncResourceCases } = asyncResourceScenariosModule;

describe("useAsyncResource", () => {
  test.each(asyncResourceCases)("%s", async (_title, runScenario) => {
    expect.hasAssertions();

    await runScenario();
  });
});
