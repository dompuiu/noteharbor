import type AllNotesTableTypes from "./all-notes-table.types";
import allNotesTableKeyboardGuardsModule from "./all-notes-table-keyboard-guards";
import allNotesTableKeyboardNavigationModule from "./all-notes-table-keyboard-navigation";
import editableElementModule from "../lib/editable-element";
import { useEffect } from "react";

type AllNotesKeyContext = AllNotesTableTypes["AllNotesKeyContext"];

const { isEditableElement } = editableElementModule,
  { doesHandleAllNotesShortcuts, shouldIgnoreAllNotesKey } =
    allNotesTableKeyboardGuardsModule,
  { handleAllNotesNavigationKey } = allNotesTableKeyboardNavigationModule,
  handleAllNotesKeyDown = function handleAllNotesKeyDown(
    event: LockedDOMKeyboardEvent,
    context: AllNotesKeyContext,
  ): void {
    const {
      columnPan,
      cursor,
      filterBarRef,
      find,
      hasActiveFilters,
      onClearFilters,
      setShowShortcutsHelp,
      showShortcutsHelp,
      slideshowActive,
      tableFocusAnchorRef,
    } = context;

    if (
      shouldIgnoreAllNotesKey({
        event,
        find,
        showShortcutsHelp,
        slideshowActive,
      })
    ) {
      return;
    }

    {
      const editable = isEditableElement(event.target);

      if (
        doesHandleAllNotesShortcuts({
          editable,
          event,
          filterBarRef,
          setShowShortcutsHelp,
        })
      ) {
        return;
      }

      handleAllNotesNavigationKey({
        columnPan,
        cursor,
        event,
        filterBarRef,
        hasActiveFilters,
        onClearFilters,
        tableFocusAnchorRef,
      });
    }
  },
  useAllNotesKeydown = function useAllNotesKeydown(
    context: AllNotesKeyContext,
  ): void {
    const {
      columnPan,
      cursor,
      filterBarRef,
      find,
      hasActiveFilters,
      onClearFilters,
      setShowShortcutsHelp,
      showShortcutsHelp,
      slideshowActive,
      tableFocusAnchorRef,
    } = context;

    useEffect(() => {
      const handleKeyDown = (event: LockedDOMKeyboardEvent): void => {
        handleAllNotesKeyDown(event, {
          columnPan,
          cursor,
          filterBarRef,
          find,
          hasActiveFilters,
          onClearFilters,
          setShowShortcutsHelp,
          showShortcutsHelp,
          slideshowActive,
          tableFocusAnchorRef,
        });
      };

      addEventListener("keydown", handleKeyDown);
      return (): void => {
        removeEventListener("keydown", handleKeyDown);
      };
    }, [
      columnPan,
      cursor,
      filterBarRef,
      find,
      hasActiveFilters,
      onClearFilters,
      setShowShortcutsHelp,
      showShortcutsHelp,
      slideshowActive,
      tableFocusAnchorRef,
    ]);
  };

export default useAllNotesKeydown;
