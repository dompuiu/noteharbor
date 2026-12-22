import {
  type Dispatch,
  type ReactNode,
  type RefObject,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useRef,
} from "react";
import tableRouteModule, {
  type TableRoute,
  type TableRouteInput,
} from "./table-route";
import type DomainTypes from "../types/domain";
import type { SaveSuccessResult } from "./note-form";
import chooseLazy from "./choose-lazy";
import editableElementModule from "./editable-element";
import noteRowsModule from "./note-rows";

interface ConfirmOptions {
  body?: string;
  cancelLabel?: string;
  children?: ReactNode;
  confirmLabel?: string;
  title: string;
}

// The Note editor's navigation: which URL opens which note, the discard guard
// Every exit shares, where focus returns on close, and how a save lands back on
// The table or the slideshow.
const { emptyTableRoute, isCreateRoute, isEditNoteRoute } = tableRouteModule,
  { dropNoteAndRenumber } = noteRowsModule,
  { isEditableElement } = editableElementModule,
  createSlotFor = function createSlotFor(
    list: DomainTypes.Note[],
    referenceId: number | undefined,
    mode: "after" | "before" | "end",
  ): number {
    if (referenceId == undefined) {
      return list.length;
    }

    const referenceIndex = list.findIndex((note) => note.id === referenceId);

    if (referenceIndex === -1) {
      return list.length;
    }

    if (mode === "after") {
      return referenceIndex + 1;
    }
    return referenceIndex;
  },
  createPositionModeFor = function createPositionModeFor(
    createAfterId: number | undefined,
    createPositionReferenceId: number | undefined,
  ): "after" | "before" | "end" {
    if (createAfterId) {
      return "after";
    }
    if (createPositionReferenceId) {
      return "before";
    }
    return "end";
  },
  // The note at `index` in the editor's list, wrapping around the ends (only the
  // Note editor wraps; the Table screen keeps its clamps).
  noteAtWrappedIndex = function noteAtWrappedIndex(
    list: DomainTypes.Note[],
    index: number,
  ): DomainTypes.Note {
    const { length } = list;
    return list[((index % length) + length) % length];
  },
  editorNeighbours = function editorNeighbours(
    list: DomainTypes.Note[],
    createSlotIndex: number,
    editingIndex: number,
  ): EditorNeighbours {
    if (createSlotIndex >= 0) {
      if (list.length === 0) {
        return { next: undefined, previous: undefined };
      }

      // The incoming Note would sit at `createSlotIndex`; "next" is the note
      // It lands before, or the first Note when it lands at the end.
      return {
        next: noteAtWrappedIndex(list, createSlotIndex).id,
        previous: noteAtWrappedIndex(list, createSlotIndex - 1).id,
      };
    }

    if (editingIndex >= 0 && list.length > 1) {
      return {
        next: noteAtWrappedIndex(list, editingIndex + 1).id,
        previous: noteAtWrappedIndex(list, editingIndex - 1).id,
      };
    }

    return { next: undefined, previous: undefined };
  },
  discardPromptText = function discardPromptText(isCreate: boolean): {
    body: string;
    title: string;
  } {
    let titleValue, bodyValue;
    if (isCreate) {
      titleValue = "Discard new note?";
    } else {
      titleValue = "Discard changes?";
    }

    if (isCreate) {
      bodyValue = "Your new note will be lost.";
    } else {
      bodyValue = "Your changes will be lost.";
    }
    return { body: bodyValue, title: titleValue };
  },
  mergeSavedNote = function mergeSavedNote(
    updatedNote: DomainTypes.Note,
    current: DomainTypes.Note[],
  ): DomainTypes.Note[] {
    const isNoteExists = current.some((note) => note.id === updatedNote.id);
    if (isNoteExists) {
      return current.map((note) => {
        if (note.id === updatedNote.id) {
          return updatedNote;
        }
        return note;
      });
    }
    return [...current, updatedNote];
  },
  applySavedNoteLists = function applySavedNoteLists(
    input: SavedNoteListsInput,
    context: SaveNoteContext,
  ): void {
    const { movedToCollection, reorderedNotes, toastMessage, updatedNote } =
      input;
    if (movedToCollection) {
      context.setNotes((current) =>
        dropNoteAndRenumber(current, updatedNote.id),
      );
      context.setSelectedIds((current) =>
        current.filter((id) => id !== updatedNote.id),
      );
      context.showToast(toastMessage ?? `Moved to ${movedToCollection.name}.`);
      return;
    }
    if (reorderedNotes) {
      context.setNotes(reorderedNotes);
      return;
    }
    context.setNotes((current) => mergeSavedNote(updatedNote, current));
  },
  navigateSavedOverlay = function navigateSavedOverlay(
    noteId: number,
    context: SaveNoteContext,
  ): void {
    if (context.slideshowRouteActive) {
      context.navigateToTableRoute(
        context.slideshowRoute(noteId, {
          overlayEdit: true,
          previewKind: context.currentRoute.previewKind,
        }),
        { replace: true },
      );
      return;
    }
    context.navigateToTableRoute({ kind: "edit", noteId }, { replace: true });
  },
  navigateSlideshowAfterSave = function navigateSlideshowAfterSave(
    noteId: number,
    context: SaveNoteContext,
  ): void {
    context.navigateToTableRoute(
      context.slideshowRoute(noteId, {
        previewKind: context.currentRoute.previewKind,
      }),
      { replace: true },
    );
  },
  finishNoteSave = function finishNoteSave(
    input: FinishedNoteSaveInput,
    context: SaveNoteContext,
  ): void {
    const { intent, movedToCollection, updatedNote } = input;
    if (intent === "stay" && !movedToCollection) {
      navigateSavedOverlay(updatedNote.id, context);
      return;
    }
    if (!movedToCollection && context.slideshowRouteActive) {
      navigateSlideshowAfterSave(updatedNote.id, context);
      return;
    }
    context.deferredRowFocusNoteIdRef.current = updatedNote.id;
    context.navigateToTableRoute(emptyTableRoute(), { replace: true });
  },
  doesBlurFocusedEditorField = function doesBlurFocusedEditorField(
    activeElement: Element | null,
    overlay: HTMLElement | null,
  ): boolean {
    const fieldFocused =
      isEditableElement(activeElement) && overlay?.contains(activeElement);
    if (fieldFocused && activeElement instanceof HTMLElement) {
      activeElement.blur();
      return true;
    }
    return false;
  },
  handleEditorEscape = function handleEditorEscape(
    event: KeyboardEvent,
    context: EditorEscapeContext,
  ): void {
    if (event.key !== "Escape" || context.confirmOpenRef.current) {
      return;
    }
    // While a confirmation is open, Escape belongs to the dialog.
    const { activeElement } = document;
    // The editor's Image popover is a layer above the editor and owns
    // Escape while it is open, whoever holds focus: the press must close
    // The preview rather than the draft underneath.
    if (
      context.editorImagePreviewOpenRef.current ||
      doesBlurFocusedEditorField(
        activeElement,
        context.editorOverlayRef.current,
      )
    ) {
      return;
    }
    context.guardEditorExit(() => context.closeEditorRef.current?.());
  },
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
  }: UseNoteEditorControllerOptions) {
    const creatingNote = isCreateRoute(currentRoute),
      editingNoteId = chooseLazy(
        isEditNoteRoute(currentRoute),
        () => currentRoute.noteId,
        (): undefined => {},
      ),
      // The editor is a modal overlay: while it is open, the table and the
      // Slideshow behind it must not be reachable, so a stray Tab cannot click
      // "Edit note", the toolbar, or a row and discard unsaved work silently.
      editorOverlayOpen = Boolean(editingNoteId || creatingNote),
      createAfterId = chooseLazy(
        creatingNote &&
          currentRoute.afterId &&
          notes.some((note) => note.id === currentRoute.afterId),
        () => currentRoute.afterId,
        (): undefined => {},
      ),
      createBeforeId = chooseLazy(
        creatingNote &&
          currentRoute.beforeId &&
          notes.some((note) => note.id === currentRoute.beforeId),
        () => currentRoute.beforeId,
        (): undefined => {},
      ),
      createOverlayReferenceId = chooseLazy(
        creatingNote &&
          currentRoute.overlayCreate &&
          slideshowNotes.some((note) => note.id === currentRoute.noteId),
        () => currentRoute.noteId,
        (): undefined => {},
      ),
      createPositionReferenceId =
        createAfterId ?? createBeforeId ?? createOverlayReferenceId,
      createPositionMode: "after" | "before" | "end" = createPositionModeFor(
        createAfterId,
        createPositionReferenceId,
      ),
      // The Note editor counts and navigates within the list it was opened from:
      // The slideshow's frozen list when opened over it, the current table view
      // Otherwise. This is what makes "5" mean the same thing in both places.
      editorList = chooseLazy(
        slideshowRouteActive && slideshowNotes.length > 0,
        () => slideshowNotes,
        () => orderedNotes,
      ),
      editingNoteIndex = chooseLazy(
        editingNoteId,
        () => editorList.findIndex((note) => note.id === editingNoteId),
        () => -1,
      ),
      // Where the incoming Note will sit: before or after the reference Note, or
      // At the end of the list.
      createSlotIndex = chooseLazy(
        creatingNote,
        () => {
          const returnValue = createSlotFor(
            editorList,
            createPositionReferenceId,
            createPositionMode,
          );
          return returnValue;
        },
        () => -1,
      ),
      // The arrows and typed jumps move relative to that slot, wrapping around the
      // Ends exactly as edit mode does.
      editorNavigation = editorNeighbours(
        editorList,
        createSlotIndex,
        editingNoteIndex,
      ),
      previousEditingNoteId = editorNavigation.previous,
      nextEditingNoteId = editorNavigation.next,
      currentEditingNotePosition = chooseLazy(
        editingNoteIndex >= 0,
        () => editingNoteIndex + 1,
        (): undefined => {},
      ),
      totalNotesInEditorList = editorList.length,
      editorDirtyReference = useRef<boolean>(false),
      // Whether the Note editor's Image popover is the layer holding Escape.
      editorImagePreviewOpenReference = useRef<boolean>(false),
      closeEditorReference = useRef<(() => void) | undefined>(undefined);
    {
      const handleEditorDirtyChange = function handleEditorDirtyChange(
          isDirty: boolean,
        ) {
          editorDirtyReference.current = isDirty;
        },
        handleEditorImagePreviewChange =
          function handleEditorImagePreviewChange(isOpen: boolean) {
            editorImagePreviewOpenReference.current = isOpen;
          },
        openEditor = function openEditor(noteId: number) {
          setActionError("");

          if (slideshowRouteActive) {
            navigateToTableRoute(
              slideshowRoute(noteId, {
                overlayEdit: true,
                previewKind: currentRoute.previewKind,
              }),
            );
            return;
          }

          navigateToTableRoute({ kind: "edit", noteId });
        },
        openCreateNote = function openCreateNote() {
          if (isNewCollection) {
            return;
          }

          setActionError("");
          navigateToTableRoute({ beforeId: undefined, kind: "create" });
        },
        openCreateNoteBefore = function openCreateNoteBefore(
          referenceNoteId: number,
        ) {
          if (isNewCollection) {
            return;
          }

          setActionError("");
          navigateToTableRoute({ beforeId: referenceNoteId, kind: "create" });
        },
        // The create route carries the exact placement the user picked: "after" for
        // Insert note below (and the `a` shortcut), "before" for Add before. The
        // Position selector in the Note editor shows that same relationship rather
        // Than translating it into a different reference note.
        openCreateNoteAfter = function openCreateNoteAfter(
          referenceNoteId: number,
        ) {
          if (isNewCollection) {
            return;
          }

          setActionError("");
          navigateToTableRoute({ afterId: referenceNoteId, kind: "create" });
        },
        openCreateNoteOverSlideshow = function openCreateNoteOverSlideshow(
          referenceNoteId: number,
        ) {
          if (isNewCollection) {
            return;
          }

          setActionError("");
          navigateToTableRoute(
            slideshowRoute(referenceNoteId, { overlayCreate: true }),
          );
        },
        // Guarded exits share one prompt: navigating to another Note and closing
        // The editor both throw away whatever the form holds, so both ask the same
        // Question. "Keep editing" is the default, and the copy names what is
        // About to be lost.
        guardEditorExit = function guardEditorExit(action: () => void) {
          if (confirmOpenRef.current) {
            return;
          }

          if (!editorDirtyReference.current) {
            action();
            return;
          }

          const { body, title } = discardPromptText(
            isCreateRoute(currentRoute),
          );
          void requestConfirmation({
            body,
            cancelLabel: "Keep editing",
            confirmLabel: "Discard",
            title,
          }).then((confirmed) => {
            if (confirmed) {
              action();
            }
          });
        },
        navigateToAdjacentEdit = function navigateToAdjacentEdit(
          nextNoteId?: number,
        ) {
          if (!nextNoteId) {
            return;
          }

          editorDirtyReference.current = false;

          if (slideshowRouteActive) {
            navigateToTableRoute(
              slideshowRoute(nextNoteId, {
                overlayEdit: true,
                previewKind: currentRoute.previewKind,
              }),
              { replace: true },
            );
            return;
          }

          navigateToTableRoute(
            { kind: "edit", noteId: nextNoteId },
            { replace: true },
          );
        },
        jumpEditorToPosition = function jumpEditorToPosition(position: number) {
          const target = editorList.at(position - 1);

          if (!target) {
            return;
          }

          guardEditorExit(() => navigateToAdjacentEdit(target.id));
        },
        editorCloseFocusNoteId = function editorCloseFocusNoteId() {
          // An edit shows the note it is acting on, including after stepping
          // Through notes with the previous/next arrows. A create has no note of
          // Its own, so it returns to the row the user was on. Either way, a
          // Target that no longer exists (moved to another collection, filtered
          // Out) falls back to the first row.
          const preferred = editingNoteId ?? lastRowFocusNoteIdRef.current;

          if (
            preferred != undefined &&
            orderedNotes.some((note) => note.id === preferred)
          ) {
            return preferred;
          }

          return orderedNotes[0]?.id;
        },
        closeEditor = function closeEditor() {
          editorDirtyReference.current = false;

          if (slideshowRouteActive) {
            navigateToTableRoute(
              slideshowRoute(currentRoute.noteId, {
                previewKind: currentRoute.previewKind,
              }),
              { replace: true },
            );
            return;
          }

          // The overlay is about to unmount, so the cursor has to be handed back:
          // Record the row now and let the overlay effect focus it once the table is
          // No longer inert. Focusing here would be refused and leave <body> active.
          editorCloseFocusRef.current = { noteId: editorCloseFocusNoteId() };
          navigateToTableRoute(emptyTableRoute(), { replace: true });
        },
        resetEditorOverlayScroll = function resetEditorOverlayScroll() {
          if (editorOverlayRef.current) {
            editorOverlayRef.current.scrollTop = 0;
          }
        },
        handleSaveEditedNote = function handleSaveEditedNote({
          collection: movedToCollection,
          intent,
          message: toastMessage,
          note: updatedNote,
          reorderedNotes,
        }: SaveSuccessResult) {
          const saveContext: SaveNoteContext = {
            currentRoute,
            deferredRowFocusNoteIdRef,
            navigateToTableRoute,
            setNotes,
            setSelectedIds,
            showToast,
            slideshowRoute,
            slideshowRouteActive,
          };
          editorDirtyReference.current = false;
          applySavedNoteLists(
            { movedToCollection, reorderedNotes, toastMessage, updatedNote },
            saveContext,
          );
          finishNoteSave(
            { intent, movedToCollection, updatedNote },
            saveContext,
          );
        },
        // The editor's Delete removes the note it is showing. The landing is owned by
        // `handleDeleteNote`: it records the intended slide and lets the route-sync
        // Effect move there, so the delete never races the effect with a second
        // Route write.
        handleDeleteEditingNote = async function handleDeleteEditingNote() {
          if (editingNoteId == undefined) {
            return;
          }

          // Clear the dirty flag for the hand-off so closing the editor cannot trip
          // The discard guard; restore it if the delete is cancelled or fails.
          const wasDirty = editorDirtyReference.current;
          editorDirtyReference.current = false;

          {
            const deleted = await handleDeleteNote(editingNoteId, {
              fromSlideshow: slideshowRouteActive,
            });

            if (!deleted) {
              editorDirtyReference.current = wasDirty;
            }
          }
        },
        // The editor's Add before opens create mode positioned ahead of the note
        // Being edited, in whichever screen the editor was opened over. Opening the
        // Form discards unsaved changes, so it goes through the same guard as the
        // Other exits.
        handleAddBeforeEditingNote = function handleAddBeforeEditingNote() {
          if (editingNoteId == undefined) {
            return;
          }

          guardEditorExit(() => {
            if (slideshowRouteActive) {
              openCreateNoteOverSlideshow(editingNoteId);
              return;
            }

            openCreateNoteBefore(editingNoteId);
          });
        };

      useEffect(() => {
        closeEditorReference.current = closeEditor;
      });

      {
        const handleEditorKeyDown = useEffectEvent((event: KeyboardEvent) => {
          handleEditorEscape(event, {
            closeEditorRef: closeEditorReference,
            confirmOpenRef,
            editorImagePreviewOpenRef: editorImagePreviewOpenReference,
            editorOverlayRef,
            guardEditorExit,
          });
        });

        useEffect(() => {
          if (!editorOverlayOpen) {
            return;
          }

          addEventListener("keydown", handleEditorKeyDown);

          return () => {
            removeEventListener("keydown", handleEditorKeyDown);
          };
        }, [editorOverlayOpen]);
      }

      useEffect(() => {
        if (!editorOverlayOpen) {
          return;
        }

        const frameId = requestAnimationFrame(() => {
          if (editorOverlayRef.current) {
            editorOverlayRef.current.scrollTop = 0;
          }
        });

        return () => cancelAnimationFrame(frameId);
      }, [editorOverlayOpen, editorOverlayRef]);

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
    }
  };

