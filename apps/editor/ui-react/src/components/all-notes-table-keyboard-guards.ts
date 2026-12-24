import type AllNotesTableTypes from "./all-notes-table.types";

type FilterBarHandle = AllNotesTableTypes["FilterBarHandle"];
type TableFind = AllNotesTableTypes["TableFind"];

interface ShouldIgnoreAllNotesKeyOptions {
  readonly event: LockedDOMKeyboardEvent;
  readonly find: TableFind;
  readonly showShortcutsHelp: boolean;
  readonly slideshowActive: boolean;
}

interface DoesHandleAllNotesShortcutsOptions {
  readonly editable: boolean;
  readonly event: LockedDOMKeyboardEvent;
  readonly filterBarRef: LockedReferenceObject<FilterBarHandle | null>;
  readonly setShowShortcutsHelp: (isOpen: boolean) => void;
}

const isSidebarTarget = function isSidebarTarget(
    target: LockedEventTarget | undefined,
  ): boolean {
    return Boolean(target instanceof Element && target.closest("#app-sidebar"));
  },
  doesOverlayOwnKeys = function doesOverlayOwnKeys(
    target: LockedEventTarget | undefined,
  ): boolean {
    return (
      (target instanceof Element &&
        Boolean(
          target.closest(
            "[role='dialog'], [role='menu'], [role='listbox'], .shortcuts-panel",
          ),
        )) ||
      Boolean(document.querySelector("[role='menu'], [role='listbox']"))
    );
  },
  shouldIgnoreAllNotesKey = function shouldIgnoreAllNotesKey({
    event,
    find,
    showShortcutsHelp,
    slideshowActive,
  }: ShouldIgnoreAllNotesKeyOptions): boolean {
    if (
      slideshowActive ||
      showShortcutsHelp ||
      doesOverlayOwnKeys(event.target ?? undefined) ||
      find.handleShortcut(event)
    ) {
      return true;
    }

    return isSidebarTarget(event.target ?? undefined);
  },
  doesHandleAllNotesHelpShortcut = function doesHandleAllNotesHelpShortcut(
    event: LockedDOMKeyboardEvent,
    isEditable: boolean,
    setShowShortcutsHelp: (isOpen: boolean) => void,
  ): boolean {
    if (event.key === "?" && !isEditable) {
      event.preventDefault();
      setShowShortcutsHelp(true);
      return true;
    }
    return false;
  },
  doesHandleAllNotesFocusShortcut = function doesHandleAllNotesFocusShortcut(
    event: LockedDOMKeyboardEvent,
    isEditable: boolean,
    filterBarReference: LockedReferenceObject<FilterBarHandle | null>,
  ): boolean {
    if (event.key === "/" && !isEditable) {
      event.preventDefault();
      filterBarReference.current?.focus();
      return true;
    }
    return false;
  },
  doesHandleAllNotesShortcuts = function doesHandleAllNotesShortcuts({
    editable,
    event,
    filterBarRef,
    setShowShortcutsHelp,
  }: DoesHandleAllNotesShortcutsOptions): boolean {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      doesHandleAllNotesHelpShortcut(event, editable, setShowShortcutsHelp) ||
      doesHandleAllNotesFocusShortcut(event, editable, filterBarRef)
    ) {
      return true;
    }

    return editable;
  },
  allNotesTableKeyboardGuardsModule = {
    doesHandleAllNotesShortcuts,
    shouldIgnoreAllNotesKey,
  };

export default allNotesTableKeyboardGuardsModule;
