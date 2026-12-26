import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import CollectionScreen from "../../src/components/collection-screen";
import type { JSX } from "react";
import type { UserEvent } from "@testing-library/user-event";
import collectionsModule from "../../src/lib/collections";
import confirmDialogModule from "../../src/components/confirm-dialog";
import fixturesModule from "../support/fixtures";
import routesModule from "../../src/lib/routes";
import toastModule from "../../src/components/toast";
import { vi } from "vitest";

const { CATALOG_ROUTES } = routesModule,
  { ToastProvider } = toastModule,
  { makeCollection } = fixturesModule,
  { useCollections } = collectionsModule,
  { useConfirmation } = confirmDialogModule,
  TestRoutes = function TestRoutes(): JSX.Element {
    return (
      <Routes>
        {/* Deleting the last collection lands here; the app's home redirect
          owns the real screen. */}
        <Route element={<></>} path="/catalog/collections" />
        <Route
          element={<CollectionScreen mode="view" />}
          path="/catalog/collections/:id/view"
        />
        <Route
          element={<CollectionScreen mode="edit" />}
          path="/catalog/collections/:id/edit"
        />
      </Routes>
    );
  },
  UPDATED_NOTE_COUNT = 4,
  UNKNOWN_COLLECTION_ID = 99,
  collectionHandlers = function collectionHandlers(): CollectionHandlers {
    return {
      beginPendingCollection: vi.fn<() => void>(),
      createCollection: vi.fn(),
      deleteCollection: vi.fn(),
      discardPendingCollection: vi.fn(),
      markDisconnected: vi.fn<(reason: unknown) => void>(),
      refreshCollections: vi.fn<() => Promise<void>>().mockResolvedValue(),
      renameCollection: vi.fn(),
      reorderCollections: vi.fn().mockResolvedValue([]),
      setCollectionNoteCount:
        vi.fn<(collectionId: number, count: number) => void>(),
      updatePendingCollectionName: vi.fn<(name: string) => void>(),
    };
  },
  collectionState = function collectionState(): CollectionState {
    return {
      collections: [
        makeCollection({ id: 1, name: "Default", note_count: 3 }),
        makeCollection({ id: 2, name: "Archive", note_count: 0 }),
      ],
      collectionsError: "",
      collectionsErrorReason: undefined,
      connectionLostReason: undefined,
      loadingCollections: false,
      pendingCollection: undefined,
    };
  },
  collectionsContext = function collectionsContext(
    overrides: Readonly<Partial<CollectionsContextValue>> = {},
  ): CollectionsContextValue {
    return {
      ...collectionHandlers(),
      ...collectionState(),
      ...overrides,
    };
  },
  confirmControls = function confirmControls(
    overrides: Readonly<Partial<ConfirmationApi>> = {},
  ): ConfirmationApi {
    return {
      confirm: vi.fn().mockResolvedValue(false),
      dialog: undefined,
      isOpen: false,
      ...overrides,
    };
  },
  PathnameProbe = function PathnameProbe(): JSX.Element {
    const { pathname } = useLocation();
    return <output data-testid="pathname">{pathname}</output>;
  },
  renderAt = function renderAt(path: string): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <PathnameProbe />
        <ToastProvider>
          <TestRoutes />
        </ToastProvider>
      </MemoryRouter>,
    );
  },
  renderView = function renderView(
    id: number | string,
  ): ReturnType<typeof render> {
    return renderAt(CATALOG_ROUTES.collection(id));
  },
  renderEdit = function renderEdit(
    id: number | string,
  ): ReturnType<typeof render> {
    return renderAt(CATALOG_ROUTES.collectionEdit(id));
  },
  typeCollectionName = async function typeCollectionName(
    user: UserEvent,
    value: string,
  ): Promise<void> {
    const input = screen.getByRole("textbox", { name: "Collection name" });
    await user.clear(input);
    await user.type(input, value);
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(useCollections).mockReturnValue(collectionsContext());
    vi.mocked(useConfirmation).mockReturnValue(confirmControls());
  },
  collectionScreenSupport = {
    UNKNOWN_COLLECTION_ID,
    UPDATED_NOTE_COUNT,
    collectionsContext,
    confirmControls,
    renderEdit,
    renderView,
    setupTest,
    typeCollectionName,
  };

type CollectionsContextValue = ReturnType<typeof useCollections>;
type ConfirmationApi = ReturnType<typeof useConfirmation>;
type CollectionHandlers = Pick<
  CollectionsContextValue,
  | "beginPendingCollection"
  | "createCollection"
  | "deleteCollection"
  | "discardPendingCollection"
  | "markDisconnected"
  | "refreshCollections"
  | "renameCollection"
  | "reorderCollections"
  | "setCollectionNoteCount"
  | "updatePendingCollectionName"
>;
type CollectionState = Pick<
  CollectionsContextValue,
  | "collections"
  | "collectionsError"
  | "collectionsErrorReason"
  | "connectionLostReason"
  | "loadingCollections"
  | "pendingCollection"
>;

export default collectionScreenSupport;
