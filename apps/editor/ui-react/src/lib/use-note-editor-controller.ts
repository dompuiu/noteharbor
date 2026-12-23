import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useEffectEvent,
} from "react";
import type { TableRoute, TableRouteInput } from "./table-route";
import type DomainTypes from "../types/domain";
import type { SaveSuccessResult } from "./note-form";
import editorActionsModule from "./use-note-editor-controller-actions";
import editorControllerStateModule from "./use-note-editor-controller-state";
import editorEscapeModule from "./use-note-editor-controller-escape";
import editorNavigationModule from "./use-note-editor-controller-navigation";

interface ConfirmOptions {
  readonly body?: string;
  readonly cancelLabel?: string;
  readonly children?: LockedReactNode;
  readonly confirmLabel?: string;
  readonly title: string;
}

interface UseNoteEditorControllerOptions {
  readonly confirmOpenRef: LockedReferenceObject<boolean>;
  readonly currentRoute: TableRoute;
  readonly deferredRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly editorCloseFocusRef: LockedReferenceObject<
    { readonly noteId: number | undefined } | undefined
  >;
  readonly editorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly handleDeleteNote: (
    noteId: number,
    options?: { readonly fromSlideshow?: boolean },
  ) => Promise<boolean>;
  readonly isNewCollection: boolean;
  readonly lastRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly navigateToTableRoute: (
    route: TableRouteInput,
    options?: { readonly replace?: boolean },
  ) => void;
  // The unfiltered list: a create link's reference note may be filtered out of
  // The table and still have to keep its placement.
  readonly notes: readonly DomainTypes.Note[];
  readonly orderedNotes: readonly DomainTypes.Note[];
  readonly requestConfirmation: (options: ConfirmOptions) => Promise<boolean>;
  readonly setActionError: (message: string) => void;
  readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
  readonly setSelectedIds: Dispatch<SetStateAction<readonly number[]>>;
  readonly showToast: (message: LockedReactNode) => void;
  readonly slideshowRoute: (
    noteId: number | undefined,
    overrides?: Readonly<Partial<TableRoute>>,
  ) => TableRouteInput;
  readonly slideshowNotes: readonly DomainTypes.Note[];
  readonly slideshowRouteActive: boolean;
}

