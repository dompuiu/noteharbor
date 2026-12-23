import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { type NavigateFunction, useNavigate } from "react-router-dom";
import tableRouteModule, { type TableRoute } from "../lib/table-route";
import type DomainTypes from "../types/domain";
import type NotesTableProperties from "./notes-table.types";
import type TableViewTypes from "../types/table-view";
import type UiTypes from "../types/ui";
import notesTableHandoffModule from "./notes-table-handoff";
import toastModule from "./toast";
import useTableFilters from "../lib/use-table-filters";
import useTableNotes from "../lib/use-table-notes";
import useTableReferences from "../lib/use-table-references";
import useTableViewState from "../lib/use-table-view-state";

interface NotesTableLocation {
  readonly hash: string;
  readonly pathname: string;
  readonly search: string;
  readonly state: unknown;
}

const { handoffStateFor } = notesTableHandoffModule,
  { conditionsFromRoute } = tableRouteModule,
  { useToastHost } = toastModule,
  useNotesTableData = function useNotesTableData({
    collectionId,
    collections,
    collectionsError,
    currentRoute,
    initialRoute,
    loadingCollections,
    location,
    onNoteCountChange,
  }: Readonly<
    Pick<
      NotesTableProperties,
      | "collectionId"
      | "collections"
      | "collectionsError"
      | "loadingCollections"
      | "onNoteCountChange"
    >
  > & {
    readonly currentRoute: TableRoute;
    readonly initialRoute: TableRoute;
    readonly location: NotesTableLocation;
  }): ReturnType<typeof useTableReferences> & {
    readonly actionError: string;
    readonly applyTagFilter: (
      tagName: string,
      options?: { readonly replace?: boolean },
    ) => void;
    readonly bumpCollectionNoteCount: (
      destinationCollectionId: number,
      delta: number,
    ) => void;
    readonly clearAllFilters: () => void;
    readonly clearFiltersAndResetDraft: () => void;
    readonly conditions: readonly DomainTypes.FilterCondition[];
    readonly currentRoute: TableRoute;
    readonly handleConditionsChange: (
      next: TableViewTypes.ConditionsUpdater,
    ) => void;
    readonly hasActiveFilters: boolean;
    readonly loadError: string;
    readonly loadNotes: () => Promise<readonly DomainTypes.Note[]>;
    readonly loading: boolean;
    readonly localToastRef: LockedReferenceObject<UiTypes.ToastHandle | null>;
    readonly location: NotesTableLocation;
    readonly navigate: NavigateFunction;
    readonly notes: readonly DomainTypes.Note[];
    readonly notesCollectionIdRef: LockedReferenceObject<number | undefined>;
    readonly notesRef: LockedReferenceObject<readonly DomainTypes.Note[]>;
    readonly pendingHighlightNoteIdsRef: LockedReferenceObject<
      readonly number[] | undefined
    >;
    readonly resetSort: () => void;
    readonly retryNotesLoad: () => void;
    readonly setActionError: Dispatch<SetStateAction<string>>;
    readonly setConditions: Dispatch<
      SetStateAction<readonly DomainTypes.FilterCondition[]>
    >;
    readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
    readonly shellToastRef:
      | LockedReferenceObject<UiTypes.ToastHandle | null>
      | undefined;
    readonly sortDirection: DomainTypes.SortDirection;
    readonly sortKey: string | undefined;
    readonly toastRef: LockedReferenceObject<UiTypes.ToastHandle | null>;
    readonly toggleColumnVisibility: (key: string) => void;
    readonly toggleSort: (key: string) => void;
    readonly visibleColumnKeys: readonly string[];
  } {
    const {
        bulkBarRef,
        deferredAnchorFocusRef,
        deferredRowFocusNoteIdRef,
        dragStateRef,
        editorCloseFocusRef,
        editorOverlayRef,
        escapeResumeNoteIdRef,
        filterBarRef,
        focusRestoreNoteIdRef,
        lastRowFocusNoteIdRef,
        mouseFocusSuppressRef,
        resetColumnScrollRef,
        tableFocusAnchorRef,
        tableScreenRef,
        tableShellRef,
      } = useTableReferences(),
      navigate = useNavigate(),
      {
        applyTagFilter,
        clearAllFilters,
        clearFiltersAndResetDraft,
        conditions,
        handleConditionsChange,
        hasActiveFilters,
        setConditions,
      } = useTableFilters({
        collectionId,
        currentRoute,
        filterBarRef,
        initialConditions: () => conditionsFromRoute(initialRoute),
        resetColumnScrollRef,
      }),
      // Table structure — sort and visible columns — is one saved, per-collection
      // Preference. Filters, search and selection are not: they are seeded from a
      // Slideshow URL when it carries context and otherwise start empty.
      {
        resetSort,
        sortDirection,
        sortKey,
        toggleColumnVisibility,
        toggleSort,
        visibleColumnKeys,
      } = useTableViewState({
        collectionId,
        collections,
        collectionsError,
        initialRoute,
        loadingCollections,
        setConditions,
      }),
      {
        bumpCollectionNoteCount,
        loadError,
        loadNotes,
        loading,
        notes,
        notesCollectionIdRef,
        notesRef,
        retryNotesLoad,
        setNotes,
      } = useTableNotes({
        collectionId,
        collections,
        loadingCollections,
        onNoteCountChange,
      }),
      [actionError, setActionError] = useState(""),
      // The toast owns its message and timer; the table only tells it when to
      // Show one. Messages go through the shell's host, so the sidebar and every
      // Other chrome surface share the same card. A table rendered on its own
      // Mounts its own host instead; the shell's presence removes the local one,
      // So the app never shows two.
      shellToastReference = useToastHost(),
      localToastReference = useRef<UiTypes.ToastHandle | null>(null),
      toastReference = shellToastReference ?? localToastReference,
      // A hand-off from another table (a move or create that redirected here):
      // The notes to reveal, in the order the move saw them, once this table's
      // Own list has landed. The first id is the one that takes focus.
      pendingHighlightNoteIdsReference = useRef<number[] | undefined>(
        undefined,
      ),
      // A move or a create that switched collections lands here with a one-shot
      // Hand-off: the toast to show on this table, and the notes to reveal. It
      // Also reopens the destination fresh: default sort, no filters, no search.
      // The route state is cleared at once so a refresh or a back-navigation does
      // Not replay it.
      handoffState = handoffStateFor(location.state),
      consumeHandoff = useEffectEvent(() => {
        if (!handoffState) {
          return;
        }

        if (handoffState.toast !== null && handoffState.toast !== undefined) {
          toastReference.current?.show(handoffState.toast);
        }

        const highlightedIds = handoffState.highlightNoteIds ?? [];
        if (highlightedIds.length > 0) {
          pendingHighlightNoteIdsReference.current = highlightedIds;
        } else {
          pendingHighlightNoteIdsReference.current = undefined;
        }

        resetSort();

        void navigate(
          `${location.pathname}${location.search}${location.hash}`,
          {
            replace: true,
            state: undefined,
          },
        );
      });

    useEffect(() => {
      if (!handoffState) {
        return;
      }

      consumeHandoff();
    }, [handoffState]);

    return {
      actionError,
      applyTagFilter,
      bulkBarRef,
      bumpCollectionNoteCount,
      clearAllFilters,
      clearFiltersAndResetDraft,
      conditions,
      currentRoute,
      deferredAnchorFocusRef,
      deferredRowFocusNoteIdRef,
      dragStateRef,
      editorCloseFocusRef,
      editorOverlayRef,
      escapeResumeNoteIdRef,
      filterBarRef,
      focusRestoreNoteIdRef,
      handleConditionsChange,
      hasActiveFilters,
      lastRowFocusNoteIdRef,
      loadError,
      loadNotes,
      loading,
      localToastRef: localToastReference,
      location,
      mouseFocusSuppressRef,
      navigate,
      notes,
      notesCollectionIdRef,
      notesRef,
      pendingHighlightNoteIdsRef: pendingHighlightNoteIdsReference,
      resetColumnScrollRef,
      resetSort,
      retryNotesLoad,
      setActionError,
      setConditions,
      setNotes,
      shellToastRef: shellToastReference,
      sortDirection,
      sortKey,
      tableFocusAnchorRef,
      tableScreenRef,
      tableShellRef,
      toastRef: toastReference,
      toggleColumnVisibility,
      toggleSort,
      visibleColumnKeys,
    };
  };

export default useNotesTableData;
