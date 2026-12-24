import { useEffect, useEffectEvent } from "react";
import type TableShortcutTypes from "./table-shortcut-types";
import tableShortcutsHelpersModule from "./use-table-shortcuts-helpers";

type UseTableShortcutsOptions = TableShortcutTypes["useTableShortcutsOptions"];

// The window-level shortcut handler for the Table screen. It owns no state: the
// Screen passes the current view, refs and handlers, and the module decides
// Which key belongs to which surface. Each group of keys lives in a sibling
// Module so the rules stay readable.
const { createShortcutScope, handleGlobalKeyDown } =
    tableShortcutsHelpersModule,
  useTableShortcuts = function useTableShortcuts(
    options: UseTableShortcutsOptions,
  ): void {
    const scope = createShortcutScope(options),
      runGlobalKeyDown = useEffectEvent((event: LockedDOMKeyboardEvent) => {
        handleGlobalKeyDown(scope, event);
      });

    useEffect(() => {
      addEventListener("keydown", runGlobalKeyDown);
      return (): void => {
        removeEventListener("keydown", runGlobalKeyDown);
      };
    }, []);
  };

export default useTableShortcuts;
