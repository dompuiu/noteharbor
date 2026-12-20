import type { MouseEvent } from "react";
import type { NoteHarborDesktop } from "../types/desktop";

// The browser build has no bridge. The scrape launcher and the editor's text
// Menu both check the two methods they call before using it.
export const getDesktopBridge =
    function getDesktopBridge(): NoteHarborDesktop | null {
      if (typeof window === "undefined") {
        return null;
      }

      const bridge = window.noteHarborDesktop;
      if (
        !bridge ||
        typeof bridge.getScrapeBrowserStatus !== "function" ||
        typeof bridge.openScrapeBrowser !== "function"
      ) {
        return null;
      }

      return bridge;
    },
  handleNoteEditorTextContextMenu = function handleNoteEditorTextContextMenu(
    event: MouseEvent<HTMLInputElement | HTMLTextAreaElement>,
  ): void {
    const bridge = getDesktopBridge();

    if (!bridge || typeof bridge.showNoteEditorTextMenu !== "function") {
      return;
    }

    event.preventDefault();
    bridge.showNoteEditorTextMenu({
      hasSelection:
        event.currentTarget.selectionStart !== event.currentTarget.selectionEnd,
    });
  };
