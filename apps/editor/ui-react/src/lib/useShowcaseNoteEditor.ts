import { useCallback, useEffect, useEffectEvent, useMemo, useRef } from "react";
import type { RefObject } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getShowcaseTree } from "./api";
import { isEditableElement } from "./editableElement";
import { findNodeIdForNote } from "./showcaseTree";
import {
  findNodeById,
  focusShowcaseControl,
  SHOWCASE_CARD_SELECTOR,
  showcaseCardSelector,
} from "./showcaseScreen";
import type { EditingNote } from "./showcaseScreen";
import { noteEditorHash, parseNoteEditorHash } from "./routes";
import type { ToastHandle } from "../types/ui";
import type { Collection, Note, ShowcaseNode } from "../types/domain";

interface UseShowcaseNoteEditorOptions {
  nodes: ShowcaseNode[];
  sectionRef: RefObject<HTMLElement | null>;
  confirmOpen: boolean;
  confirm: (options: {
    title: string;
    body: string;
    confirmLabel?: string;
    cancelLabel?: string;
  }) => Promise<boolean>;
  showcaseId: number;
  loading: boolean;
  loadError: string;
  onTreeLoaded: (nodes: ShowcaseNode[]) => void;
  refreshShowcases?: () => Promise<void>;
  toastHost: RefObject<ToastHandle | null> | null;
  reportActionError: (error: unknown, fallback: string) => void;
}

