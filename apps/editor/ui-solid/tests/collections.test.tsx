import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@solidjs/testing-library";
import apiModule from "../src/lib/api";
import collectionsSupport from "./support/collections.support";
import fixturesModule from "./support/fixtures";
import noop from "./support/noop";
import runWithSetupModule from "./support/run-with-setup";
import solidHarness from "./support/solid-harness";

vi.mock("../src/lib/api", () => {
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
  } = collectionsSupport,
  {
    createCollection,
    deleteCollection,
    getCollections,
    renameCollection,
    reorderCollections,
  } = apiModule,
  { makeCollection } = fixturesModule,
  { resolveStagedWrites } = solidHarness,
  runCreate = async function runCreate(): Promise<void> {
    renderProvider();
    await screen.findByText("Default,Archive");

    const loadsBefore = vi.mocked(getCollections).mock.calls.length;
    vi.mocked(createCollection).mockResolvedValue({
      collection: makeCollection({ id: 3, name: "Third" }),
    });

    await requireContext().createCollection("Third");
    await resolveStagedWrites();

    expect(screen.getByTestId("names")).toHaveTextContent(
      "Default,Archive,Third",
    );
    expect(vi.mocked(getCollections)).toHaveBeenCalledTimes(loadsBefore);
  },
  runRename = async function runRename(): Promise<void> {
    renderProvider();
    await screen.findByText("Default,Archive");

    const loadsBefore = vi.mocked(getCollections).mock.calls.length;
    vi.mocked(renameCollection).mockResolvedValue({
      collection: makeCollection({ id: 2, name: "Renamed" }),
    });

    await requireContext().renameCollection(2, "Renamed");
    await resolveStagedWrites();

    expect(screen.getByTestId("names")).toHaveTextContent("Default,Renamed");
    expect(vi.mocked(getCollections)).toHaveBeenCalledTimes(loadsBefore);
  },
  runNoDefault = async function runNoDefault(): Promise<void> {
    renderProvider();
    await screen.findByText("Default,Archive");

    expect(requireContext().setDefaultCollection).toBeUndefined();
  },
  runDelete = async function runDelete(): Promise<void> {
    renderProvider();
    await screen.findByText("Default,Archive");
    vi.mocked(deleteCollection).mockResolvedValue({
      collection: makeCollection(),
    });
    const loadsBefore = vi.mocked(getCollections).mock.calls.length,
      result = await requireContext().deleteCollection(1);
    await resolveStagedWrites();

    expect(screen.getByTestId("names")).toHaveTextContent("Archive");
    expect(vi.mocked(getCollections)).toHaveBeenCalledTimes(loadsBefore);
    expect(result.nextCollectionId).toBe(2);
  },
  runCount = async function runCount(): Promise<void> {
    renderProvider();
    await screen.findByText("Default,Archive");

    const loadsBefore = vi.mocked(getCollections).mock.calls.length;
    requireContext().setCollectionNoteCount(1, LANDED_NOTE_COUNT);
    await resolveStagedWrites();

    expect(screen.getByTestId("counts")).toHaveTextContent("1:5,2:");
    expect(vi.mocked(getCollections)).toHaveBeenCalledTimes(loadsBefore);
  },
  runUnknownCount = async function runUnknownCount(): Promise<void> {
    renderProvider();
    await screen.findByText("Default,Archive");

    requireContext().setCollectionNoteCount(
      UNKNOWN_COLLECTION_ID,
      LANDED_NOTE_COUNT,
    );
    await resolveStagedWrites();

    expect(screen.getByTestId("counts")).toHaveTextContent("1:,2:");
  },
  runReorder = async function runReorder(): Promise<void> {
    renderProvider();
    await screen.findByText("Default,Archive");
    vi.mocked(reorderCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 2, name: "Archive" }),
        makeCollection({ id: 1, name: "Default" }),
      ],
    });

    await requireContext().reorderCollections([2, 1]);
    await resolveStagedWrites();

    expect(screen.getByTestId("names")).toHaveTextContent("Archive,Default");
  },
  runInvalidCount = async function runInvalidCount(): Promise<void> {
    renderProvider();
    await screen.findByText("Default,Archive");

    requireContext().setCollectionNoteCount(1, -1);
    await resolveStagedWrites();

    expect(screen.getByTestId("counts")).toHaveTextContent("1:,2:");
  },
  runMissingRenamedRow = async function runMissingRenamedRow(): Promise<void> {
    renderProvider();
    await screen.findByText("Default,Archive");
    // eslint-disable-next-line typescript/no-unsafe-type-assertion -- Exercises a missing runtime payload row.
    vi.mocked(renameCollection).mockResolvedValue({
      collection: undefined,
    } as never);

    await requireContext().renameCollection(1, "Missing");
    await resolveStagedWrites();

    expect(screen.getByTestId("names")).toHaveTextContent("Default,Archive");
  },
  runNonErrorLoadFailure =
    async function runNonErrorLoadFailure(): Promise<void> {
      vi.mocked(getCollections).mockRejectedValue("plain failure");
      renderProvider();

      await waitFor(() => {
        expect(screen.getByTestId("reason")).toHaveTextContent("generic");
      });
    },
  runDeleteMissingRow = async function runDeleteMissingRow(): Promise<void> {
    vi.mocked(getCollections).mockResolvedValue({ collections: [] });
    renderProvider();
    await waitFor(() => {
      expect(screen.getByTestId("names")).toHaveTextContent("");
    });
    vi.mocked(deleteCollection).mockResolvedValue({
      collection: makeCollection(),
    });

    const result = await requireContext().deleteCollection(1);

    expect(result.nextCollectionId).toBeUndefined();
  },
  runUnmountPending = async function runUnmountPending(): Promise<void> {
    const pending: { finish: () => void } = { finish: noop },
      promise = new Promise<{ collections: readonly DomainTypes.Collection[] }>(
        (resolve) => {
          pending.finish = (): void => {
            resolve({ collections: [] });
          };
        },
      ),
      view = renderProvider();

    vi.mocked(getCollections).mockReturnValue(promise);
    view.unmount();
    pending.finish();
    await resolveStagedWrites();

    expect(screen.queryByTestId("names")).toBeNull();
  };