const { useEditorActions } = editorActionsModule,
  { handleEditorEscape } = editorEscapeModule,
  { useEditorNavigation } = editorNavigationModule,
  { useEditorState } = editorControllerStateModule,
  useNoteEditorController = function useNoteEditorController({
    confirmOpenRef,
    currentRoute,
    deferredRowFocusNoteIdRef,
    editorCloseFocusRef,
    editorOverlayRef,
    handleDeleteNote,
    isNewCollection,
    lastRowFocusNoteIdRef,
    navigateToTableRoute,
    notes,
    orderedNotes,
    requestConfirmation,
    setActionError,
    setNotes,
    setSelectedIds,
    showToast,
    slideshowNotes,
    slideshowRoute,
    slideshowRouteActive,
  }: UseNoteEditorControllerOptions): {
    closeEditor: () => void;
    closeEditorRef: RefObject<(() => void) | undefined>;
    createPositionMode: "before" | "end" | "after";
    createPositionReferenceId: number | undefined;
    creatingNote: boolean;
    currentEditingNotePosition: number | undefined;
    editingNoteId: number | undefined;
    editorOverlayOpen: boolean;
    guardEditorExit: (action: () => void) => void;
    handleAddBeforeEditingNote: () => void;
    handleDeleteEditingNote: () => Promise<void>;
    handleEditorDirtyChange: (isDirty: boolean) => void;
    handleEditorImagePreviewChange: (isOpen: boolean) => void;
    handleSaveEditedNote: (result: SaveSuccessResult) => void;
    jumpEditorToPosition: (position: number) => void;
    navigateToAdjacentEdit: (nextNoteId?: number) => void;
    nextEditingNoteId: number | undefined;
    openCreateNote: () => void;
    openCreateNoteAfter: (referenceNoteId: number) => void;
    openCreateNoteBefore: (referenceNoteId: number) => void;
    openCreateNoteOverSlideshow: (referenceNoteId: number) => void;
    openEditor: (noteId: number) => void;
    previousEditingNoteId: number | undefined;
    resetEditorOverlayScroll: () => void;
    totalNotesInEditorList: number;
  } {
    const {
        closeEditorReference,
        createPositionMode,
        createPositionReferenceId,
        creatingNote,
        currentEditingNotePosition,
        editingNoteId,
        editorDirtyReference,
        editorImagePreviewOpenReference,
        editorList,
        editorOverlayOpen,
        nextEditingNoteId,
        previousEditingNoteId,
        totalNotesInEditorList,
      } = useEditorState({
        currentRoute,
        notes,
        orderedNotes,
        slideshowNotes,
        slideshowRouteActive,
      }),
      {
        closeEditor,
        guardEditorExit,
        handleEditorDirtyChange,
        handleEditorImagePreviewChange,
        jumpEditorToPosition,
        navigateToAdjacentEdit,
        openCreateNote,
        openCreateNoteAfter,
        openCreateNoteBefore,
        openCreateNoteOverSlideshow,
        openEditor,
        resetEditorOverlayScroll,
      } = useEditorNavigation({
        confirmOpenRef,
        currentRoute,
        editingNoteId,
        editorCloseFocusRef,
        editorDirtyReference,
        editorImagePreviewOpenReference,
        editorList,
        editorOverlayRef,
        isNewCollection,
        lastRowFocusNoteIdRef,
        navigateToTableRoute,
        orderedNotes,
        requestConfirmation,
        setActionError,
        slideshowRoute,
        slideshowRouteActive,
      }),
      {
        handleAddBeforeEditingNote,
        handleDeleteEditingNote,
        handleSaveEditedNote,
      } = useEditorActions({
        currentRoute,
        deferredRowFocusNoteIdRef,
        editingNoteId,
        editorDirtyReference,
        guardEditorExit,
        handleDeleteNote,
        navigateToTableRoute,
        openCreateNoteBefore,
        openCreateNoteOverSlideshow,
        setNotes,
        setSelectedIds,
        showToast,
        slideshowRoute,
        slideshowRouteActive,
      });

    useEffect(() => {
      Reflect.set(closeEditorReference, "current", closeEditor);
    });

    {
      const handleEditorKeyDown = useEffectEvent(
        (event: LockedDOMKeyboardEvent) => {
          handleEditorEscape(event, {
            closeEditorRef: closeEditorReference,
            confirmOpenRef,
            editorImagePreviewOpenRef: editorImagePreviewOpenReference,
            editorOverlayRef,
            guardEditorExit,
          });
        },
      );

      useEffect((): (() => void) | undefined => {
        if (!editorOverlayOpen) {
          return undefined;
        }

        addEventListener("keydown", handleEditorKeyDown);

        return (): void => {
          removeEventListener("keydown", handleEditorKeyDown);
        };
      }, [editorOverlayOpen]);

      useEffect((): (() => void) | undefined => {
        if (!editorOverlayOpen) {
          return undefined;
        }

        const frameId = requestAnimationFrame(() => {
          if (editorOverlayRef.current) {
            Reflect.set(editorOverlayRef.current, "scrollTop", 0);
          }
        });

        return (): void => {
          cancelAnimationFrame(frameId);
        };
      }, [editorOverlayOpen, editorOverlayRef]);
    }

    return {
      closeEditor,
      closeEditorRef: closeEditorReference,
      createPositionMode,
      createPositionReferenceId,
      creatingNote,
      currentEditingNotePosition,
      editingNoteId,
      editorOverlayOpen,
      guardEditorExit,
      handleAddBeforeEditingNote,
      handleDeleteEditingNote,
      handleEditorDirtyChange,
      handleEditorImagePreviewChange,
      handleSaveEditedNote,
      jumpEditorToPosition,
      navigateToAdjacentEdit,
      nextEditingNoteId,
      openCreateNote,
      openCreateNoteAfter,
      openCreateNoteBefore,
      openCreateNoteOverSlideshow,
      openEditor,
      previousEditingNoteId,
      resetEditorOverlayScroll,
      totalNotesInEditorList,
    };
  };

export default useNoteEditorController;
