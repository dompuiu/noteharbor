import type { Dispatch, SetStateAction } from "react";
import type { TableRoute, TableRouteInput } from "../lib/table-route";
import type DomainTypes from "../types/domain";
import type { PendingSlideshowLanding } from "../lib/use-table-slideshow";
import type { SaveSuccessResult } from "../lib/note-form";

export default interface NotesTableInteractionsResult {
  readonly announceReorderBlock: (message: string | undefined) => void;
  readonly applyOwnership: (isOwned: boolean) => Promise<void>;
  readonly applyTags: (change: {
    readonly add: readonly string[];
    readonly remove: readonly string[];
  }) => Promise<void>;
  readonly bulkBarExitNoteId: () => number | undefined;
  readonly bulkOwnershipButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly bulkTagsButtonRef: LockedReferenceObject<LockedHTMLButtonElement | null>;
  readonly canReorder: boolean;
  readonly changeSlideshowIndex: (
    updater: number | ((currentIndex: number) => number),
  ) => void;
  readonly clearRowCursor: () => void;
  readonly closeEditorRef: LockedReferenceObject<(() => void) | undefined>;
  readonly closeOwnershipPanel: () => void;
  readonly closePreview: (noteId: number) => void;
  readonly closeSlideshow: () => void;
  readonly closeTagsPanel: () => void;
  readonly createPositionMode: "before" | "end" | "after";
  readonly createPositionReferenceId: number | undefined;
  readonly currentEditingNotePosition: number | undefined;
  readonly editingNoteId: number | undefined;
  readonly editorOverlayOpen: boolean;
  readonly focusRowActionsButtonByNoteId: (noteId: number | undefined) => void;
  readonly focusRowCheckboxByNoteId: (noteId: number | undefined) => void;
  readonly guardEditorExit: (action: () => void) => void;
  readonly handleAddBeforeEditingNote: () => void;
  readonly handleBulkDelete: (reportWorkStarted?: () => void) => Promise<void>;
  readonly handleClearAllTags: (tagNames: readonly string[]) => Promise<void>;
  readonly handleCopyNoteDetails: (note: DomainTypes.Note) => Promise<void>;
  readonly handleDeleteEditingNote: () => Promise<void>;
  readonly handleDeleteNote: (
    noteId: number,
    { fromSlideshow }?: { readonly fromSlideshow?: boolean },
  ) => Promise<boolean>;
  readonly handleEditorDirtyChange: (isDirty: boolean) => void;
  readonly handleEditorImagePreviewChange: (isOpen: boolean) => void;
  readonly handleKeyboardReorder: (direction: number) => void;
  readonly handleMoveStayed: (
    message?: LockedReactNode,
    movedIds?: readonly number[],
  ) => void;
  readonly handleReorder: (
    draggedNoteId: number | undefined,
    targetNoteId: number | undefined,
    placement: "before" | "after",
  ) => Promise<void>;
  readonly handleRowReorder: (noteId: number, direction: number) => void;
  readonly handleSaveEditedNote: (result: SaveSuccessResult) => void;
  readonly handleSelectionReorder: (direction: number) => void;
  readonly handleUndoReorder: () => void;
  readonly hideThumbPreview: (noteId: number) => void;
  readonly jumpEditorToPosition: (position: number) => void;
  readonly jumpPreview: (edge: "start" | "end") => boolean;
  readonly jumpToPreview: (position: number) => void;
  readonly landFocusAfterDelete: ({
    rowNoteId,
    emptiesView,
  }: {
    readonly rowNoteId: number | undefined;
    readonly emptiesView: boolean;
  }) => void;
  readonly movePreview: (offset: number) => void;
  readonly moveRequest: { readonly noteIds: readonly number[] } | undefined;
  readonly moveRowFocus: (
    offset: number,
    onAfterFocus?: (noteId: number) => void,
  ) => void;
  readonly navigateToAdjacentEdit: (nextNoteId?: number) => void;
  readonly navigateToTableRoute: (
    nextRoute: TableRouteInput,
    { replace }?: { readonly replace?: boolean },
  ) => void;
  readonly nextEditingNoteId: number | undefined;
  readonly openCreateNote: () => void;
  readonly openCreateNoteAfter: (referenceNoteId: number) => void;
  readonly openCreateNoteOverSlideshow: (referenceNoteId: number) => void;
  readonly openEditor: (noteId: number) => void;
  readonly openMoveForNote: (noteId: number) => void;
  readonly openMoveForSelection: () => void;
  readonly openPreview: (noteId: number, previewKind: string) => void;
  readonly openSlideshow: (startId?: number) => void;
  readonly ownershipError: string;
  readonly ownershipOpen: boolean;
  readonly ownershipSaving: boolean;
  readonly pageTable: (
    direction: number,
    onAfterFocus?: (noteId: number) => void,
  ) => void;
  readonly pendingSlideshowLandingRef: LockedReferenceObject<
    PendingSlideshowLanding | undefined
  >;
  readonly previousEditingNoteId: number | undefined;
  readonly reorderAnnouncement: string;
  readonly reorderLoading: boolean;
  readonly reorderSaveInFlightRef: LockedReferenceObject<boolean>;
  readonly reorderUndo:
    | {
        readonly committedIds: readonly number[];
        readonly noteId: number;
        readonly position: number;
        readonly previousNotes: readonly DomainTypes.Note[];
      }
    | undefined;
  readonly reorderUndoAvailable: boolean;
  readonly resetEditorOverlayScroll: () => void;
  readonly setMoveRequest: Dispatch<
    SetStateAction<{ readonly noteIds: readonly number[] } | undefined>
  >;
  readonly setThumbPreviewState: Dispatch<
    SetStateAction<
      | {
          readonly noteId: number;
          readonly top: number | undefined;
          readonly left: number | undefined;
        }
      | undefined
    >
  >;
  readonly showThumbPreview: (noteId: number) => void;
  readonly slideshowFilterConditions: readonly DomainTypes.FilterCondition[];
  readonly slideshowIndex: number;
  readonly slideshowNotes: readonly DomainTypes.Note[];
  readonly slideshowOpen: boolean;
  readonly slideshowRoute: (
    noteId: number | undefined,
    overrides?: Readonly<Partial<TableRoute>>,
  ) => TableRouteInput;
  readonly slideshowRouteActive: boolean;
  readonly tagVocabulary: readonly string[];
  readonly tagVocabularyError: string;
  readonly tagVocabularyLoading: boolean;
  readonly tagsError: string;
  readonly tagsOpen: boolean;
  readonly tagsSaving: boolean;
  readonly thumbPreviewElementMapRef: LockedReferenceObject<
    Readonly<Map<number, LockedHTMLElement>>
  >;
  readonly thumbPreviewState:
    | {
        readonly noteId: number;
        readonly top: number | undefined;
        readonly left: number | undefined;
      }
    | undefined;
  readonly toggleOwnershipPanel: () => void;
  readonly toggleTagsPanel: () => void;
  readonly totalNotesInEditorList: number;
}
