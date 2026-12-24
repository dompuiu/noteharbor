import { type JSX, useEffect } from "react";
import { act, render, screen } from "@testing-library/react";
import { expect, vi } from "vitest";
import apiModule from "../../src/lib/api";
import collectionsModule from "../../src/lib/collections";
import fixturesModule from "../support/fixtures";

// A tiny consumer that surfaces the context controls so tests can drive them
// And read back the state the provider hands out.
type CollectionsContext = ReturnType<typeof useCollections> & {
  readonly setDefaultCollection?: unknown;
};

interface CollectionsProbeProperties {
  readonly collections: CollectionsContext["collections"];
}

interface StatusProbeProperties {
  readonly collectionsErrorReason: string;
  readonly connectionLostReason: string;
  readonly pendingName: string;
}

const contextState: { current: CollectionsContext | undefined } = {
    current: undefined,
  },
  { CollectionsProvider, useCollections } = collectionsModule,
  { createCollection, getCollections } = apiModule,
  { makeCollection } = fixturesModule,
  LANDED_NOTE_COUNT = 5,
  UNKNOWN_COLLECTION_ID = 99,
  CollectionsProbe = function CollectionsProbe({
    collections,
  }: CollectionsProbeProperties): JSX.Element {
    return (
      <>
        <output data-testid="names">
          {collections.map((collection) => collection.name).join(",")}
        </output>
        <output data-testid="counts">
          {collections
            .map(
              (collection) =>
                `${collection.id}:${(collection.note_count as number | undefined) ?? ""}`,
            )
            .join(",")}
        </output>
      </>
    );
  },
  StatusProbe = function StatusProbe(
    properties: StatusProbeProperties,
  ): JSX.Element {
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
    useEffect(() => {
      contextState.current = value;
    });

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
  },
  collectionsSupport = {
    LANDED_NOTE_COUNT,
    UNKNOWN_COLLECTION_ID,
    beginAndUpdatePendingDraft,
    doesDiscardPendingCollection,
    renderProvider,
    renderProviderAndWait,
    requireContext,
    setupTest,
  };

export default collectionsSupport;
