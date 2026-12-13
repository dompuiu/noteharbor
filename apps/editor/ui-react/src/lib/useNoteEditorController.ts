import { useCallback, useEffect, useRef } from "react";
import type { Dispatch, ReactNode, RefObject, SetStateAction } from "react";
import { isEditableElement } from "./editableElement";
import { dropNoteAndRenumber } from "./noteRows";
import { emptyTableRoute, isCreateRoute, isEditNoteRoute } from "./tableRoute";
import type { TableRoute, TableRouteInput } from "./tableRoute";
import type { Collection, Note } from "../types/domain";

interface ConfirmOptions {
  body?: string;
  cancelLabel?: string;
  children?: ReactNode;
  confirmLabel?: string;
  title: string;
}

function createSlotFor(
  list: Note[],
  referenceId: number | null,
  mode: "after" | "before" | "end",
): number {
  if (referenceId == null) {
    return list.length;
  }

  const referenceIndex = list.findIndex((note) => note.id === referenceId);

  if (referenceIndex < 0) {
    return list.length;
  }

  return mode === "after" ? referenceIndex + 1 : referenceIndex;
}

// The note at `index` in the editor's list, wrapping around the ends (only the
// Note editor wraps; the Table screen keeps its clamps).
function noteAtWrappedIndex(list: Note[], index: number): Note {
  const length = list.length;
  return list[((index % length) + length) % length];
}

interface EditorNeighbours {
  next: number | null;
  previous: number | null;
}

function editorNeighbours(
  list: Note[],
  createSlotIndex: number,
  editingIndex: number,
): EditorNeighbours {
  if (createSlotIndex >= 0) {
    if (!list.length) {
      return { previous: null, next: null };
    }

    // The incoming Note would sit at `createSlotIndex`; "next" is the note
    // it lands before, or the first Note when it lands at the end.
    return {
      previous: noteAtWrappedIndex(list, createSlotIndex - 1).id,
      next: noteAtWrappedIndex(list, createSlotIndex).id,
    };
  }

  if (editingIndex >= 0 && list.length > 1) {
    return {
      previous: noteAtWrappedIndex(list, editingIndex - 1).id,
      next: noteAtWrappedIndex(list, editingIndex + 1).id,
    };
  }

  return { previous: null, next: null };
}

interface UseNoteEditorControllerOptions {
  confirmOpenRef: RefObject<boolean>;
  currentRoute: TableRoute;
  currentRouteRef: RefObject<TableRoute | null>;
  deferredRowFocusNoteIdRef: RefObject<number | null>;
  editorCloseFocusRef: RefObject<{ noteId: number | null } | null>;
  editorOverlayRef: RefObject<HTMLElement | null>;
  handleDeleteNote: (
    noteId: number,
    options?: { fromSlideshow?: boolean },
  ) => Promise<boolean>;
  isNewCollection: boolean;
  lastRowFocusNoteIdRef: RefObject<number | null>;
  navigateToTableRoute: (
    route: TableRouteInput,
    options?: { replace?: boolean },
  ) => void;
  // The unfiltered list: a create link's reference note may be filtered out of
  // the table and still have to keep its placement.
  notes: Note[];
  orderedNotes: Note[];
  requestConfirmation: (options: ConfirmOptions) => Promise<boolean>;
  setActionError: (message: string) => void;
  setNotes: Dispatch<SetStateAction<Note[]>>;
  setSelectedIds: Dispatch<SetStateAction<number[]>>;
  setSlideshowNotes: Dispatch<SetStateAction<Note[]>>;
  showToast: (message: ReactNode) => void;
  slideshowRoute: (
    noteId: number | null,
    overrides?: Partial<TableRoute>,
  ) => TableRouteInput;
  slideshowNotes: Note[];
  slideshowRouteActive: boolean;
}

