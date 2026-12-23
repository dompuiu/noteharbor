import { expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type ApiTypes from "../../src/types/api";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import collectionsModule from "../../src/lib/collections";
import connectionModule from "../../src/lib/connection";
import fixturesModule from "../support/fixtures";

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
    label: string,
  ): T {
    if (element === null || element === undefined) {
      throw new Error(`missing ${label}`);
    }

    return element;
  },
  connectionError = function connectionError(
    message: string,
    reason: ApiTypes.ConnectionReason,
  ): Error & { reason: ApiTypes.ConnectionReason } {
    return Object.assign(new Error(message), { reason });
  },
  { makeCollection, makeNote } = fixturesModule,
  { CollectionsProvider, useCollections } = collectionsModule,
  { getCollections } = apiModule,
  { subscribeConnectionFailure } = connectionModule,
  CATALOG_ONLY_NOTE_ID = 7,
  UNNAMED_NOTE_ID = 12,
  LONG_CHIP_VALUE_LENGTH = 300,
  SLOW_TEST_TIMEOUT_MS = 10_000,
  note = function note(
    id: number,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      denomination: `NOTE-${id}`,
      display_order: id,
      id,
      ...overrides,
    });
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[makeCollection({ id: 1, name: "Test" })]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  // The shell's live connection state, surfaced the way App reads it.
  ConnectionProbe = function ConnectionProbe(): JSX.Element | undefined {
    const { connectionLostReason } = useCollections();
    if (connectionLostReason) {
      return <p>{`shell:${connectionLostReason}`}</p>;
    }
    return undefined;
  },
  renderTableInsideShell = function renderTableInsideShell(): ReturnType<
    typeof render
  > {
    return render(
      <CollectionsProvider>
        <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
          <NotesTable
            collection={makeCollection({ id: 1, name: "Test" })}
            collectionId={1}
            collections={[makeCollection({ id: 1, name: "Test" })]}
            collectionsError=""
            loadingCollections={false}
          />
          <ConnectionProbe />
        </MemoryRouter>
      </CollectionsProvider>,
    );
  },
  reportedConnectionFailures =
    async function reportedConnectionFailures(): Promise<
      readonly ApiTypes.ConnectionReason[]
    > {
      const reported: ApiTypes.ConnectionReason[] = [],
        unsubscribe = subscribeConnectionFailure((failure) => {
          reported.push(failure);
        });

      try {
        renderTable();

        await waitFor(() => {
          expect(screen.queryByText("Loading notes…")).not.toBeInTheDocument();
        });
      } finally {
        unsubscribe();
      }

      return reported;
    },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(getCollections).mockResolvedValue({
      collections: [makeCollection({ id: 1, name: "Test" })],
    });
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      bottom: 600,
      height: 600,
      left: 0,
      right: 1000,
      toJSON: () => ({}),
      top: 0,
      width: 1000,
      x: 0,
      y: 0,
    });
  },
  hardeningSupport = {
    CATALOG_ONLY_NOTE_ID,
    LONG_CHIP_VALUE_LENGTH,
    SLOW_TEST_TIMEOUT_MS,
    UNNAMED_NOTE_ID,
    connectionError,
    note,
    renderTable,
    renderTableInsideShell,
    reportedConnectionFailures,
    requireElement,
    setupTest,
  };

export default hardeningSupport;
