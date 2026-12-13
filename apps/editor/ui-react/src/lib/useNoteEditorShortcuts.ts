import { useEffect, useRef } from "react";
import { isEditableElement } from "./editableElement";
import type { SaveIntent } from "./noteForm";

interface UseNoteEditorShortcutsOptions {
  canNavigateNext: boolean;
  canNavigatePrevious: boolean;
  imagePreviewOpen: boolean;
  isCreateMode: boolean;
  loading: boolean;
  onAddBefore?: () => void;
  onDelete?: () => void;
  onNavigateNext?: () => void;
  onNavigatePrevious?: () => void;
  onSaveRequest: (intent: SaveIntent) => void;
  positionInvalid: boolean;
  saving: boolean;
  scrapeConflictOpen: boolean;
  shortcutsDisabled: boolean;
}

export function useNoteEditorShortcuts({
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
  const saveRequestRef = useRef(onSaveRequest);

  useEffect(() => {
    saveRequestRef.current = onSaveRequest;
  }, [onSaveRequest]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      // The Image popover is a layer of its own: while it is open the editor's
      // note walk would swap the note behind the scan the reader is
      // inspecting. The press still belongs to the WebView, so Alt+Left/Right
      // stays blocked from history navigation the same way it is below.
      if (imagePreviewOpen) {
        if (
          event.altKey &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.shiftKey &&
          (event.key === "ArrowLeft" || event.key === "ArrowRight")
        ) {
          event.preventDefault();
        }

        return;
      }

      // Note navigation is Alt+Arrow only. Everything else (typing, including
      // Shift+h/l capitals, caret movement, text selection) belongs to the
      // field, so Alt+arrows work with focus anywhere — inside a field too.
      // preventDefault also blocks the desktop WebView's Alt+Left/Right
      // history navigation while the editor is open.
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }

      const goNext = event.key === "ArrowRight";
      const goPrevious = event.key === "ArrowLeft";

      if (!goNext && !goPrevious) {
        return;
      }

      if (goNext) {
        if (!canNavigateNext) {
          return;
        }

        event.preventDefault();
        onNavigateNext?.();
        return;
      }

      if (!canNavigatePrevious) {
        return;
      }

      event.preventDefault();
      onNavigatePrevious?.();
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    canNavigateNext,
    canNavigatePrevious,
    imagePreviewOpen,
    onNavigateNext,
    onNavigatePrevious,
  ]);

  // The editor owns Ctrl/Cmd+S (save and stay), Ctrl/Cmd+Shift+S (save and
  // close), Ctrl/Cmd+D (delete), and Ctrl/Cmd+A (add before). The save keys
  // are the browser's "save page"; delete and add-before are pressed with no
  // field focused (inside a field Ctrl+A belongs to the text, as select-all).
  // The confirmation dialog, the scrape-conflict overlay, and the Image
  // popover take priority: while any is open the shortcuts are ignored.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.altKey || !(event.ctrlKey || event.metaKey)) {
        return;
      }

      const key = event.key.toLowerCase();

      if (key !== "s" && key !== "d" && key !== "a") {
        return;
      }

      if (scrapeConflictOpen || imagePreviewOpen) {
        return;
      }

      if (key === "a" && isEditableElement(event.target)) {
        return;
      }

      event.preventDefault();

      if (event.repeat || shortcutsDisabled || loading || saving) {
        return;
      }

      if (key === "s") {
        if (positionInvalid) {
          return;
        }

        saveRequestRef.current(event.shiftKey ? "return" : "stay");
        return;
      }

      if (isCreateMode) {
        return;
      }

      if (key === "d") {
        onDelete?.();
        return;
      }

      onAddBefore?.();
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    imagePreviewOpen,
    isCreateMode,
    loading,
    onAddBefore,
    onDelete,
    positionInvalid,
    saving,
    scrapeConflictOpen,
    shortcutsDisabled,
  ]);
}
