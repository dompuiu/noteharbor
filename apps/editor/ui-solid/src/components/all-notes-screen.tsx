/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/no-unused-vars, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- All notes screen composes data, route, persisted view state, table and overlays for one screen. */
import { Show, createMemo, createSignal, onSettled, untrack } from "solid-js";
import AddNoteButton from "./add-note-button";
import type DomainTypes from "../types/domain";
import type { JSX } from "@solidjs/web";
import MoveNotesDialog from "./move-notes-dialog";
import NoteEditForm from "./note-edit-form";
import Slideshow from "./slideshow";
import NotesTableView from "./notes-table-view";
import SelectField from "./select-field";
import TableCard from "./table-card";
import type { TableFilterBarHandle } from "./table-filter-bar";
import type TableViewTypes from "../types/table-view";
import allNotesColumnsModule from "../lib/all-notes-columns";
import allNotesRouteModule from "../lib/all-notes-route";
import allNotesScreenModel from "../lib/all-notes-screen-model";
import apiModule from "../lib/api";
import collectTags from "../lib/tag-names";
import collectionsModule from "../lib/collections";
import confirmDialogModule from "./confirm-dialog";
import copyNoteDetailsModule from "../lib/copy-note-details";
import editableElementModule from "../lib/editable-element";
import errorMessage from "../lib/error-message";
import noteDeletionConfirmModule from "../lib/table-note-deletion-confirm";
import noteViewModule from "../lib/note-view";
import routesModule from "../lib/routes";
import tableColumnsModule from "../lib/table-columns";
import tableLoadBodiesModule from "./table-load-bodies";
import toastModule from "./toast";
import useAllNotesData from "../lib/use-all-notes-data";
import allNotesSlideshowStateModule from "../lib/use-all-notes-slideshow-state";
import useAllNotesKeyboard from "../lib/use-all-notes-keyboard";
import useAllNotesTableEffects from "../lib/use-all-notes-table-effects";
import { useLocation } from "@solidjs/router";
import useNotesTable from "../lib/use-notes-table";
import useTableRowHandlers from "../lib/use-table-row-handlers";
import useTableViewState from "../lib/use-table-view-state";

interface CollectionCountsScope {
  readonly collections: readonly DomainTypes.Collection[];
  readonly setCollectionNoteCount: (
    collectionId: number,
    noteCount: number,
  ) => void;
}

interface UpdateMovedCollectionCountsOptions {
  readonly destinationCollectionId: number;
  readonly movedCount: number;
  readonly moving: { readonly collectionId: number };
  readonly scope: CollectionCountsScope;
}