interface EditorNeighbours {
  next: number | undefined;
  previous: number | undefined;
}

interface UseNoteEditorControllerOptions {
  confirmOpenRef: RefObject<boolean>;
  currentRoute: TableRoute;
  deferredRowFocusNoteIdRef: RefObject<number | undefined>;
  editorCloseFocusRef: RefObject<{ noteId: number | undefined } | undefined>;
  editorOverlayRef: RefObject<HTMLElement | null>;
  handleDeleteNote: (
    noteId: number,
    options?: { fromSlideshow?: boolean },
  ) => Promise<boolean>;
  isNewCollection: boolean;
  lastRowFocusNoteIdRef: RefObject<number | undefined>;
  navigateToTableRoute: (
    route: TableRouteInput,
    options?: { replace?: boolean },
  ) => void;
  // The unfiltered list: a create link's reference note may be filtered out of
  // The table and still have to keep its placement.
  notes: DomainTypes.Note[];
  orderedNotes: DomainTypes.Note[];
  requestConfirmation: (options: ConfirmOptions) => Promise<boolean>;
  setActionError: (message: string) => void;
  setNotes: Dispatch<SetStateAction<DomainTypes.Note[]>>;
  setSelectedIds: Dispatch<SetStateAction<number[]>>;
  showToast: (message: ReactNode) => void;
  slideshowRoute: (
    noteId: number | undefined,
    overrides?: Partial<TableRoute>,
  ) => TableRouteInput;
  slideshowNotes: DomainTypes.Note[];
  slideshowRouteActive: boolean;
}

