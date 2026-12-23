import { useEffect, useRef } from "react";
import type { SaveIntent } from "./note-form";
import editableElementModule from "./editable-element";
import useWindowShortcuts from "./use-window-shortcuts";

interface UseNoteEditorShortcutsOptions {
  readonly canNavigateNext: boolean;
  readonly canNavigatePrevious: boolean;
  readonly imagePreviewOpen: boolean;
  readonly isCreateMode: boolean;
  readonly loading: boolean;
  readonly onAddBefore?: () => void;
  readonly onDelete?: () => void;
  readonly onNavigateNext?: () => void;
  readonly onNavigatePrevious?: () => void;
  readonly onSaveRequest: (intent: SaveIntent) => void;
  readonly positionInvalid: boolean;
  readonly saving: boolean;
  readonly scrapeConflictOpen: boolean;
  readonly shortcutsDisabled: boolean;
}

interface NoteNavigationShortcutContext {
  readonly canNavigateNext: boolean;
  readonly canNavigatePrevious: boolean;
  readonly imagePreviewOpen: boolean;
  readonly onNavigateNext?: () => void;
  readonly onNavigatePrevious?: () => void;
}

interface EditorShortcutContext {
  readonly imagePreviewOpen: boolean;
  readonly isCreateMode: boolean;
  readonly loading: boolean;
  readonly onAddBefore?: () => void;
  readonly onDelete?: () => void;
  readonly positionInvalid: boolean;
  readonly requestSave: (intent: SaveIntent) => void;
  readonly saving: boolean;
  readonly scrapeConflictOpen: boolean;
  readonly shortcutsDisabled: boolean;
}

const { isEditableElement } = editableElementModule,
  blockImagePreviewArrow = function blockImagePreviewArrow(
    event: LockedDOMKeyboardEvent,
  ): void {
    // The Image popover is a layer of its own: while it is open the editor's
    // Note walk would swap the note behind the scan the reader is
    // Inspecting. The press still belongs to the WebView, so Alt+Left/Right
    // Stays blocked from history navigation the same way it is below.
    if (
      event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey &&
      (event.key === "ArrowLeft" || event.key === "ArrowRight")
    ) {
      event.preventDefault();
    }
  },
  runNavigationShortcut = function runNavigationShortcut(
    event: LockedDOMKeyboardEvent,
    canNavigate: boolean,
    onNavigate?: () => void,
  ): void {
    if (!canNavigate) {
      return;
    }

    event.preventDefault();
    onNavigate?.();
  },
  handleNoteNavigationShortcut = function handleNoteNavigationShortcut(
    event: LockedDOMKeyboardEvent,
    context: NoteNavigationShortcutContext,
  ): void {
    if (context.imagePreviewOpen) {
      blockImagePreviewArrow(event);
      return;
    }

    // Note navigation is Alt+Arrow only. Everything else (typing, including
    // Shift+h/l capitals, caret movement, text selection) belongs to the
    // Field, so Alt+arrows work with focus anywhere — inside a field too.
    // `preventDefault` also blocks the desktop WebView's Alt+Left/Right
    // History navigation while the editor is open.
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }

    if (event.key === "ArrowRight") {
      runNavigationShortcut(
        event,
        context.canNavigateNext,
        context.onNavigateNext,
      );
      return;
    }

    if (event.key === "ArrowLeft") {
      runNavigationShortcut(
        event,
        context.canNavigatePrevious,
        context.onNavigatePrevious,
      );
    }
  },
  resolveNonAddShortcutKey = function resolveNonAddShortcutKey(
    key: string,
  ): "d" | "s" | undefined {
    if (key === "d") {
      return "d";
    }
    if (key === "s") {
      return "s";
    }
    return undefined;
  },
  resolveEditorShortcutKey = function resolveEditorShortcutKey(
    event: LockedDOMKeyboardEvent,
    context: EditorShortcutContext,
  ): "a" | "d" | "s" | undefined {
    if (event.altKey || !(event.ctrlKey || event.metaKey)) {
      return undefined;
    }
    if (context.scrapeConflictOpen || context.imagePreviewOpen) {
      return undefined;
    }

    const key = event.key.toLowerCase();

    if (key === "a") {
      if (isEditableElement(event.target)) {
        return undefined;
      }
      return "a";
    }
    return resolveNonAddShortcutKey(key);
  },
  isEditorShortcutBlocked = function isEditorShortcutBlocked(
    event: LockedDOMKeyboardEvent,
    context: EditorShortcutContext,
  ): boolean {
    return (
      event.repeat ||
      context.shortcutsDisabled ||
      context.loading ||
      context.saving
    );
  },
  applySaveShortcut = function applySaveShortcut(
    event: LockedDOMKeyboardEvent,
    context: EditorShortcutContext,
  ): void {
    if (context.positionInvalid) {
      return;
    }

    let value: SaveIntent = "stay";
    if (event.shiftKey) {
      value = "return";
    }
    context.requestSave(value);
  },
  handleNonSaveShortcut = function handleNonSaveShortcut(
    key: "a" | "d",
    context: EditorShortcutContext,
  ): void {
    if (context.isCreateMode) {
      return;
    }

    if (key === "d") {
      context.onDelete?.();
      return;
    }

    context.onAddBefore?.();
  },
  handleEditorShortcut = function handleEditorShortcut(
    event: LockedDOMKeyboardEvent,
    context: EditorShortcutContext,
  ): void {
    const key = resolveEditorShortcutKey(event, context);

    if (!key) {
      return;
    }

    event.preventDefault();

    if (isEditorShortcutBlocked(event, context)) {
      return;
    }

    if (key === "s") {
      applySaveShortcut(event, context);
      return;
    }

    handleNonSaveShortcut(key, context);
  },
  useNoteEditorShortcuts = function useNoteEditorShortcuts({
    canNavigateNext,
    canNavigatePrevious,
    imagePreviewOpen,
    isCreateMode,
    loading,
    onAddBefore,
    onDelete,
    onNavigateNext,
    onNavigatePrevious,
    onSaveRequest,
    positionInvalid,
    saving,
    scrapeConflictOpen,
    shortcutsDisabled,
  }: UseNoteEditorShortcutsOptions): void {
    const saveRequestReference = useRef(onSaveRequest);

    useEffect(() => {
      saveRequestReference.current = onSaveRequest;
    }, [onSaveRequest]);

    useWindowShortcuts([
      // Note navigation runs first, exactly as its effect ran before the save
      // Keys: Alt+Left/Right while an image is open only blocks the WebView's
      // History move.
      (event): void => {
        handleNoteNavigationShortcut(event, {
          canNavigateNext,
          canNavigatePrevious,
          imagePreviewOpen,
          onNavigateNext,
          onNavigatePrevious,
        });
      },
      // The editor owns Ctrl/Cmd+S (save and stay), Ctrl/Cmd+Shift+S (save and
      // Close), Ctrl/Cmd+D (delete), and Ctrl/Cmd+A (add before). The save keys
      // Are the browser's "save page"; delete and add-before are pressed with no
      // Field focused (inside a field Ctrl+A belongs to the text, as select-all).
      // The confirmation dialog, the scrape-conflict overlay, and the Image
      // Popover take priority: while any is open the shortcuts are ignored.
      (event): void => {
        handleEditorShortcut(event, {
          imagePreviewOpen,
          isCreateMode,
          loading,
          onAddBefore,
          onDelete,
          positionInvalid,
          requestSave: (intent) => {
            saveRequestReference.current(intent);
          },
          saving,
          scrapeConflictOpen,
          shortcutsDisabled,
        });
      },
    ]);
  };

export default useNoteEditorShortcuts;
