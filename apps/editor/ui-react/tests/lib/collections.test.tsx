import { type JSX, useEffect } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import collectionsModule from "../../src/lib/collections";
import connectionModule from "../../src/lib/connection";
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

// A tiny consumer that surfaces the context controls so tests can drive them
// And read back the state the provider hands out.
type CollectionsContext = ReturnType<typeof useCollections> & {
  readonly setDefaultCollection?: unknown;
};

const contextState: { current: CollectionsContext | undefined } = {
    current: undefined,
  },
  { CollectionsProvider, useCollections } = collectionsModule,
  { createCollection, deleteCollection, getCollections, renameCollection } =
    apiModule,
  { makeCollection } = fixturesModule,
  { reportConnectionFailure } = connectionModule,
  LANDED_NOTE_COUNT = 5,
  UNKNOWN_COLLECTION_ID = 99,
  Probe = function Probe(): JSX.Element {
    const value = useCollections();
    useEffect(() => {
      contextState.current = value;
    });
    return (
      <>
        <output data-testid="names">
          {value.collections.map((collection) => collection.name).join(",")}
        </output>
        <output data-testid="counts">
          {value.collections
            .map(
              (collection) =>
                `${collection.id}:${(collection.note_count as number | undefined) ?? ""}`,
            )
            .join(",")}
        </output>
        <output data-testid="pending">
          {value.pendingCollection?.name ?? ""}
        </output>
        <output data-testid="reason">
          {value.collectionsErrorReason ?? ""}
        </output>
        <output data-testid="connection">
          {value.connectionLostReason ?? ""}
        </output>
      </>
    );
  },
  renderProvider = function renderProvider(): ReturnType<typeof render> {
    return render(
      <CollectionsProvider>
        <Probe />
      </CollectionsProvider>,
    );
  },
  renderProviderAndWait =
    async function renderProviderAndWait(): Promise<void> {
      renderProvider();
      await screen.findByText("Default,Archive");
    },
  requireContext = function requireContext(): CollectionsContext {
    if (!contextState.current) {
      throw new Error("Collections context is not mounted");
    }

    return contextState.current;
  },
  doesDiscardPendingCollection =
    function doesDiscardPendingCollection(): boolean {
      let isDiscarded = false;
      act(() => {
        isDiscarded = requireContext().discardPendingCollection();
      });
      return isDiscarded;
    },
  beginAndUpdatePendingDraft = function beginAndUpdatePendingDraft(): void {
    act(() => {
      requireContext().beginPendingCollection();
    });

    expect(screen.getByTestId("pending")).toHaveTextContent("Collection");

    act(() => {
      requireContext().updatePendingCollectionName("Winter");
    });

    expect(screen.getByTestId("pending")).toHaveTextContent("Winter");
    // Nothing POSTs while the draft name changes.
    expect(createCollection).not.toHaveBeenCalled();
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(getCollections).mockResolvedValue({
      collections: [
        makeCollection({ id: 1, name: "Default", note_count: undefined }),
        makeCollection({ id: 2, name: "Archive", note_count: undefined }),
      ],
    });
  };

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
      renderProvider();
      await screen.findByText("Default,Archive");

      const loadsBefore = vi.mocked(getCollections).mock.calls.length,
        captured: {
          result?: Awaited<ReturnType<CollectionsContext["deleteCollection"]>>;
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

describe("collections provider pending draft", () => {
  test("stages blank, follows the typed name, and discards once", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await renderProviderAndWait();
      beginAndUpdatePendingDraft();

      const isDiscarded = doesDiscardPendingCollection();

      expect(isDiscarded).toBe(true);
      expect(screen.getByTestId("pending")).toHaveTextContent("");

      // Only the call that dropped the row reports a discard; a stale second
      // Call (a Save and the route change landing together) stays quiet.
      {
        const isStaleDiscard = doesDiscardPendingCollection();

        expect(isStaleDiscard).toBe(false);
      }
    });
  });
});

describe("collections provider connection reason", () => {
  test("records why a failed load failed so the shell can report it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const error = Object.assign(new Error("Request failed."), {
        reason: "database",
      });
      vi.mocked(getCollections).mockRejectedValue(error);

      renderProvider();

      await waitFor(() => {
        expect(screen.getByTestId("reason")).toHaveTextContent("database");
      });

      expect(screen.getByTestId("connection")).toHaveTextContent("database");
      expect(screen.getByTestId("names")).toHaveTextContent("");
    });
  });

  test("clears the reason once a load succeeds", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const error = Object.assign(new Error("Request failed."), {
        reason: "server",
      });
      vi.mocked(getCollections).mockRejectedValueOnce(error);

      renderProvider();

      await waitFor(() => {
        expect(screen.getByTestId("reason")).toHaveTextContent("server");
      });

      await act(async () => {
        await requireContext().refreshCollections();
      });

      expect(screen.getByTestId("reason")).toHaveTextContent("");
      expect(screen.getByTestId("names")).toHaveTextContent("Default,Archive");
    });
  });
});

describe("collections provider live connection state", () => {
  test("picks up a connection failure reported by any request after boot", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderProvider();
      await screen.findByText("Default,Archive");

      act(() => {
        reportConnectionFailure("server");
      });

      expect(screen.getByTestId("connection")).toHaveTextContent("server");
    });
  });

  test("keeps a database outage apart from a server outage", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderProvider();
      await screen.findByText("Default,Archive");

      act(() => {
        reportConnectionFailure("database");
      });

      expect(screen.getByTestId("connection")).toHaveTextContent("database");
    });
  });

  test("ignores a generic failure that belongs to one screen", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderProvider();
      await screen.findByText("Default,Archive");

      act(() => {
        reportConnectionFailure("generic");
      });

      expect(screen.getByTestId("connection")).toHaveTextContent("");
    });
  });

  test("a successful refresh clears the reported failure", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderProvider();
      await screen.findByText("Default,Archive");

      act(() => {
        reportConnectionFailure("server");
      });

      await act(async () => {
        await requireContext().refreshCollections();
      });

      expect(screen.getByTestId("connection")).toHaveTextContent("");
    });
  });
});
