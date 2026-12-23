import type DomainTypes from "../types/domain";
import type { PendingSlideshowLanding } from "./use-table-slideshow";

interface FocusCursor {
  readonly cancelPendingFocus: () => void;
}

interface UseTableFocusGlueOptions {
  readonly allVisibleSelected: boolean;
  readonly clearRowCursor: () => void;
  readonly collectionId: number | undefined;
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly cursor: FocusCursor;
  readonly deferredAnchorFocusRef: LockedReferenceObject<boolean>;
  readonly deferredRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly editorCloseFocusRef: LockedReferenceObject<
    { readonly noteId: number | undefined } | undefined
  >;
  readonly editorOverlayOpen: boolean;
  readonly escapeResumeNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly focusRestoreNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly focusRowByNoteId: (
    noteId: number,
    options?: { readonly after?: () => void; readonly pinToTop?: boolean },
  ) => void;
  readonly focusTableAnchor: () => void;
  readonly lastRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly loading: boolean;
  readonly notesCollectionIdRef: LockedReferenceObject<number | undefined>;
  readonly orderedNotes: readonly DomainTypes.Note[];
  readonly pendingHighlightNoteIdsRef: LockedReferenceObject<
    readonly number[] | undefined
  >;
  readonly pendingSlideshowLandingRef: LockedReferenceObject<
    PendingSlideshowLanding | undefined
  >;
  readonly resetColumnScroll: () => void;
  readonly rowVirtualizer: {
    readonly scrollToOffset: (offset: number) => void;
  };
  readonly rowsPending: boolean;
  readonly selectAllRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly selectionTabArmedRef: LockedReferenceObject<boolean>;
  readonly slideshowRouteActive: boolean;
  readonly someVisibleSelected: boolean;
  readonly sortDirection: DomainTypes.SortDirection;
  readonly sortKey: string | undefined;
  readonly tableFocusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly tableScrollRef: LockedReferenceObject<LockedHTMLElement | null>;
}

interface TableFocusInContext {
  readonly clearRowCursor: () => void;
  readonly escapeResumeNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly selectionTabArmedRef: LockedReferenceObject<boolean>;
  readonly tableFocusAnchorRef: LockedReferenceObject<LockedHTMLElement | null>;
}

export default interface TableFocusGlueTypes {
  readonly tableFocusInContext: TableFocusInContext;
  readonly useTableFocusGlueOptions: UseTableFocusGlueOptions;
}