describe("collections provider mutations", () => {
  test("creating a collection appends it without refetching the whole list", async () => {
    expect.hasAssertions();

    await runWithSetupModule(collectionsSupport.setupTest, runCreate);
  });

  test("renaming patches the row in place without refetching", async () => {
    expect.hasAssertions();

    await runWithSetupModule(collectionsSupport.setupTest, runRename);
  });
});

describe("collections provider row mutations", () => {
  test("exposes no default-collection control", async () => {
    expect.hasAssertions();

    await runWithSetupModule(collectionsSupport.setupTest, runNoDefault);
  });

  test("deleting removes the row without refetching and reports the neighbour", async () => {
    expect.hasAssertions();

    await runWithSetupModule(collectionsSupport.setupTest, runDelete);
  });
});

describe("collections provider note counts", () => {
  test("takes the landed count from the screen that owns the rows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(collectionsSupport.setupTest, runCount);
  });

  test("leaves the row alone for an unknown collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(collectionsSupport.setupTest, runUnknownCount);
  });
});

// eslint-disable-next-line max-lines-per-function -- covers each collection edge case.
describe("collections provider edge cases", () => {
  test("reorders collections without refetching", async () => {
    expect.hasAssertions();

    await runWithSetupModule(collectionsSupport.setupTest, runReorder);
  });

  test("rejects negative note counts", async () => {
    expect.hasAssertions();

    await runWithSetupModule(collectionsSupport.setupTest, runInvalidCount);
  });

  test("ignores a missing renamed collection row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(
      collectionsSupport.setupTest,
      runMissingRenamedRow,
    );
  });

  test("reports non-error load failures", async () => {
    expect.hasAssertions();

    await runWithSetupModule(
      collectionsSupport.setupTest,
      runNonErrorLoadFailure,
    );
  });

  test("deleting from an empty list reports no neighbour", async () => {
    expect.hasAssertions();

    await runWithSetupModule(collectionsSupport.setupTest, runDeleteMissingRow);
  });

  test("ignores a load that settles after unmount", async () => {
    expect.hasAssertions();

    await runWithSetupModule(collectionsSupport.setupTest, runUnmountPending);
  });
});
