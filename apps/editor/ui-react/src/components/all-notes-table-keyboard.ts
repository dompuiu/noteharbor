import { useEffect, useEffectEvent } from "react";
import type AllNotesTableTypes from "./all-notes-table.types";
import allNotesTableKeyboardGuardsModule from "./all-notes-table-keyboard-guards";
import allNotesTableKeyboardNavigationModule from "./all-notes-table-keyboard-navigation";
import editableElementModule from "../lib/editable-element";

type AllNotesKeyContext = AllNotesTableTypes["AllNotesKeyContext"];

const { isEditableElement } = editableElementModule,
  { doesHandleAllNotesShortcuts, shouldIgnoreAllNotesKey } =
    allNotesTableKeyboardGuardsModule,
  { handleAllNotesNavigationKey } = allNotesTableKeyboardNavigationModule,
  handleAllNotesEditingKeyDown = function handleAllNotesEditingKeyDown(
    event: LockedDOMKeyboardEvent,
    context: AllNotesKeyContext,
  ): void {
    const editable = isEditableElement(event.target);
    if (
      doesHandleAllNotesShortcuts({
        editable,
        event,
        filterBarRef: context.filterBarRef,
        setShowShortcutsHelp: context.setShowShortcutsHelp,
      })
    ) {
      return;
    }

    handleAllNotesNavigationKey({ ...context, event });
  },
  handleAllNotesKeyDown = function handleAllNotesKeyDown(
    event: LockedDOMKeyboardEvent,
    context: AllNotesKeyContext,
  ): void {
    if (
      shouldIgnoreAllNotesKey({
        event,
        find: context.find,
        showShortcutsHelp: context.showShortcutsHelp,
        slideshowActive: context.slideshowActive,
      })
    ) {
      return;
    }

    handleAllNotesEditingKeyDown(event, context);
  },
  useAllNotesKeydown = function useAllNotesKeydown(
    context: AllNotesKeyContext,
  ): void {
    const handleKeyDown = useEffectEvent(
      (event: LockedDOMKeyboardEvent): void => {
        handleAllNotesKeyDown(event, context);
      },
    );

    useEffect(() => {
      addEventListener("keydown", handleKeyDown);
      return (): void => {
        removeEventListener("keydown", handleKeyDown);
      };
    }, []);
  };

export default useAllNotesKeydown;
