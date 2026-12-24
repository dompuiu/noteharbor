import type TableViewTypes from "../types/table-view";
import columnPanHelpersModule from "./use-column-pan-helpers";

interface UseColumnPanOptions {
  readonly measureDeps?: readonly unknown[];
  readonly onPanEnd?: () => void;
  readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

const { useColumnPanController } = columnPanHelpersModule,
  useColumnPan = function useColumnPan(
    options: UseColumnPanOptions,
  ): TableViewTypes.ColumnPan {
    return useColumnPanController(options);
  };

export default useColumnPan;
