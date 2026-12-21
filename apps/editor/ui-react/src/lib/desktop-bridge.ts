import type DesktopTypes from "../types/desktop";
import type { MouseEvent } from "react";

// The browser build has no bridge. The scrape launcher and the editor's text
// Menu both check the two methods they call before using it.
const getDesktopBridge = function getDesktopBridge():
    | DesktopTypes.NoteHarborDesktop
    | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }

    const bridge = globalThis.noteHarborDesktop;
    if (
      !bridge ||
      typeof bridge.getScrapeBrowserStatus !== "function" ||
      typeof bridge.openScrapeBrowser !== "function"
    ) {
      return undefined;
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
  },
  desktopBridgeModule = {
    getDesktopBridge,
    handleNoteEditorTextContextMenu,
  };

export default desktopBridgeModule;
