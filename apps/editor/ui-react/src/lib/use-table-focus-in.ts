import { useEffect, useEffectEvent } from "react";
import type TableFocusGlueTypes from "./use-table-focus-glue.types";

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
      return;
    }
    Reflect.set(context.selectionTabArmedRef, "current", false);
    if (event.target !== context.tableFocusAnchorRef.current) {
      Reflect.set(context.escapeResumeNoteIdRef, "current", undefined);
    }
    if (shouldKeepRowCursor(event, event.target)) {
      return;
    }
    context.clearRowCursor();
  },
  createTableFocusInContext = function createTableFocusInContext(
    options: UseTableFocusGlueOptions,
  ): TableFocusInContext {
    return {
      clearRowCursor: options.clearRowCursor,
      escapeResumeNoteIdRef: options.escapeResumeNoteIdRef,
      selectionTabArmedRef: options.selectionTabArmedRef,
      tableFocusAnchorRef: options.tableFocusAnchorRef,
    };
  },
  createFocusInListener = function createFocusInListener(
    handleFocusIn: (event: LockedDOMFocusEvent) => void,
  ): (event: LockedDOMFocusEvent) => void {
    return function handleFocusInEvent(event: LockedDOMFocusEvent): void {
      handleFocusIn(event);
    };
  },
  useTableFocusInReset = function useTableFocusInReset(
    options: UseTableFocusGlueOptions,
  ): void {
    const context = createTableFocusInContext(options),
      handleFocusIn = useEffectEvent((event: LockedDOMFocusEvent) => {
        handleTableFocusIn(event, context);
      });
    useEffect(() => {
      const listener = createFocusInListener(handleFocusIn);
      document.addEventListener("focusin", listener);
      return (): void => {
        document.removeEventListener("focusin", listener);
      };
    }, []);
  },
  useTableFocusInModule = { useTableFocusInReset };

export default useTableFocusInModule;
