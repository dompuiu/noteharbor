import type TableFocusGlueTypes from "./use-table-focus-glue.types";
import useTableFocusHighlightsModule from "./use-table-focus-highlights";
import useTableFocusInModule from "./use-table-focus-in";
import useTableFocusResetsModule from "./use-table-focus-resets";

type UseTableFocusGlueOptions = TableFocusGlueTypes["useTableFocusGlueOptions"];

const {
    useTableCollectionScrollReset,
    useTableDeferredFocus,
    useTableOrderResetFocus,
    useTableSelectionAndScrollReset,
  } = useTableFocusResetsModule,
  {
    useTableEditorCloseFocus,
    useTablePendingHighlightReveal,
    useTableSlideshowFocusRestore,
  } = useTableFocusHighlightsModule,
  { useTableFocusInReset } = useTableFocusInModule,
  useTableFocusGlue = function useTableFocusGlue(
    options: UseTableFocusGlueOptions,
  ): void {
    useTableSelectionAndScrollReset(options);
    useTableCollectionScrollReset(options);
    useTableOrderResetFocus(options);
    useTableDeferredFocus(options);
    useTablePendingHighlightReveal(options);
    useTableSlideshowFocusRestore(options);
    useTableEditorCloseFocus(options);
    useTableFocusInReset(options);
  };

export default useTableFocusGlue;
