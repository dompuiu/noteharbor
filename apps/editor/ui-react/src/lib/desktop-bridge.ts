import type DesktopTypes from "../types/desktop";

// The browser build has no bridge; callers probe each method before use.
const getDesktopBridge = function getDesktopBridge():
    | DesktopTypes.NoteHarborDesktop
    | undefined {
    if (typeof window === "undefined") {
      return undefined;
    }

    const bridge = globalThis.noteHarborDesktop;
    if (!bridge || typeof bridge !== "object") {
      return undefined;
    }

    return bridge;
  },
  handleNoteEditorTextContextMenu = function handleNoteEditorTextContextMenu(
    event: LockedReactMouseEvent<
      LockedHTMLInputElement | LockedHTMLTextAreaElement
    >,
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