interface AllNotesRowsProperties {
  readonly allNotes: readonly DomainTypes.Note[];
  readonly canResetView: boolean;
  readonly collectionCount: number;
  readonly collectionName: string | undefined;
  readonly collectionOptions: readonly {
    readonly label: string;
    readonly value: string;
  }[];
  readonly columns: readonly DomainTypes.TableColumn[];
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly editorOverlayOpen: boolean;
  readonly hasActiveFilters: boolean;
  readonly hideableColumns: readonly DomainTypes.TableColumn[];
  readonly lastVisibleDataColumnKey: string | undefined;
  readonly notes: readonly DomainTypes.Note[];
  readonly onAddNote: () => void;
  readonly onApplyTagFilter: (
    tagName: string,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly onClearFilters: () => void;
  readonly onCollectionChange: (value: string) => void;
  readonly onConditionsChange: (
    updater: TableViewTypes.ConditionsUpdater,
  ) => void;
  readonly onCopyNote: (note: DomainTypes.Note) => void;
  readonly onDeleteNote: (noteId: number) => void;
  readonly onEditNote: (noteId: number) => void;
  readonly onMoveNote: (noteId: number) => void;
  readonly onOpenNote: (note: DomainTypes.Note) => void;
  readonly onResetView: () => void;
  readonly onSearchAll: () => void;
  readonly onSort: (key: string) => void;
  readonly onToggleColumn: (key: string) => void;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly selectedCollectionId: number | undefined;
  readonly showToolbar: boolean;
  readonly slideshowActive: boolean;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly tagNames: readonly string[];
  readonly totalCount: number;
  readonly visibleColumnKeys: readonly string[];
}

class NullableReference<Value> implements LockedReferenceObject<Value | null> {
  declare public current: Value | null;
}

const { CATALOG_ROUTES } = routesModule,
  { deleteNote } = apiModule,
  { isEditableElement } = editableElementModule,
  { useCollections } = collectionsModule,
  { useConfirmation } = confirmDialogModule,
  { useToastHost } = toastModule,
  { copyNoteDetails } = copyNoteDetailsModule,
  { singleDeleteConfirmationOptions } = noteDeletionConfirmModule,
  { TableLoadErrorBody, TableLoadingBody } = tableLoadBodiesModule,
  {
    allNotesColumns,
    allNotesDefaultSortKey,
    hideableAllNotesColumnKeys,
    hideableAllNotesColumns,
  } = allNotesColumnsModule,
  { applyNoteView } = noteViewModule,
  { columnsVisibleIn, searchColumnsFor } = tableColumnsModule,
  { allNotesScreenStorageKey, allNotesSummary, countsFor } =
    allNotesScreenModel,
  emptySelectedIds: ReadonlySet<number> = new Set<number>(),
  noop = function noop(): void {
    // Row actions that belong to the editor or Table screen stay inert here.
  },
  filterEmptyMessage = function filterEmptyMessage(
    collectionName: string | undefined,
  ): string {
    if (collectionName !== undefined && collectionName.length > 0) {
      return `No notes in ${collectionName} match every filter in this view.`;
    }
    return "No note matches every filter in this view.";
  },
  isOverlayEscapeTarget = function isOverlayEscapeTarget(
    target: EventTarget | null,
  ): boolean {
    return (
      target instanceof Element &&
      target.closest(
        "[role='dialog'], [role='menu'], [role='listbox'], .select-dropdown, .scrape-conflict-overlay",
      ) !== null
    );
  },
  doesBlurEditableEscapeTarget = function doesBlurEditableEscapeTarget(
    target: EventTarget | null,
  ): boolean {
    if (!(target instanceof HTMLElement) || !isEditableElement(target)) {
      return false;
    }
    target.blur();
    return true;
  },
  updateMovedCollectionCounts = function updateMovedCollectionCounts(
    options: UpdateMovedCollectionCountsOptions,
  ): void {
    const { scope } = options,
      source = scope.collections.find(
        (entry) => entry.id === options.moving.collectionId,
      ),
      destination = scope.collections.find(
        (entry) => entry.id === options.destinationCollectionId,
      );
    if (source) {
      scope.setCollectionNoteCount(
        source.id,
        Math.max(0, source.note_count - options.movedCount),
      );
    }
    if (destination) {
      scope.setCollectionNoteCount(
        destination.id,
        destination.note_count + options.movedCount,
      );
    }
  },
  withSort = function withSort(
    state: DomainTypes.VisibleTableState,
    sort: {
      readonly sortDirection: DomainTypes.SortDirection;
      readonly sortKey: string | undefined;
    },
  ): DomainTypes.VisibleTableState {
    return {
      ...state,
      sortDirection: sort.sortDirection,
      sortKey: sort.sortKey,
    };
  },
  withColumns = function withColumns(
    state: DomainTypes.VisibleTableState,
    visibleColumnKeys: readonly string[],
  ): DomainTypes.VisibleTableState {
    return { ...state, visibleColumnKeys };
  },
  discardChangesOptions = {
    body: "Your changes will be lost.",
    cancelLabel: "Keep editing",
    confirmLabel: "Discard",
    title: "Discard changes?",
  } as const,
  AllNotesEmptyContent = function AllNotesEmptyContent(properties: {
    readonly collectionName: string | undefined;
    readonly emptyLibrary: boolean;
    readonly onClearFilters: () => void;
  }): JSX.Element {
    return (
      <Show
        when={!properties.emptyLibrary}
        fallback={
          <div class="table-empty-state">
            <p class="table-empty-title">No notes yet</p>
            <p class="table-empty-hint">
              Notes live inside collections. Import a collection or add a note
              to get started.
            </p>
            <div class="table-empty-actions">
              <a class="button" href={CATALOG_ROUTES.collections}>
                Go to collections
              </a>
              <a class="button" href={CATALOG_ROUTES.importExport}>
                Import / Export
              </a>
            </div>
          </div>
        }
      >
        <div class="table-empty-state">
          <p class="table-empty-title">No notes match these filters.</p>
          <p class="table-empty-hint">
            {filterEmptyMessage(properties.collectionName)}
          </p>
          <button
            class="button"
            onClick={(): void => {
              properties.onClearFilters();
            }}
            type="button"
          >
            Clear filters
          </button>
        </div>
      </Show>
    );
  },
  AllNotesLoadState = function AllNotesLoadState(properties: {
    readonly error: string;
    readonly onRetry: () => void;
  }): JSX.Element {
    return (
      <Show when={properties.error}>
        <TableCard cardClassName="table-load-error">
          <TableLoadErrorBody
            error={properties.error}
            errorTitle="Couldn’t load notes."
            onRetry={properties.onRetry}
          />
        </TableCard>
      </Show>
    );
  },
  AllNotesLoadingState = function AllNotesLoadingState(): JSX.Element {
    return (
      <TableCard cardClassName="table-loading">
        <TableLoadingBody detail="Reading every collection on this device." />
      </TableCard>
    );
  },
  AllNotesRail = function AllNotesRail(properties: {
    readonly collectionCount: number;
    readonly collectionOptions: readonly {
      readonly label: string;
      readonly value: string;
    }[];
    readonly onAddNote: () => void;
    readonly onCollectionChange: (value: string) => void;
    readonly selectedCollectionId: number | undefined;
  }): JSX.Element {
    const handleChange = function handleChange(value: string | number): void {
      properties.onCollectionChange(String(value));
    };
    return (
      <>
        <AddNoteButton
          disabled={properties.collectionCount === 0}
          onClick={properties.onAddNote}
          shortcut="a"
        />
        <SelectField
          ariaLabel="Collection"
          onChange={handleChange}
          options={properties.collectionOptions}
          value={properties.selectedCollectionId ?? ""}
          wrapperClassName="all-notes-collection-picker"
        />
      </>
    );
  },
  AllNotesTable = function AllNotesTable(
    properties: AllNotesRowsProperties,
  ): JSX.Element {
    const [showShortcutsHelp, setShowShortcutsHelp] = createSignal(false),
      filterBarReference: LockedReferenceObject<TableFilterBarHandle | null> =
        new NullableReference<TableFilterBarHandle>(),
      focusAnchorReference: LockedReferenceObject<LockedHTMLElement | null> =
        new NullableReference<LockedHTMLElement>(),
      shellReference: LockedReferenceObject<LockedHTMLDivElement | null> =
        new NullableReference<LockedHTMLDivElement>(),
      selectAllReference: LockedReferenceObject<LockedHTMLInputElement | null> =
        new NullableReference<LockedHTMLInputElement>(),
      dragStateReference: LockedReferenceObject<TableViewTypes.DragState> = {
        current: { draggedNoteId: undefined, dropTarget: undefined },
      },
      lastRowFocusNoteIdReference: LockedReferenceObject<number | undefined> = {
        current: undefined,
      },
      mouseFocusSuppressReference: LockedReferenceObject<boolean> = {
        current: false,
      },
      previousSlideshowActiveReference: LockedReferenceObject<boolean> = {
        current: untrack((): boolean => properties.slideshowActive),
      },
      table = useNotesTable({
        allRows: () => properties.allNotes,
        columns: () => properties.columns,
        conditions: () => properties.conditions,
        hasActiveFilters: () => properties.hasActiveFilters,
        onFocusAnchor: (): void => {
          focusAnchorReference.current?.focus({ preventScroll: true });
        },
        onSearchAll: (): void => {
          properties.onSearchAll();
        },
        resetKey: undefined,
        rows: () => properties.notes,
        searchColumns: () => properties.searchColumns,
      }),
      openNoteById = function openNoteById(noteId: number): void {
        const note = properties.notes.find((entry) => entry.id === noteId);
        if (!note) {
          return;
        }
        table.cursor.markActiveNote(note.id);
        properties.onOpenNote(note);
      },
      { rowActionsMenuMapRef, rowHandlers } = useTableRowHandlers({
        applyTagFilter: (tagName, options): void => {
          properties.onApplyTagFilter(tagName, options);
        },
        copyNote: (note): void => {
          properties.onCopyNote(note);
        },
        cursor: table.cursor,
        deleteNote: (noteId): void => {
          properties.onDeleteNote(noteId);
        },
        editNote: (noteId): void => {
          properties.onEditNote(noteId);
        },
        focusedRowIdRef: table.cursor.focusedRowIdRef,
        hideThumbPreview: noop,
        insertNoteAfter: noop,
        lastRowFocusNoteIdRef: lastRowFocusNoteIdReference,
        mouseFocusSuppressRef: mouseFocusSuppressReference,
        moveNote: (noteId): void => {
          properties.onMoveNote(noteId);
        },
        openNote: openNoteById,
        reorderNote: noop,
        showThumbPreview: noop,
        toggleNote: noop,
      }),
      effectiveSortKey = (): string =>
        properties.sortKey ?? allNotesDefaultSortKey,
      summary = function summary(): string {
        return allNotesSummary({
          collectionCount: properties.collectionCount,
          findStatus: table.find.status(),
          noteCount: properties.notes.length,
          sortDirection: properties.sortDirection,
          sortKey: properties.sortKey,
          totalCount: properties.totalCount,
        });
      },
      isEmptyView = (): boolean => properties.notes.length === 0;

    useAllNotesTableEffects.useAllNotesStaleCursor({
      conditions: () => properties.conditions,
      cursor: table.cursor,
      sortDirection: () => properties.sortDirection,
      sortKey: () => properties.sortKey,
      visibleColumnKeys: () => properties.visibleColumnKeys,
    });
    useAllNotesTableEffects.useAllNotesDocumentFocus(table.cursor);
    useAllNotesTableEffects.useAllNotesSlideshowRestore({
      cursor: table.cursor,
      notes: () => properties.notes,
      previousSlideshowActiveRef: previousSlideshowActiveReference,
      slideshowActive: () => properties.slideshowActive,
    });
    useAllNotesKeyboard({
      allowCreateNote: (): boolean => properties.collectionCount > 0,
      columnPan: table.columnPan,
      copyNote: (note): void => {
        properties.onCopyNote(note);
      },
      cursor: table.cursor,
      deleteNote: (noteId): void => {
        properties.onDeleteNote(noteId);
      },
      editNote: (noteId): void => {
        properties.onEditNote(noteId);
      },
      editorOverlayOpen: (): boolean => properties.editorOverlayOpen,
      filterBarRef: filterBarReference,
      find: table.find,
      focusedRowIdRef: table.cursor.focusedRowIdRef,
      hasActiveFilters: () => properties.hasActiveFilters,
      onClearFilters: (): void => {
        properties.onClearFilters();
      },
      openCreateNote: (): void => {
        properties.onAddNote();
      },
      orderedNotes: () => properties.notes,
      rowActionsMenuMapRef,
      setShowShortcutsHelp: (isOpen: boolean): void => {
        setShowShortcutsHelp(isOpen);
      },
      showShortcutsHelp,
      slideshowActive: () => properties.slideshowActive,
      tableFocusAnchorRef: focusAnchorReference,
    });

    return (
      <NotesTableView
        ariaLabel="All notes table"
        canInsert={false}
        canMove={properties.collectionCount > 1}
        canReorder={false}
        canResetView={properties.canResetView}
        columns={properties.columns}
        conditions={properties.conditions}
        dragStateRef={dragStateReference}
        emptyContent={
          <AllNotesEmptyContent
            collectionName={properties.collectionName}
            emptyLibrary={properties.totalCount === 0}
            onClearFilters={properties.onClearFilters}
          />
        }
        emptyView={isEmptyView()}
        filterBarHandleRef={filterBarReference}
        focusAnchorRef={focusAnchorReference}
        footerHint={undefined}
        footerStatus={
          <Show when={table.find.status()}>
            <span class="table-footer-find">{table.find.status()}</span>
          </Show>
        }
        footerSummary={summary()}
        handlers={rowHandlers}
        hideableColumns={hideableAllNotesColumns}
        lastVisibleDataColumnKey={properties.lastVisibleDataColumnKey}
        loading={false}
        notes={properties.notes}
        onCloseShortcuts={(): void => {
          setShowShortcutsHelp(false);
        }}
        onConditionsChange={properties.onConditionsChange}
        onFirstRow={table.cursor.focusFirstRow}
        onResetView={properties.onResetView}
        onReorder={noop}
        onToggleColumn={properties.onToggleColumn}
        railStart={
          <AllNotesRail
            collectionCount={properties.collectionCount}
            collectionOptions={properties.collectionOptions}
            onAddNote={properties.onAddNote}
            onCollectionChange={properties.onCollectionChange}
            selectedCollectionId={properties.selectedCollectionId}
          />
        }
        reorderRail={false}
        resetTitle="Clears the collection scope, filters and sort — keeps your columns"
        rowsPending={false}
        searchColumns={properties.searchColumns}
        selectAllRef={selectAllReference}
        selectedIdSet={emptySelectedIds}
        shellRef={shellReference}
        showShortcutsHelp={showShortcutsHelp()}
        showToolbar={properties.showToolbar}
        sortDirection={properties.sortDirection}
        sortKey={effectiveSortKey()}
        table={table}
        tagNames={properties.tagNames}
        toggleAllVisible={noop}
        toggleSort={properties.onSort}
        visibleColumnKeys={properties.visibleColumnKeys}
      />
    );
  },
  AllNotesScreen = function AllNotesScreen(): JSX.Element {
    type SavedSort =
      ReturnType<typeof allNotesRouteModule.useAllNotesRoute> extends never
        ? never
        : {
            readonly sortDirection: DomainTypes.SortDirection;
            readonly sortKey: string | undefined;
          };

    const collections = useCollections(),
      confirmation = useConfirmation(),
      location = useLocation(),
      toast = useToastHost(),
      notesData = useAllNotesData({
        collections: () => collections.collections,
        collectionsError: () => collections.collectionsError,
        loadingCollections: () => collections.loadingCollections,
      }),
      tableState = useTableViewState({
        key: () => allNotesScreenStorageKey,
        load: () => allNotesColumnsModule.loadAllNotesTableState(),
        save: (_key, state) => {
          allNotesColumnsModule.saveAllNotesTableState(state);
        },
      }),
      readSavedSort = function readSavedSort(): {
        readonly sortDirection: DomainTypes.SortDirection;
        readonly sortKey: string | undefined;
      } {
        return {
          sortDirection: tableState.state().sortDirection,
          sortKey: tableState.state().sortKey,
        };
      },
      setSavedSort = function setSavedSort(sort: SavedSort): void {
        tableState.setState((current) => withSort(current, sort));
      },
      route = allNotesRouteModule.useAllNotesRoute({
        savedSort: readSavedSort,
        setSavedSort,
      }),
      [creatingNote, setCreatingNote] = createSignal(false),
      [editingNote, setEditingNote] = createSignal<
        { readonly collectionId: number; readonly id: number } | undefined
      >(),
      [movingNote, setMovingNote] = createSignal<
        { readonly collectionId: number; readonly noteId: number } | undefined
      >(),
      movingNoteIds = createMemo((): readonly number[] => {
        const moving = movingNote();
        if (!moving) {
          return [];
        }
        return [moving.noteId];
      }),
      editorDirtyReference: LockedReferenceObject<boolean> = { current: false },
      imagePreviewOpenReference: LockedReferenceObject<boolean> = {
        current: false,
      },
      isConfirmOpen = (): boolean => confirmation.isOpen,
      selectedCollectionMemo = function selectedCollectionMemo():
        | DomainTypes.Collection
        | undefined {
        return collections.collections.find(
          (entry) => entry.id === route.rawCollection(),
        );
      },
      selectedCollection = createMemo(selectedCollectionMemo),
      selectedCollectionId = (): number | undefined => {
        const entry = selectedCollection();
        return entry?.id;
      },
      visibleColumnKeys = (): readonly string[] =>
        tableState.state().visibleColumnKeys,
      visibleColumns = createMemo(() =>
        columnsVisibleIn(allNotesColumns, visibleColumnKeys()),
      ),
      searchColumns = createMemo(() => searchColumnsFor(visibleColumnKeys())),
      conditions = (): readonly DomainTypes.FilterCondition[] =>
        route.conditions(),
      hasActiveFilters = (): boolean =>
        selectedCollectionId() !== undefined || conditions().length > 0,
      visibleNotesMemo =
        function visibleNotesMemo(): readonly DomainTypes.Note[] {
          return applyNoteView(notesData.notes(), {
            collectionId: selectedCollectionId(),
            collectionSortKey: allNotesDefaultSortKey,
            conditions: conditions(),
            searchColumns: searchColumns(),
            sortDirection: route.sortDirection(),
            sortKey: route.sortKey(),
          });
        },
      visibleNotes = createMemo(visibleNotesMemo),
      countsMemo = function countsMemo(): ReturnType<typeof countsFor> {
        return countsFor({
          collections: collections.collections,
          notes: notesData.notes(),
          shownCount: visibleNotes().length,
        });
      },
      counts = createMemo(countsMemo),
      subtitle = (): string =>
        `${counts().countText(hasActiveFilters())} ${counts().scopeText}`,
      displayError = (): string =>
        collections.collectionsError || notesData.loadError(),
      isLoading = (): boolean =>
        collections.loadingCollections || notesData.loading(),
      tagNames = createMemo(() => collectTags(notesData.notes())),
      lastVisibleDataColumnKey = createMemo(() =>
        allNotesColumnsModule.lastVisibleDataColumnKey(visibleColumnKeys()),
      ),
      slideshowIndex = createMemo(() =>
        visibleNotes().findIndex((note) => note.id === route.slideshowNoteId()),
      ),
      slideshowData = allNotesSlideshowStateModule.useAllNotesSlideshow({
        get closeLocation(): {
          readonly hash: string;
          readonly pathname: string;
          readonly search: string;
        } {
          return {
            hash: location.hash,
            pathname: location.pathname,
            search: location.search,
          };
        },
        get loading(): boolean {
          return isLoading();
        },
        onMissingNote: (missingLocation): void => {
          route.handleCloseSlideshow(missingLocation);
        },
        get resetKey(): unknown {
          const collectionIds = collections.collections
            .map((entry) => entry.id)
            .join(",");
          return `${String(notesData.reloadToken())}:${collectionIds}`;
        },
        rowsPending: false,
        get slideshowActive(): boolean {
          return route.slideshowActive();
        },
        get slideshowIndex(): number {
          return slideshowIndex();
        },
        get visibleNotes(): readonly DomainTypes.Note[] {
          return visibleNotes();
        },
      }),
      isSlideshowOpen = (): boolean => slideshowData.slideshowOpen,
      closeEditNote = function closeEditNote(): void {
        imagePreviewOpenReference.current = false;
        setEditingNote(undefined);
      },
      guardEditNoteExit = function guardEditNoteExit(): void {
        if (isConfirmOpen()) {
          return;
        }
        if (!editorDirtyReference.current) {
          closeEditNote();
          return;
        }
        void confirmation.confirm(discardChangesOptions).then((confirmed) => {
          if (confirmed) {
            closeEditNote();
          }
        });
      },
      handleAddNote = function handleAddNote(): void {
        imagePreviewOpenReference.current = false;
        setCreatingNote(true);
      },
      handleCloseCreateNote = function handleCloseCreateNote(): void {
        imagePreviewOpenReference.current = false;
        setCreatingNote(false);
      },
      handleCreateNoteSaved = function handleCreateNoteSaved(): void {
        imagePreviewOpenReference.current = false;
        setCreatingNote(false);
        notesData.reload();
      },
      handleEditNote = function handleEditNote(noteId: number): void {
        const note = notesData.notes().find((entry) => entry.id === noteId);
        if (!note) {
          return;
        }
        imagePreviewOpenReference.current = false;
        setEditingNote({ collectionId: note.collection_id, id: noteId });
      },
      handleEditNoteSaved = function handleEditNoteSaved(result: {
        readonly intent: string;
      }): void {
        if (result.intent !== "stay") {
          closeEditNote();
          toast?.show("Note saved", "success");
        }
        notesData.reload();
      },
      handleCopyNote = function handleCopyNote(note: DomainTypes.Note): void {
        void copyNoteDetails(note)
          .then(() => {
            toast?.show("Note details copied", "success");
          })
          .catch((error: unknown) => {
            toast?.show(errorMessage(error), "danger");
          });
      },
      handleDeleteNote = function handleDeleteNote(noteId: number): void {
        const note = notesData.notes().find((entry) => entry.id === noteId);
        if (!note) {
          return;
        }
        void confirmation
          .confirm({
            ...singleDeleteConfirmationOptions(note, noteId),
            cancelLabel: "Cancel",
          })
          .then((confirmed) => {
            if (!confirmed) {
              return;
            }
            void deleteNote(noteId, note.collection_id)
              .then(() => {
                toast?.show("Note deleted");
                notesData.reload();
              })
              .catch((error: unknown) => {
                toast?.show(errorMessage(error), "danger");
              });
          });
      },
      handleMoveNote = function handleMoveNote(noteId: number): void {
        const note = notesData.notes().find((entry) => entry.id === noteId);
        if (!note) {
          return;
        }
        setMovingNote({ collectionId: note.collection_id, noteId });
      },
      handleCloseMove = function handleCloseMove(): void {
        setMovingNote(undefined);
      },
      handleMoveMoved = function handleMoveMoved(
        destinationCollectionId: number,
        movedCount: number,
      ): void {
        const moving = movingNote();
        if (moving) {
          updateMovedCollectionCounts({
            destinationCollectionId,
            movedCount,
            moving,
            scope: collections,
          });
        }
        notesData.reload();
      },
      handleMoveStayed = function handleMoveStayed(
        message: string | undefined,
        movedIds: readonly number[],
      ): void {
        if (movedIds.length > 0) {
          notesData.reload();
        }
        if (message !== undefined && message.length > 0) {
          toast?.show(message);
        }
      },
      handleOpenNote = function handleOpenNote(note: DomainTypes.Note): void {
        route.openSlideshow(note.id);
      },
      handleRetry = function handleRetry(): void {
        if (collections.collectionsError) {
          void collections.refreshCollections();
          return;
        }
        notesData.reload();
      },
      restoreColumn = function restoreColumn(
        key: string,
        currentKeys: readonly string[],
      ): void {
        const restored = hideableAllNotesColumnKeys.filter(
          (currentKey) =>
            currentKey === key || currentKeys.includes(currentKey),
        );
        tableState.setState((current) => withColumns(current, restored));
      },
      dropColumnConditions = function dropColumnConditions(key: string): void {
        if (conditions().some((condition) => condition.field === key)) {
          route.handleConditionsChange((current) =>
            current.filter((condition) => condition.field !== key),
          );
        }
      },
      resetSortIfColumnHidden = function resetSortIfColumnHidden(
        key: string,
      ): void {
        if (route.sortKey() !== key) {
          return;
        }
        setSavedSort({ sortDirection: "asc", sortKey: undefined });
        route.clearSortParam();
      },
      hideColumn = function hideColumn(
        key: string,
        currentKeys: readonly string[],
      ): void {
        const remaining = currentKeys.filter(
          (currentKey) => currentKey !== key,
        );
        if (remaining.length === 0) {
          return;
        }
        dropColumnConditions(key);
        resetSortIfColumnHidden(key);
        tableState.setState((current) => withColumns(current, remaining));
      },
      toggleColumnVisibility = function toggleColumnVisibility(
        key: string,
        currentKeys: readonly string[],
      ): void {
        if (currentKeys.includes(key)) {
          hideColumn(key, currentKeys);
          return;
        }
        restoreColumn(key, currentKeys);
      },
      handleToggleColumn = function handleToggleColumn(key: string): void {
        const column = allNotesColumns.find((entry) => entry.key === key);
        if (column?.hideable !== true) {
          return;
        }
        toggleColumnVisibility(key, visibleColumnKeys());
      },
      shouldHandleEscape = function shouldHandleEscape(
        event: KeyboardEvent,
      ): boolean {
        return !(
          event.key !== "Escape" ||
          imagePreviewOpenReference.current ||
          isConfirmOpen() ||
          isOverlayEscapeTarget(event.target) ||
          doesBlurEditableEscapeTarget(event.target)
        );
      },
      shouldCloseOverlayOnEscape = function shouldCloseOverlayOnEscape(
        event: KeyboardEvent,
      ): boolean {
        if (editingNote()) {
          event.preventDefault();
          guardEditNoteExit();
          return true;
        }
        if (!creatingNote()) {
          return false;
        }
        event.preventDefault();
        setCreatingNote(false);
        return true;
      },
      handleEscapeAction = function handleEscapeAction(
        event: KeyboardEvent,
      ): void {
        if (shouldCloseOverlayOnEscape(event) || !route.slideshowActive()) {
          return;
        }
        event.preventDefault();
        route.handleCloseSlideshow();
      },
      handleEscape = function handleEscape(event: KeyboardEvent): void {
        if (!shouldHandleEscape(event)) {
          return;
        }
        handleEscapeAction(event);
      },
      canResetView = (): boolean =>
        hasActiveFilters() || route.sortKey() !== undefined,
      collectionOptions = (): readonly {
        readonly label: string;
        readonly value: string;
      }[] => counts().collectionOptions;

    onSettled((): (() => void) => {
      addEventListener("keydown", handleEscape);
      return (): void => {
        removeEventListener("keydown", handleEscape);
      };
    });

    return (
      <section class="screen-stack all-notes-screen">
        <div class="screen-body" inert={isSlideshowOpen() || creatingNote()}>
          <div class="panel-heading panel-heading--compact">
            <div class="panel-heading-copy">
              <h1>All notes</h1>
              <Show when={!displayError()}>
                <p class="muted all-notes-subtitle">{subtitle()}</p>
              </Show>
            </div>
          </div>
          <Show when={displayError()}>
            <AllNotesLoadState error={displayError()} onRetry={handleRetry} />
          </Show>
          <Show when={!displayError() && isLoading()}>
            <AllNotesLoadingState />
          </Show>
          <Show when={!displayError() && !isLoading()}>
            <AllNotesTable
              allNotes={notesData.notes()}
              canResetView={canResetView()}
              collectionCount={counts().collectionCount}
              collectionName={selectedCollection()?.name}
              collectionOptions={collectionOptions()}
              columns={visibleColumns()}
              conditions={conditions()}
              editorOverlayOpen={Boolean(editingNote()) || creatingNote()}
              hasActiveFilters={hasActiveFilters()}
              hideableColumns={hideableAllNotesColumns}
              lastVisibleDataColumnKey={lastVisibleDataColumnKey()}
              notes={visibleNotes()}
              onAddNote={handleAddNote}
              onApplyTagFilter={(tagName, options) => {
                route.handleApplyTagFilter(tagName, options);
              }}
              onClearFilters={(): void => {
                route.handleClearFilters();
              }}
              onCollectionChange={(value): void => {
                route.handleCollectionChange(value);
              }}
              onConditionsChange={(updater): void => {
                route.handleConditionsChange(updater);
              }}
              onCopyNote={handleCopyNote}
              onDeleteNote={handleDeleteNote}
              onEditNote={handleEditNote}
              onMoveNote={handleMoveNote}
              onOpenNote={handleOpenNote}
              onResetView={(): void => {
                route.handleResetView();
              }}
              onSearchAll={(): void => {
                route.handleClearFilters();
              }}
              onSort={(key): void => {
                route.handleSort(key);
              }}
              onToggleColumn={handleToggleColumn}
              searchColumns={searchColumns()}
              selectedCollectionId={selectedCollectionId()}
              showToolbar={counts().collectionCount > 0}
              slideshowActive={route.slideshowActive()}
              sortDirection={route.sortDirection()}
              sortKey={route.sortKey()}
              tagNames={tagNames()}
              totalCount={counts().totalCount}
              visibleColumnKeys={visibleColumnKeys()}
            />
          </Show>
        </div>
        <Show when={creatingNote()}>
          <section class="edit-note-overlay">
            <div class="edit-note-overlay-frame">
              <NoteEditForm
                cancelLabel="Close"
                noteId={undefined}
                onCancel={handleCloseCreateNote}
                onDirtyChange={(isDirty) => {
                  editorDirtyReference.current = isDirty;
                }}
                onImagePreviewChange={(isOpen) => {
                  imagePreviewOpenReference.current = isOpen;
                }}
                onSaveSuccess={handleCreateNoteSaved}
                overlay
                selectedCollectionId={undefined}
                showCounter={false}
              />
            </div>
          </section>
        </Show>
        <Show when={editingNote()}>
          <section class="edit-note-overlay">
            <div class="edit-note-overlay-frame">
              <NoteEditForm
                cancelLabel="Close"
                noteId={editingNote()?.id}
                onCancel={(): void => {
                  guardEditNoteExit();
                }}
                onDirtyChange={(isDirty) => {
                  editorDirtyReference.current = isDirty;
                }}
                onImagePreviewChange={(isOpen) => {
                  imagePreviewOpenReference.current = isOpen;
                }}
                onSaveSuccess={handleEditNoteSaved}
                overlay
                selectedCollectionId={editingNote()?.collectionId}
                shortcutsDisabled={isConfirmOpen()}
                showCounter={false}
              />
            </div>
          </section>
        </Show>
        <Show when={movingNote()}>
          <MoveNotesDialog
            collections={collections.collections}
            currentCollectionId={movingNote()?.collectionId ?? 0}
            noteIds={movingNoteIds()}
            onClose={handleCloseMove}
            onMoved={handleMoveMoved}
            onStayed={handleMoveStayed}
          />
        </Show>
        <Show when={slideshowData.slideshowOpen}>
          <Slideshow
            collectionName="All notes"
            currentIndex={slideshowIndex()}
            filterConditions={route.conditions()}
            keyboardDisabled={Boolean(editingNote()) || isConfirmOpen()}
            notes={slideshowData.slideshowNotes}
            onChangeIndex={(updater): void => {
              route.handleChangeSlideshowIndex(updater, visibleNotes());
            }}
            onClose={(): void => {
              route.handleCloseSlideshow();
            }}
            onClosePreview={route.handleClosePreview}
            onEdit={handleEditNote}
            onJump={(position): void => {
              route.handleChangeSlideshowIndex(position - 1, visibleNotes());
            }}
            onJumpPreview={(position): void => {
              route.jumpToPreview(position, visibleNotes());
            }}
            onMovePreview={(offset): void => {
              route.movePreview(offset, visibleNotes());
            }}
            onOpenPreview={route.handleOpenPreview}
            onPreviewEnd={(): boolean =>
              route.jumpPreview("end", visibleNotes())
            }
            onPreviewStart={(): boolean =>
              route.jumpPreview("start", visibleNotes())
            }
            perNoteCollection
            previewKind={route.previewKind()}
          />
        </Show>
        {confirmation.dialog}
      </section>
    );
  };

export default AllNotesScreen;
