import { type RefObject, useEffect, useEffectEvent, useRef } from "react";
import showcaseScreenModule, { type EditingNote } from "./showcase-screen";
import { useLocation, useNavigate } from "react-router-dom";
import type DomainTypes from "../types/domain";
import type { SaveSuccessResult } from "./note-form";
import type UiTypes from "../types/ui";
import apiModule from "./api";
import editableElementModule from "./editable-element";
import routesModule from "./routes";
import showcaseTreeModule from "./showcase-tree";

interface UseShowcaseNoteEditorOptions {
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly confirmOpen: boolean;
  readonly confirm: (options: {
    readonly title: string;
    readonly body: string;
    readonly confirmLabel?: string;
    readonly cancelLabel?: string;
  }) => Promise<boolean>;
  readonly showcaseId: number;
  readonly loading: boolean;
  readonly loadError: string;
  readonly onTreeLoaded: (nodes: readonly DomainTypes.ShowcaseNode[]) => void;
  readonly refreshShowcases?: () => Promise<void>;
  readonly toastHost:
    | LockedReferenceObject<UiTypes.ToastHandle | null>
    | undefined;
  readonly reportActionError: (error: unknown, fallback: string) => void;
}

// The shared Note editor over the canvas, named by `#edit/<noteId>` so a reload
// Lands back in it. The tree supplies the Collection the form scopes to and
// The card that takes focus when the overlay closes.
const {
    SHOWCASE_CARD_SELECTOR,
    findNodeById,
    focusShowcaseControl,
    showcaseCardSelector,
  } = showcaseScreenModule,
  { noteEditorHash, parseNoteEditorHash } = routesModule,
  { findNodeIdForNote } = showcaseTreeModule,
  { getShowcaseTree } = apiModule,
  { isEditableElement } = editableElementModule,
  resolveEditingNote = function resolveEditingNote(
    editingNoteId: number | undefined,
    nodes: readonly DomainTypes.ShowcaseNode[],
  ): EditingNote | undefined {
    if (editingNoteId === undefined) {
      return undefined;
    }

    const nodeId = findNodeIdForNote(nodes, editingNoteId);

    if (nodeId === undefined) {
      return undefined;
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
      return undefined;
    }
  },
  restoreShowcaseCardFocus = function restoreShowcaseCardFocus(
    sectionReference: LockedReferenceObject<LockedHTMLElement | null>,
    nodeId: number,
  ): void {
    const cardSelector = showcaseCardSelector(nodeId);
    let selector = SHOWCASE_CARD_SELECTOR;
    if (sectionReference.current?.querySelector(cardSelector)) {
      selector = cardSelector;
    }
    focusShowcaseControl(sectionReference, selector);
  },
  refreshShowcaseRail = async function refreshShowcaseRail(
    refreshShowcases?: () => Promise<void>,
  ): Promise<void> {
    const refresh = refreshShowcases?.();

    if (!refresh) {
      return;
    }

    try {
      await refresh;
    } catch {
      // A failed showcase rail refresh must not hide the saved tree.
    }
  },
  useShowcaseNoteEditor = function useShowcaseNoteEditor({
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
  }: UseShowcaseNoteEditorOptions): {
    closeNoteEditor: () => void;
    editingNote: EditingNote | undefined;
    guardNoteEditorExit: (action: () => void) => void;
    handleNoteEditorDirtyChange: (isDirty: boolean) => void;
    handleNoteSaved: ({ intent }: SaveSuccessResult) => Promise<void>;
    noteEditorOverlayRef: RefObject<HTMLElement | null>;
    openNoteEditor: (note?: DomainTypes.Note, nodeId?: number) => void;
  } {
    const location = useLocation(),
      navigate = useNavigate(),
      // Card to refocus when the overlay closes; not part of the URL.
      noteEditorReturnNodeIdReference = useRef<number | undefined>(undefined),
      noteEditorOverlayReference = useRef<HTMLElement | null>(null),
      noteEditorDirtyReference = useRef(false),
      handleNoteEditorDirtyChange = function handleNoteEditorDirtyChange(
        isDirty: boolean,
      ): void {
        noteEditorDirtyReference.current = isDirty;
      },
      editingNoteId = parseNoteEditorHash(location.hash),
      editingNote = resolveEditingNote(editingNoteId, nodes),
      navigateNoteEditor = function navigateNoteEditor(
        noteId: number | undefined,
        { replace = false }: { readonly replace?: boolean } = {},
      ): void {
        let hash = "";
        if (noteId !== undefined) {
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
        note?: DomainTypes.Note,
        nodeId?: number,
      ): void {
        if (note?.id === undefined || note.id === 0) {
          return;
        }

        noteEditorReturnNodeIdReference.current = nodeId;
        navigateNoteEditor(note.id);
      },
      closeNoteEditor = function closeNoteEditor(): void {
        navigateNoteEditor(undefined, { replace: true });
      },
      // Closing discards the form, so an edited Note asks first, with Keep editing
      // As the safe default, exactly like the Table screen's editor overlay.
      guardNoteEditorExit = function guardNoteEditorExit(
        action: () => void,
      ): void {
        if (confirmOpen) {
          return;
        }

        if (!noteEditorDirtyReference.current) {
          action();
          return;
        }

        void confirm({
          body: "Your changes will be lost.",
          cancelLabel: "Keep editing",
          confirmLabel: "Discard",
          title: "Discard changes?",
        }).then((isConfirmed: boolean) => {
          if (isConfirmed) {
            action();
          }
        });
      },
      handleNoteSaved = async function handleNoteSaved({
        intent,
      }: SaveSuccessResult): Promise<void> {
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
        void refreshShowcaseRail(refreshShowcases);
      };

    // Closing returns focus to the card the menu belonged to, so the canvas
    // Picks up where the collector left it. Opening from a `#edit/<noteId>` URL
    // Has no menu hand-off, so the tree-resolved card fills the gap.
    useEffect(() => {
      if (editingNote !== undefined) {
        noteEditorReturnNodeIdReference.current ??= editingNote.nodeId;
        return;
      }

      const nodeId = noteEditorReturnNodeIdReference.current;

      if (nodeId === undefined) {
        return;
      }

      noteEditorReturnNodeIdReference.current = undefined;
      restoreShowcaseCardFocus(sectionRef, nodeId);
    }, [editingNote, sectionRef]);

    // A `#edit/<noteId>` whose Note is not in this Showcase (deleted, or a stale
    // Bookmark) falls back to the canvas, matching a `?node=` that no longer
    // Resolves.
    useEffect(() => {
      if (
        loading ||
        loadError ||
        editingNoteId === undefined ||
        editingNote !== undefined
      ) {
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
      const handleEditorKeyDown = useEffectEvent(
        (event: LockedDOMKeyboardEvent) => {
          if (event.key !== "Escape" || confirmOpen) {
            return;
          }

          const { activeElement } = document;

          if (
            activeElement instanceof HTMLElement &&
            isEditableElement(activeElement) &&
            noteEditorOverlayReference.current?.contains(activeElement) === true
          ) {
            activeElement.blur();
            return;
          }

          guardNoteEditorExit(closeNoteEditor);
        },
      );

      useEffect(() => {
        if (editingNote !== undefined) {
          addEventListener("keydown", handleEditorKeyDown);
        }

        return (): void => {
          removeEventListener("keydown", handleEditorKeyDown);
        };
      }, [editingNote]);
    }

    return {
      closeNoteEditor,
      editingNote,
      guardNoteEditorExit,
      handleNoteEditorDirtyChange,
      handleNoteSaved,
      noteEditorOverlayRef: noteEditorOverlayReference,
      openNoteEditor,
    };
  };

export default useShowcaseNoteEditor;