// The shared Note editor over the canvas, named by `#edit/<noteId>` so a reload
// Lands back in it. The tree supplies the Collection the form scopes to and
// The card that takes focus when the overlay closes.
export const useShowcaseNoteEditor = function useShowcaseNoteEditor({
  nodes,
  sectionRef,
  confirmOpen,
  confirm,
  showcaseId,
  loading,
  loadError,
  onTreeLoaded,
  refreshShowcases,
  toastHost,
  reportActionError,
}: UseShowcaseNoteEditorOptions) {
  const location = useLocation(),
    navigate = useNavigate(),
    // Card to refocus when the overlay closes; not part of the URL.
    noteEditorReturnNodeIdRef = useRef<number | null>(null),
    noteEditorOverlayRef = useRef<HTMLElement | null>(null),
    noteEditorDirtyRef = useRef(false),
    handleNoteEditorDirtyChange = useCallback((dirty: boolean) => {
      noteEditorDirtyRef.current = dirty;
    }, []),
    editingNoteId = parseNoteEditorHash(location.hash),
    editingNote = useMemo<EditingNote | null>(() => {
      if (editingNoteId == null) {
        return null;
      }

      const nodeId = findNodeIdForNote(nodes, editingNoteId);

      if (nodeId == null) {
        return null;
      }

      {
        const note = findNodeById(nodes, nodeId)?.note;

        if (note) {
          return {
            collectionId: note.collection_id,
            id: editingNoteId,
            nodeId,
          };
        }
        return null;
      }
    }, [editingNoteId, nodes]);

  let navigateNoteEditor = function navigateNoteEditor(
      noteId: number | null,
      { replace = false }: { replace?: boolean } = {},
    ) {
      let hash;
      if (noteId == null) {
        hash = "";
      } else {
        hash = noteEditorHash(noteId);
      }

      void navigate(
        {
          hash,
          pathname: location.pathname,
          search: location.search,
        },
        { replace },
      );
    },
    openNoteEditor = function openNoteEditor(
      note: Note | null,
      nodeId: number | null = null,
    ) {
      if (!note?.id) {
        return;
      }

      noteEditorReturnNodeIdRef.current = nodeId;
      navigateNoteEditor(note.id);
    },
    closeNoteEditor = function closeNoteEditor() {
      navigateNoteEditor(null, { replace: true });
    },
    // Closing discards the form, so an edited Note asks first, with Keep editing
    // As the safe default, exactly like the Table screen's editor overlay.
    guardNoteEditorExit = function guardNoteEditorExit(action: () => void) {
      if (confirmOpen) {
        return;
      }

      if (!noteEditorDirtyRef.current) {
        action();
        return;
      }

      void confirm({
        body: "Your changes will be lost.",
        cancelLabel: "Keep editing",
        confirmLabel: "Discard",
        title: "Discard changes?",
      }).then((confirmed: boolean) => {
        if (confirmed) {
          action();
        }
      });
    },
    handleNoteSaved = async function handleNoteSaved(
      _savedNote: Note,
      _reorderedNotes: Note[] | null,
      _collection: Collection | null | undefined,
      intent = "return",
    ) {
      // Save and stay keeps the editor open on the saved Note, matching the
      // Table screen; the form's own live region reports that save. Only a
      // Return closes the overlay and adds the toast.
      if (intent !== "stay") {
        closeNoteEditor();
        toastHost?.current?.show("Note saved", "success");
      }

      try {
        const tree = await getShowcaseTree(showcaseId);
        onTreeLoaded(tree.nodes);
      } catch (error) {
        reportActionError(error, "Could not refresh the showcase.");
      }

      // A save can change what the showcase list row counts: a catalog showcase
      // Prints owned over total entries, so toggling a note's ownership here has
      // To reach the rail's badge as well as the canvas. The tree above repaints
      // The cards; this keeps the collapsed row in step with them.
      refreshShowcases?.().catch(() => {});
    };

  // Closing returns focus to the card the menu belonged to, so the canvas
  // Picks up where the collector left it. Opening from a `#edit/<noteId>` URL
  // Has no menu hand-off, so the tree-resolved card fills the gap.
  useEffect(() => {
    if (editingNote != null) {
      if (noteEditorReturnNodeIdRef.current == null) {
        noteEditorReturnNodeIdRef.current = editingNote.nodeId;
      }
      return;
    }

    const nodeId = noteEditorReturnNodeIdRef.current;

    if (nodeId == null) {
      return;
    }

    noteEditorReturnNodeIdRef.current = null;
    {
      const cardSelector = showcaseCardSelector(nodeId);
      let selector;
      if (sectionRef.current?.querySelector(cardSelector)) {
        selector = cardSelector;
      } else {
        selector = SHOWCASE_CARD_SELECTOR;
      }

      focusShowcaseControl(sectionRef, selector);
    }
  }, [editingNote, sectionRef]);

  // A `#edit/<noteId>` whose Note is not in this Showcase (deleted, or a stale
  // Bookmark) falls back to the canvas, matching a `?node=` that no longer
  // Resolves.
  useEffect(() => {
    if (loading || loadError || editingNoteId == null || editingNote != null) {
      return;
    }

    void navigate(
      {
        hash: "",
        pathname: location.pathname,
        search: location.search,
      },
      { replace: true },
    );
  }, [
    editingNote,
    editingNoteId,
    loadError,
    loading,
    location.pathname,
    location.search,
    navigate,
  ]);

  // Escape belongs to the editor while it is open: a focused field gets the
  // First press (blur keeps the collector in the editor), and a second press
  // Asks to discard or closes an untouched form.
  {
    const handleEditorKeyDown = useEffectEvent((event: KeyboardEvent) => {
      if (event.key !== "Escape" || confirmOpen) {
        return;
      }

      const { activeElement } = document;

      if (
        activeElement instanceof HTMLElement &&
        isEditableElement(activeElement) &&
        noteEditorOverlayRef.current?.contains(activeElement)
      ) {
        activeElement.blur();
        return;
      }

      guardNoteEditorExit(closeNoteEditor);
    });

    useEffect(() => {
      if (editingNote == null) {
        return;
      }

      window.addEventListener("keydown", handleEditorKeyDown);

      return () => window.removeEventListener("keydown", handleEditorKeyDown);
    }, [editingNote]);
  }

  return {
    closeNoteEditor,
    editingNote,
    guardNoteEditorExit,
    handleNoteEditorDirtyChange,
    handleNoteSaved,
    noteEditorOverlayRef,
    openNoteEditor,
  };
};
