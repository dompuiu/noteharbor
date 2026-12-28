import { expect, vi } from "vitest";
import { render, screen } from "@solidjs/testing-library";
import type { JSX } from "@solidjs/web";
import apiModule from "../../src/lib/api";
import collectionsModule from "../../src/lib/collections";
import fixturesModule from "./fixtures";
import solidHarness from "./solid-harness";

type CollectionsContext = ReturnType<
  typeof collectionsModule.useCollections
> & {
  readonly setDefaultCollection?: unknown;
};

const contextState: { current: CollectionsContext | undefined } = {
    current: undefined,
  },
  { CollectionsProvider, useCollections } = collectionsModule,
  { createCollection, getCollections } = apiModule,
  { makeCollection } = fixturesModule,
  { resolveStagedWrites } = solidHarness,
  LANDED_NOTE_COUNT = 5,
  UNKNOWN_COLLECTION_ID = 99,
  // eslint-disable-next-line max-lines-per-function -- Renders collection names and counts for assertions.
  CollectionsProbe = function CollectionsProbe(properties: {
    readonly collections: CollectionsContext["collections"];
  }): JSX.Element {
    return (
      <>
        <output data-testid="names">
          {properties.collections
            .map((collection) => collection.name)
            .join(",")}
        </output>
        <output data-testid="counts">
          {properties.collections
            .map(
              (collection) =>
                `${collection.id}:${(collection.note_count as number | undefined) ?? ""}`,
            )
            .join(",")}
        </output>
      </>
    );
  },
  StatusProbe = function StatusProbe(properties: {
    readonly collectionsErrorReason: string;
    readonly connectionLostReason: string;
    readonly pendingName: string;
  }): JSX.Element {
    return (
      <>
        <output data-testid="pending">{properties.pendingName}</output>
        <output data-testid="reason">
          {properties.collectionsErrorReason}
        </output>
        <output data-testid="connection">
          {properties.connectionLostReason}
        </output>
      </>
    );
  },
  Probe = function Probe(): JSX.Element {
    const value = useCollections();
    contextState.current = value;

    return (
      <>
        <CollectionsProbe collections={value.collections} />
        <StatusProbe
          collectionsErrorReason={value.collectionsErrorReason ?? ""}
          connectionLostReason={value.connectionLostReason ?? ""}
          pendingName={value.pendingCollection?.name ?? ""}
        />
      </>
    );
  },
  renderProvider = function renderProvider(): ReturnType<typeof render> {
    return render(() => {
      const provider = (
        <CollectionsProvider>
          <Probe />
        </CollectionsProvider>
      );
      return provider;
    });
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
      const isDiscarded = requireContext().discardPendingCollection();
      return isDiscarded;
    },
  beginAndUpdatePendingDraft = function beginAndUpdatePendingDraft(): void {
    requireContext().beginPendingCollection();
    solidHarness.flushStagedWrites();

    expect(screen.getByTestId("pending")).toHaveTextContent("Collection");

    requireContext().updatePendingCollectionName("Winter");
    solidHarness.flushStagedWrites();

    expect(screen.getByTestId("pending")).toHaveTextContent("Winter");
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
  },
  collectionsSupport = {
    LANDED_NOTE_COUNT,
    UNKNOWN_COLLECTION_ID,
    beginAndUpdatePendingDraft,
    doesDiscardPendingCollection,
    renderProvider,
    renderProviderAndWait,
    requireContext,
    resolveStagedWrites,
    setupTest,
  };

export default collectionsSupport;
