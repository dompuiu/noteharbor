import type TableFocusGlueTypes from "./use-table-focus-glue.types";
import { useEffect } from "react";

type TableFocusInContext = TableFocusGlueTypes["tableFocusInContext"];
type UseTableFocusGlueOptions = TableFocusGlueTypes["useTableFocusGlueOptions"];

const isExemptFocusTarget = function isExemptFocusTarget(
    target: LockedHTMLElement,
  ): boolean {
    return Boolean(
      target.closest(".table-bulk-bar") ?? target.closest("#app-sidebar"),
    );
  },
  shouldKeepRowCursor = function shouldKeepRowCursor(
    event: LockedDOMFocusEvent,
    target: LockedHTMLElement,
  ): boolean {
    return (
      Boolean(target.closest("tr.table-row-link")) ||
      document.activeElement === document.body ||
      event.target === document.body
    );
  },
  handleTableFocusIn = function handleTableFocusIn(
    event: LockedDOMFocusEvent,
    context: TableFocusInContext,
  ): void {
    if (
      !(event.target instanceof HTMLElement) ||
      isExemptFocusTarget(event.target)
    ) {
      // The selection bar and the sidebar are part of the row's tab cycle:
      // Focusing them must keep the row cursor and its exit target alive.
      return;
    }

    // Any focus move that is not one of the arming actions (a selection
    // Change or a keyboard row move) cancels a pending Tab-to-bar jump.
    Reflect.set(context.selectionTabArmedRef, "current", false);

    if (event.target !== context.tableFocusAnchorRef.current) {
      // Any other focus target ends the "resume after Escape" intent.
      Reflect.set(context.escapeResumeNoteIdRef, "current", undefined);
    }

    if (shouldKeepRowCursor(event, event.target)) {
      return;
    }

    context.clearRowCursor();
  },
  useTableFocusInReset = function useTableFocusInReset({
    clearRowCursor,
    escapeResumeNoteIdRef,
    selectionTabArmedRef,
    tableFocusAnchorRef,
  }: UseTableFocusGlueOptions): void {
    useEffect(() => {
      // Unmounting a focused row fires no blur event: the browser drops focus
      // To <body> and the keyboard cursor would silently die. When focus lands
      // Anywhere that is not a table row, drop the active-row cue and its
      // Focus memory so the highlight cannot go stale. Focus on <body> (the
      // Unmount case) is deliberately ignored here — the row ref callback
      // Reclaims focus when the active row remounts.
      const handleFocusIn = function handleFocusIn(
        event: LockedDOMFocusEvent,
      ): void {
        handleTableFocusIn(event, {
          clearRowCursor,
          escapeResumeNoteIdRef,
          selectionTabArmedRef,
          tableFocusAnchorRef,
        });
      };

      document.addEventListener("focusin", handleFocusIn);
      return (): void => {
        document.removeEventListener("focusin", handleFocusIn);
      };
    }, [
      clearRowCursor,
      escapeResumeNoteIdRef,
      selectionTabArmedRef,
      tableFocusAnchorRef,
    ]);
  },
  useTableFocusInModule = { useTableFocusInReset };

export default useTableFocusInModule;
