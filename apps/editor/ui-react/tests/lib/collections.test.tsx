import { act, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import collectionsSupport from "./collections.support";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createCollection: vi.fn(),
      deleteCollection: vi.fn(),
      getCollections: vi.fn(),
      renameCollection: vi.fn(),
      reorderCollections: vi.fn(),
    },
  };
  return returnValue;
});

const {
    LANDED_NOTE_COUNT,
    UNKNOWN_COLLECTION_ID,
    renderProvider,
    requireContext,
    setupTest,
  } = collectionsSupport,
  { createCollection, deleteCollection, getCollections, renameCollection } =
    apiModule,
  { makeCollection } = fixturesModule;

describe("collections provider mutations", () => {
  test("creating a collection appends it without refetching the whole list", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderProvider();
      await screen.findByText("Default,Archive");

      const loadsBefore = vi.mocked(getCollections).mock.calls.length;
      vi.mocked(createCollection).mockResolvedValue({
        collection: makeCollection({ id: 3, name: "Third" }),
      });

      await act(async () => {
        await requireContext().createCollection("Third");
      });

      expect(screen.getByTestId("names")).toHaveTextContent(
        "Default,Archive,Third",
      );
      expect(vi.mocked(getCollections)).toHaveBeenCalledTimes(loadsBefore);
    });
  });

  test("renaming patches the row in place without refetching", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderProvider();
      await screen.findByText("Default,Archive");

      const loadsBefore = vi.mocked(getCollections).mock.calls.length;
      vi.mocked(renameCollection).mockResolvedValue({
        collection: makeCollection({ id: 2, name: "Renamed" }),
      });

      await act(async () => {
        await requireContext().renameCollection(2, "Renamed");
      });

      expect(screen.getByTestId("names")).toHaveTextContent("Default,Renamed");
      expect(vi.mocked(getCollections)).toHaveBeenCalledTimes(loadsBefore);
    });
  });

  test("exposes no default-collection control", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderProvider();
      await screen.findByText("Default,Archive");

      expect(requireContext().setDefaultCollection).toBeUndefined();
    });
  });

  test("deleting removes the row without refetching and reports the neighbour", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      type DeleteCollectionResult = Awaited<
        ReturnType<ReturnType<typeof requireContext>["deleteCollection"]>
      >;
      renderProvider();
      await screen.findByText("Default,Archive");

      const loadsBefore = vi.mocked(getCollections).mock.calls.length,
        captured: {
          result?: DeleteCollectionResult;
        } = {};
      vi.mocked(deleteCollection).mockResolvedValue({
        collection: makeCollection(),
      });
      await act(async () => {
        captured.result = await requireContext().deleteCollection(1);
      });

      expect(screen.getByTestId("names")).toHaveTextContent("Archive");
      expect(vi.mocked(getCollections)).toHaveBeenCalledTimes(loadsBefore);
      expect(captured.result?.nextCollectionId).toBe(2);
    });
  });
});

describe("collections provider note counts", () => {
  test("takes the landed count from the screen that owns the rows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderProvider();
      await screen.findByText("Default,Archive");

      const loadsBefore = vi.mocked(getCollections).mock.calls.length;

      act(() => {
        requireContext().setCollectionNoteCount(1, LANDED_NOTE_COUNT);
      });

      expect(screen.getByTestId("counts")).toHaveTextContent("1:5,2:");
      expect(vi.mocked(getCollections)).toHaveBeenCalledTimes(loadsBefore);
    });
  });

  test("leaves the row alone for an unknown collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderProvider();
      await screen.findByText("Default,Archive");

      act(() => {
        requireContext().setCollectionNoteCount(
          UNKNOWN_COLLECTION_ID,
          LANDED_NOTE_COUNT,
        );
      });

      expect(screen.getByTestId("counts")).toHaveTextContent("1:,2:");
    });
  });
});
