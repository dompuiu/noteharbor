import { useCallback, useRef } from "react";
import type {
  Dispatch,
  ReactNode,
  RefObject,
  SetStateAction,
} from "react";
import { dropNoteAndRenumber } from "./noteRows";
import {
  emptyTableRoute,
  isCreateRoute,
} from "./tableRoute";
import type { TableRoute, TableRouteInput } from "./tableRoute";
import type { Collection, Note } from "../types/domain";

interface ConfirmOptions {
  body?: string;
  cancelLabel?: string;
  children?: ReactNode;
  confirmLabel?: string;
  title: string;
}

interface UseNoteEditorControllerOptions {
  confirmOpenRef: RefObject<boolean>;
  currentRoute: TableRoute;
  currentRouteRef: RefObject<TableRoute | null>;
  deferredRowFocusNoteIdRef: RefObject<number | null>;
  editingNoteId: number | null;
  editorCloseFocusRef: RefObject<{ noteId: number | null } | null>;
  editorList: Note[];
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
  editingNoteId,
  editorCloseFocusRef,
  editorList,
  editorOverlayRef,
  handleDeleteNote,
  isNewCollection,
  lastRowFocusNoteIdRef,
  navigateToTableRoute,
  orderedNotes,
  requestConfirmation,
  setActionError,
  setNotes,
  setSelectedIds,
  setSlideshowNotes,
  showToast,
  slideshowRoute,
  slideshowRouteActive,
}: UseNoteEditorControllerOptions) {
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
    requestConfirmation({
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
    const target = editorList[position - 1];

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
      showToast(
        toastMessage ?? `Moved to ${movedToCollection.name}.`,
      );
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
    closeEditorRef,
    editorDirtyRef,
    editorImagePreviewOpenRef,
    guardEditorExit,
    handleAddBeforeEditingNote,
    handleDeleteEditingNote,
    handleEditorDirtyChange,
    handleEditorImagePreviewChange,
    handleSaveEditedNote,
    jumpEditorToPosition,
    navigateToAdjacentEdit,
    openCreateNote,
    openCreateNoteAfter,
    openCreateNoteBefore,
    openCreateNoteOverSlideshow,
    openEditor,
    resetEditorOverlayScroll,
  };
}
