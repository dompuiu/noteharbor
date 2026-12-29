/* oxlint-disable typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-boolean-name -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
import type DesktopTypes from "../types/desktop";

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
  isTextSelectionState = function isTextSelectionState(event: Event): boolean {
    const { target } = event;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement
    ) {
      return target.selectionStart !== target.selectionEnd;
    }
    return false;
  },
  handleNoteEditorTextContextMenu = function handleNoteEditorTextContextMenu(
    event: LockedDOMMouseEvent,
  ): void {
    const bridge = getDesktopBridge();

    if (!bridge || typeof bridge.showNoteEditorTextMenu !== "function") {
      return;
    }

    event.preventDefault();
    bridge.showNoteEditorTextMenu({
      hasSelection: isTextSelectionState(event as unknown as Event),
    });
  },
  desktopBridgeModule = {
    getDesktopBridge,
    handleNoteEditorTextContextMenu,
  };

export default desktopBridgeModule;
