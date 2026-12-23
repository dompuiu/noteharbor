import {
  type Dispatch,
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
import domTypeGuards from "./dom-guards";
import editableElementModule from "./editable-element";
import noteRowsModule from "./note-rows";

interface ConfirmOptions {
  readonly body?: string;
  readonly cancelLabel?: string;
  readonly children?: LockedReactNode;
  readonly confirmLabel?: string;
  readonly title: string;
}

// The Note editor's navigation: which URL opens which note, the discard guard
// Every exit shares, where focus returns on close, and how a save lands back on
// The table or the slideshow.
const { emptyTableRoute, isCreateRoute, isEditNoteRoute } = tableRouteModule,
  { dropNoteAndRenumber } = noteRowsModule,
  { isEditableElement } = editableElementModule,
  createSlotFor = function createSlotFor(
    list: readonly DomainTypes.Note[],
    referenceId: number | undefined,
    mode: "after" | "before" | "end",
  ): number {
    if (referenceId === undefined) {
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
    if (createAfterId !== undefined) {
      return "after";
    }
    if (createPositionReferenceId !== undefined) {
      return "before";
    }
    return "end";
  },
  // The note at `index` in the editor's list, wrapping around the ends (only the
  // Note editor wraps; the Table screen keeps its clamps).
  noteAtWrappedIndex = function noteAtWrappedIndex(
    list: readonly DomainTypes.Note[],
    index: number,
  ): DomainTypes.Note {
    const { length } = list;
    return list[((index % length) + length) % length];
  },
  editorNeighbours = function editorNeighbours(
    list: readonly DomainTypes.Note[],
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
    let titleValue = "Discard changes?",
      bodyValue = "Your changes will be lost.";
    if (isCreate) {
      titleValue = "Discard new note?";
      bodyValue = "Your new note will be lost.";
    }
    return { body: bodyValue, title: titleValue };
  },
  mergeSavedNote = function mergeSavedNote(
    updatedNote: DomainTypes.Note,
    current: readonly DomainTypes.Note[],
  ): readonly DomainTypes.Note[] {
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
    Reflect.set(context.deferredRowFocusNoteIdRef, "current", updatedNote.id);
    context.navigateToTableRoute(emptyTableRoute(), { replace: true });
  },
  doesBlurFocusedEditorField = function doesBlurFocusedEditorField(
    activeElement: LockedElement | null,
    overlay: LockedHTMLElement | null,
  ): boolean {
    const fieldFocused =
      activeElement !== null &&
      isEditableElement(activeElement) &&
      overlay?.contains(domTypeGuards.requireNode(activeElement)) === true;
    if (fieldFocused && activeElement instanceof HTMLElement) {
      activeElement.blur();
      return true;
    }
    return false;
  },
  handleEditorEscape = function handleEditorEscape(
    event: LockedDOMKeyboardEvent,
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
    const creatingNote = isCreateRoute(currentRoute),
      editingNoteId = chooseLazy(
        isEditNoteRoute(currentRoute),
        () => currentRoute.noteId,
        (): undefined => {},
      ),
      // The editor is a modal overlay: while it is open, the table and the
      // Slideshow behind it must not be reachable, so a stray Tab cannot click
      // "Edit note", the toolbar, or a row and discard unsaved work silently.
      editorOverlayOpen = editingNoteId !== undefined || creatingNote,
      createAfterId = chooseLazy(
        creatingNote &&
          currentRoute.afterId !== undefined &&
          notes.some((note) => note.id === currentRoute.afterId),
        () => currentRoute.afterId,
        (): undefined => {},
      ),
      createBeforeId = chooseLazy(
        creatingNote &&
          currentRoute.beforeId !== undefined &&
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
        ): void {
          editorDirtyReference.current = isDirty;
        },
        handleEditorImagePreviewChange =
          function handleEditorImagePreviewChange(isOpen: boolean): void {
            editorImagePreviewOpenReference.current = isOpen;
          },
        openEditor = function openEditor(noteId: number): void {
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
        openCreateNote = function openCreateNote(): void {
          if (isNewCollection) {
            return;
          }

          setActionError("");
          navigateToTableRoute({ beforeId: undefined, kind: "create" });
        },
        openCreateNoteBefore = function openCreateNoteBefore(
          referenceNoteId: number,
        ): void {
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
        ): void {
          if (isNewCollection) {
            return;
          }

          setActionError("");
          navigateToTableRoute({ afterId: referenceNoteId, kind: "create" });
        },
        openCreateNoteOverSlideshow = function openCreateNoteOverSlideshow(
          referenceNoteId: number,
        ): void {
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
        guardEditorExit = function guardEditorExit(action: () => void): void {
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
        ): void {
          if (nextNoteId === undefined || nextNoteId === 0) {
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
        jumpEditorToPosition = function jumpEditorToPosition(
          position: number,
        ): void {
          const target = editorList.at(position - 1);

          if (!target) {
            return;
          }

          guardEditorExit(() => {
            navigateToAdjacentEdit(target.id);
          });
        },
        editorCloseFocusNoteId = function editorCloseFocusNoteId(): number {
          // An edit shows the note it is acting on, including after stepping
          // Through notes with the previous/next arrows. A create has no note of
          // Its own, so it returns to the row the user was on. Either way, a
          // Target that no longer exists (moved to another collection, filtered
          // Out) falls back to the first row.
          const preferred = editingNoteId ?? lastRowFocusNoteIdRef.current;

          if (
            preferred !== undefined &&
            orderedNotes.some((note) => note.id === preferred)
          ) {
            return preferred;
          }

          return orderedNotes[0]?.id;
        },
        closeEditor = function closeEditor(): void {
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
          Reflect.set(editorCloseFocusRef, "current", {
            noteId: editorCloseFocusNoteId(),
          });
          navigateToTableRoute(emptyTableRoute(), { replace: true });
        },
        resetEditorOverlayScroll = function resetEditorOverlayScroll(): void {
          if (editorOverlayRef.current) {
            Reflect.set(editorOverlayRef.current, "scrollTop", 0);
          }
        },
        handleSaveEditedNote = function handleSaveEditedNote({
          collection: movedToCollection,
          intent,
          message: toastMessage,
          note: updatedNote,
          reorderedNotes,
        }: SaveSuccessResult): void {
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
        handleDeleteEditingNote =
          async function handleDeleteEditingNote(): Promise<void> {
            if (editingNoteId === undefined) {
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
        handleAddBeforeEditingNote =
          function handleAddBeforeEditingNote(): void {
            if (editingNoteId === undefined) {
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
      }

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
  readonly next: number | undefined;
  readonly previous: number | undefined;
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

interface SavedNoteListsInput {
  readonly movedToCollection: DomainTypes.Collection | undefined;
  readonly reorderedNotes: readonly DomainTypes.Note[] | undefined;
  readonly toastMessage: string | undefined;
  readonly updatedNote: DomainTypes.Note;
}

interface FinishedNoteSaveInput {
  readonly intent: "return" | "stay";
  readonly movedToCollection: DomainTypes.Collection | undefined;
  readonly updatedNote: DomainTypes.Note;
}

interface SaveNoteContext {
  readonly currentRoute: TableRoute;
  readonly deferredRowFocusNoteIdRef: LockedReferenceObject<number | undefined>;
  readonly navigateToTableRoute: (
    route: TableRouteInput,
    options?: { readonly replace?: boolean },
  ) => void;
  readonly setNotes: Dispatch<SetStateAction<readonly DomainTypes.Note[]>>;
  readonly setSelectedIds: Dispatch<SetStateAction<readonly number[]>>;
  readonly showToast: (message: LockedReactNode) => void;
  readonly slideshowRoute: (
    noteId: number | undefined,
    overrides?: Readonly<Partial<TableRoute>>,
  ) => TableRouteInput;
  readonly slideshowRouteActive: boolean;
}

interface EditorEscapeContext {
  readonly closeEditorRef: LockedReferenceObject<(() => void) | undefined>;
  readonly confirmOpenRef: LockedReferenceObject<boolean>;
  readonly editorImagePreviewOpenRef: LockedReferenceObject<boolean>;
  readonly editorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly guardEditorExit: (action: () => void) => void;
}

export default useNoteEditorController;
