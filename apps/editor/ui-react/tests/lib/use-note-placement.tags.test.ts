import { describe, expect, test, vi } from "vitest";
import placementSupport from "./use-note-placement.support";
import runWithSetupModule from "../support/run-with-setup";
import { waitFor } from "@testing-library/react";

var { resolveTagsLoad, setupStaleTagRequests, setupTest } = placementSupport;

const { api } = vi.hoisted(() => {
  const returnValue = {
    api: {
      getNotes: vi.fn(),
      getTags: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/api", () => ({ default: api }));

describe("useNotePlacement destination changes", () => {
  test("loads tag suggestions for a collection-less create form and ignores stale ones", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { firstTags, secondTags, setSuggestions } = setupStaleTagRequests();

      await resolveTagsLoad(secondTags, "silver");
      await waitFor(() => {
        expect(setSuggestions).toHaveBeenCalledWith(["silver"]);
      });

      await resolveTagsLoad(firstTags, "stale");

      expect(setSuggestions).toHaveBeenCalledTimes(1);
    });
  });
});