// The Note editor's navigation: which URL opens which note, the discard guard
// every exit shares, where focus returns on close, and how a save lands back on
// the table or the slideshow.
export function useNoteEditorController({
  confirmOpenRef,
  currentRoute,
  currentRouteRef,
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
  setSlideshowNotes,
  showToast,
  slideshowNotes,
  slideshowRoute,
  slideshowRouteActive,
}: UseNoteEditorControllerOptions) {
  const creatingNote = isCreateRoute(currentRoute);
  const editingNoteId = isEditNoteRoute(currentRoute)
    ? currentRoute.noteId
    : null;
  // The editor is a modal overlay: while it is open, the table and the
  // slideshow behind it must not be reachable, so a stray Tab cannot click
  // "Edit note", the toolbar, or a row and discard unsaved work silently.
  const editorOverlayOpen = Boolean(editingNoteId || creatingNote);
  const createAfterId =
    creatingNote &&
    currentRoute.afterId &&
    notes.some((note) => note.id === currentRoute.afterId)
      ? currentRoute.afterId
      : null;
  const createBeforeId =
    creatingNote &&
    currentRoute.beforeId &&
    notes.some((note) => note.id === currentRoute.beforeId)
      ? currentRoute.beforeId
      : null;
  const createOverlayReferenceId =
    creatingNote &&
    currentRoute.overlayCreate &&
    slideshowNotes.some((note) => note.id === currentRoute.noteId)
      ? currentRoute.noteId
      : null;
  const createPositionReferenceId =
    createAfterId ?? createBeforeId ?? createOverlayReferenceId;
  const createPositionMode: "after" | "before" | "end" = createAfterId
    ? "after"
    : createPositionReferenceId
      ? "before"
      : "end";
  // The Note editor counts and navigates within the list it was opened from:
  // the slideshow's frozen list when opened over it, the current table view
  // otherwise. This is what makes "5" mean the same thing in both places.
  const editorList =
    slideshowRouteActive && slideshowNotes.length
      ? slideshowNotes
      : orderedNotes;
  const editingNoteIndex = editingNoteId
    ? editorList.findIndex((note) => note.id === editingNoteId)
    : -1;
  // Where the incoming Note will sit: before or after the reference Note, or
  // at the end of the list.
  const createSlotIndex = creatingNote
    ? createSlotFor(editorList, createPositionReferenceId, createPositionMode)
    : -1;
  // The arrows and typed jumps move relative to that slot, wrapping around the
  // ends exactly as edit mode does.
  const editorNavigation = editorNeighbours(
    editorList,
    createSlotIndex,
    editingNoteIndex,
  );
  const previousEditingNoteId = editorNavigation.previous;
  const nextEditingNoteId = editorNavigation.next;
  const currentEditingNotePosition =
    editingNoteIndex >= 0 ? editingNoteIndex + 1 : null;
  const totalNotesInEditorList = editorList.length;

  const editorDirtyRef = useRef<boolean>(false);
  // Whether the Note editor's Image popover is the layer holding Escape.
  const editorImagePreviewOpenRef = useRef<boolean>(false);
  const closeEditorRef = useRef<(() => void) | null>(null);

  const handleEditorDirtyChange = useCallback((dirty: boolean) => {
    editorDirtyRef.current = dirty;
  }, []);
  const handleEditorImagePreviewChange = useCallback((open: boolean) => {
    editorImagePreviewOpenRef.current = open;
  }, []);

  function openEditor(noteId: number) {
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
  }

  function openCreateNote() {
    if (isNewCollection) {
      return;
    }

    setActionError("");
    navigateToTableRoute({ kind: "create", beforeId: null });
  }

  function openCreateNoteBefore(referenceNoteId: number) {
    if (isNewCollection) {
      return;
    }

    setActionError("");
    navigateToTableRoute({ kind: "create", beforeId: referenceNoteId });
  }

  // The create route carries the exact placement the user picked: "after" for
  // Insert note below (and the `a` shortcut), "before" for Add before. The
  // Position selector in the Note editor shows that same relationship rather
  // than translating it into a different reference note.
  function openCreateNoteAfter(referenceNoteId: number) {
    if (isNewCollection) {
      return;
    }

    setActionError("");
    navigateToTableRoute({ kind: "create", afterId: referenceNoteId });
  }

  function openCreateNoteOverSlideshow(referenceNoteId: number) {
    if (isNewCollection) {
      return;
    }

    setActionError("");
    navigateToTableRoute(
      slideshowRoute(referenceNoteId, { overlayCreate: true }),
    );
  }

  // Guarded exits share one prompt: navigating to another Note and closing
  // the editor both throw away whatever the form holds, so both ask the same
  // question. "Keep editing" is the default, and the copy names what is
  // about to be lost.
  function guardEditorExit(action: () => void) {
    if (confirmOpenRef.current) {
      return;
    }

    if (!editorDirtyRef.current) {
      action();
      return;
    }

    const route = currentRouteRef.current ?? emptyTableRoute();
    const isCreate = isCreateRoute(route);
    void requestConfirmation({
      title: isCreate ? "Discard new note?" : "Discard changes?",
      body: isCreate
        ? "Your new note will be lost."
        : "Your changes will be lost.",
      cancelLabel: "Keep editing",
      confirmLabel: "Discard",
    }).then((confirmed) => {
      if (confirmed) {
        action();
      }
    });
  }

  function navigateToAdjacentEdit(nextNoteId: number | null) {
    if (!nextNoteId) {
      return;
    }

    editorDirtyRef.current = false;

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
  }

  function jumpEditorToPosition(position: number) {
    const target = editorList.at(position - 1);

    if (!target) {
      return;
    }

    guardEditorExit(() => navigateToAdjacentEdit(target.id));
  }

  function editorCloseFocusNoteId() {
    // An edit shows the note it is acting on, including after stepping
    // through notes with the previous/next arrows. A create has no note of
    // its own, so it returns to the row the user was on. Either way, a
    // target that no longer exists (moved to another collection, filtered
    // out) falls back to the first row.
    const preferred = editingNoteId ?? lastRowFocusNoteIdRef.current;

    if (
      preferred != null &&
      orderedNotes.some((note) => note.id === preferred)
    ) {
      return preferred;
    }

    return orderedNotes[0]?.id ?? null;
  }

  function closeEditor() {
    editorDirtyRef.current = false;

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
    // record the row now and let the overlay effect focus it once the table is
    // no longer inert. Focusing here would be refused and leave <body> active.
    editorCloseFocusRef.current = { noteId: editorCloseFocusNoteId() };
    navigateToTableRoute(emptyTableRoute(), { replace: true });
  }

  closeEditorRef.current = closeEditor;

  function resetEditorOverlayScroll() {
    if (editorOverlayRef.current) {
      editorOverlayRef.current.scrollTop = 0;
    }
  }

  useEffect(() => {
    if (!editorOverlayOpen) {
      return undefined;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") {
        return;
      }

      // While a confirmation is open, Escape belongs to the dialog.
      if (confirmOpenRef.current) {
        return;
      }

      // A focused field gets the first Escape: blurring it keeps the user in
      // the editor, so closing the screen takes a second press.
      const activeElement = document.activeElement;

      // The editor's Image popover is a layer above the editor and owns
      // Escape while it is open, whoever holds focus: the press must close
      // the preview rather than the draft underneath.
      if (editorImagePreviewOpenRef.current) {
        return;
      }

      const fieldFocused =
        isEditableElement(activeElement) &&
        editorOverlayRef.current?.contains(activeElement);

      if (fieldFocused && activeElement instanceof HTMLElement) {
        activeElement.blur();
        return;
      }

      guardEditorExit(() => closeEditorRef.current?.());
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
    // The handler reads the latest refs and the confirm callback; only the
    // overlay being open changes the keymap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorOverlayOpen]);

  useEffect(() => {
    if (!editorOverlayOpen) {
      return undefined;
    }

    const frameId = window.requestAnimationFrame(() => {
      if (editorOverlayRef.current) {
        editorOverlayRef.current.scrollTop = 0;
      }
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [editorOverlayOpen, editorOverlayRef]);

  function handleSaveEditedNote(
    updatedNote: Note,
    reorderedNotes: Note[] | null,
    movedToCollection: Collection | null | undefined,
    intent: "return" | "stay" = "return",
    toastMessage: string | null = null,
  ) {
    editorDirtyRef.current = false;

    if (movedToCollection) {
      // The note now belongs to a different collection — it no longer
      // belongs in this view, so drop it instead of merging it in.
      // Renumber like a delete: the backend closes the source gap the same
      // way, so the ID column must not keep stale values.
      setNotes((current) => dropNoteAndRenumber(current, updatedNote.id));
      setSelectedIds((current) =>
        current.filter((id) => id !== updatedNote.id),
      );
      setSlideshowNotes((current) =>
        dropNoteAndRenumber(current, updatedNote.id),
      );
      showToast(toastMessage ?? `Moved to ${movedToCollection.name}.`);
    } else if (reorderedNotes) {
      setNotes(reorderedNotes);
      setSlideshowNotes((current) => {
        if (!current.length) {
          return current;
        }

        const slideshowIds = new Set(current.map((note) => note.id));
        return reorderedNotes.filter((note) => slideshowIds.has(note.id));
      });
    } else {
      setNotes((current) => {
        const noteExists = current.some((note) => note.id === updatedNote.id);

        if (noteExists) {
          return current.map((note) =>
            note.id === updatedNote.id ? updatedNote : note,
          );
        }

        return [...current, updatedNote];
      });
      setSlideshowNotes((current) => {
        if (!current.length) {
          return current;
        }

        const noteExists = current.some((note) => note.id === updatedNote.id);
        if (!noteExists) return current;

        return current.map((note) =>
          note.id === updatedNote.id ? updatedNote : note,
        );
      });
    }

    // Save and stay keeps the editor open on the saved Note: a create
    // switches into edit mode on the Note it just made, rather than clearing
    // the form, so another Note is one "Add" away.
    if (intent === "stay" && !movedToCollection) {
      if (slideshowRouteActive) {
        navigateToTableRoute(
          slideshowRoute(updatedNote.id, {
            overlayEdit: true,
            previewKind: currentRoute.previewKind,
          }),
          { replace: true },
        );
      } else {
        navigateToTableRoute(
          { kind: "edit", noteId: updatedNote.id },
          { replace: true },
        );
      }
      return;
    }

    if (!movedToCollection && slideshowRouteActive) {
      navigateToTableRoute(
        slideshowRoute(updatedNote.id, {
          previewKind: currentRoute.previewKind,
        }),
        { replace: true },
      );
      return;
    }

    // A saved note is the row to return to: a create appends it, an edit
    // replaces it in place (possibly at a new sort position). When the save
    // took the note out of this view — moved to another collection, or it
    // fell out of the filter — the request is dropped, unless it emptied the
    // view, in which case the deferred focus falls back to the anchor.
    deferredRowFocusNoteIdRef.current = updatedNote.id;

    navigateToTableRoute(emptyTableRoute(), { replace: true });
  }

  // The editor's Delete removes the note it is showing. The landing is owned by
  // handleDeleteNote: it records the intended slide and lets the route-sync
  // effect move there, so the delete never races the effect with a second
  // route write.
  async function handleDeleteEditingNote() {
    if (editingNoteId == null) {
      return;
    }

    // Clear the dirty flag for the hand-off so closing the editor cannot trip
    // the discard guard; restore it if the delete is cancelled or fails.
    const wasDirty = editorDirtyRef.current;
    editorDirtyRef.current = false;

    const deleted = await handleDeleteNote(editingNoteId, {
      fromSlideshow: slideshowRouteActive,
    });

    if (!deleted) {
      editorDirtyRef.current = wasDirty;
    }
  }

  // The editor's Add before opens create mode positioned ahead of the note
  // being edited, in whichever screen the editor was opened over. Opening the
  // form discards unsaved changes, so it goes through the same guard as the
  // other exits.
  function handleAddBeforeEditingNote() {
    if (editingNoteId == null) {
      return;
    }

    guardEditorExit(() => {
      if (slideshowRouteActive) {
        openCreateNoteOverSlideshow(editingNoteId);
        return;
      }

      openCreateNoteBefore(editingNoteId);
    });
  }

  return {
    closeEditor,
    createPositionMode,
    createPositionReferenceId,
    creatingNote,
    currentEditingNotePosition,
    editingNoteId,
    editorOverlayOpen,
    closeEditorRef,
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