interface SavedNoteListsInput {
  movedToCollection: DomainTypes.Collection | undefined;
  reorderedNotes: DomainTypes.Note[] | undefined;
  toastMessage: string | undefined;
  updatedNote: DomainTypes.Note;
}

interface FinishedNoteSaveInput {
  intent: "return" | "stay";
  movedToCollection: DomainTypes.Collection | undefined;
  updatedNote: DomainTypes.Note;
}

interface SaveNoteContext {
  currentRoute: TableRoute;
  deferredRowFocusNoteIdRef: RefObject<number | undefined>;
  navigateToTableRoute: (
    route: TableRouteInput,
    options?: { replace?: boolean },
  ) => void;
  setNotes: Dispatch<SetStateAction<DomainTypes.Note[]>>;
  setSelectedIds: Dispatch<SetStateAction<number[]>>;
  showToast: (message: ReactNode) => void;
  slideshowRoute: (
    noteId: number | undefined,
    overrides?: Partial<TableRoute>,
  ) => TableRouteInput;
  slideshowRouteActive: boolean;
}

interface EditorEscapeContext {
  closeEditorRef: RefObject<(() => void) | undefined>;
  confirmOpenRef: RefObject<boolean>;
  editorImagePreviewOpenRef: RefObject<boolean>;
  editorOverlayRef: RefObject<HTMLElement | null>;
  guardEditorExit: (action: () => void) => void;
}

export default useNoteEditorController;
