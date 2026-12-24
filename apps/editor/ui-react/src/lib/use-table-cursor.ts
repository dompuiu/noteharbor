import type { Dispatch, SetStateAction } from "react";
import type {
  ReactVirtualizerOptions,
  ScrollToOptions,
  VirtualItem,
} from "@tanstack/react-virtual";
import type DomainTypes from "../types/domain";
import tableCursorHelpersModule from "./table-cursor-helpers";
import tableCursorRuntime from "./use-table-cursor-runtime";
import useTableCursorFocus from "./use-table-cursor-focus";
import useTableCursorNavigation from "./use-table-cursor-navigation";

type VirtualizerMeasureElement<Item extends Element = HTMLTableRowElement> = (
  node: Item | null,
) => void;

interface FocusRequestOptions {
  readonly after?: () => void;
  readonly pinToTop?: boolean;
  readonly selector?: string;
}

interface MoveRowFocusOptions {
  readonly onAfterFocus?: (noteId: number) => void;
  readonly onBeforeFirst?: () => void;
}

interface PageRowsOptions {
  readonly onAfterFocus?: (noteId: number) => void;
}

interface UseTableCursorOptions {
  readonly indexRows?: readonly DomainTypes.Note[];
  readonly overscan?: number;
  readonly rowHeight?: number;
  readonly rows: readonly DomainTypes.Note[];
}

interface TableCursorStateFields {
  readonly activeNoteId: number | undefined;
  readonly bottomSpacerHeight: number;
  readonly focusedRowIdRef: ReturnType<
    typeof tableCursorRuntime.useTableCursorReferences
  >["focusedRowIdReference"];
  readonly lastActiveNoteIdRef: ReturnType<
    typeof tableCursorRuntime.useTableCursorReferences
  >["lastActiveNoteIdReference"];
  readonly rowElementMapRef: ReturnType<
    typeof tableCursorRuntime.useTableCursorReferences
  >["rowElementMapReference"];
  readonly rowVirtualizer: ReturnType<
    typeof tableCursorRuntime.useTableCursorWindow
  >["rowVirtualizer"];
  readonly scrollRef: ReturnType<
    typeof tableCursorRuntime.useTableCursorReferences
  >["scrollReference"];
  readonly setActiveNoteId: Dispatch<SetStateAction<number | undefined>>;
  readonly topSpacerHeight: number;
  readonly virtualRows: readonly Readonly<VirtualItem>[];
}

interface TableCursorFocusResultFields {
  readonly cancelPendingFocus: () => void;
  readonly clearRowCursor: () => void;
  readonly ensureRowVisible: (element: LockedHTMLElement) => void;
  readonly focusFirstRow: () => void;
  readonly focusLastRow: () => void;
  readonly focusRowByNoteId: (
    noteId: number | undefined,
    options?: FocusRequestOptions,
  ) => void;
  readonly markActiveNote: (noteId: number) => void;
  readonly pinRowToTop: (element: LockedHTMLElement) => void;
  readonly registerRowElement: (
    noteId: number,
    element: LockedHTMLElement | null | undefined,
  ) => void;
  readonly requestFocus: (
    noteId: number | undefined,
    options?: FocusRequestOptions,
  ) => void;
}

interface TableCursorNavigationResultFields {
  readonly moveRowFocus: (
    offset: number,
    options?: MoveRowFocusOptions,
  ) => number | undefined;
  readonly pageRows: (
    direction: number,
    options?: PageRowsOptions,
  ) => number | undefined;
  readonly revealRow: (noteId: number) => void;
}

interface UseTableCursorResult
  extends
    TableCursorStateFields,
    TableCursorFocusResultFields,
    TableCursorNavigationResultFields {
  readonly rowVirtualizer: TableCursorStateFields["rowVirtualizer"] & {
    readonly getTotalSize: () => number;
    readonly getVirtualItems: () => VirtualItem[];
    readonly measureElement: VirtualizerMeasureElement;
    readonly options: LockNode<
      Omit<
        ReactVirtualizerOptions<HTMLDivElement, HTMLTableRowElement>,
        "observeElementRect" | "observeElementOffset" | "scrollToFn"
      >
    >;
    readonly renderVersion: number;
    readonly scrollToIndex: (
      index: number,
      options?: Readonly<ScrollToOptions>,
    ) => void;
    readonly scrollToOffset: (
      toOffset: number,
      options?: Readonly<ScrollToOptions>,
    ) => void;
  };
}

type TableCursorReferences = ReturnType<
  typeof tableCursorRuntime.useTableCursorReferences
>;

type TableCursorSelection = ReturnType<
  typeof tableCursorRuntime.useTableCursorSelection
>;

type TableCursorWindow = ReturnType<
  typeof tableCursorRuntime.useTableCursorWindow
>;

type TableCursorFocusActions = ReturnType<typeof useTableCursorFocus>;

interface TableCursorRuntime
  extends
    TableCursorReferences,
    TableCursorSelection,
    TableCursorWindow,
    UseTableCursorOptions {
  readonly navigationRows: readonly DomainTypes.Note[];
  readonly overscan: number;
  readonly rowHeight: number;
}

interface TableCursorRuntimeParts {
  readonly cursorWindow: TableCursorWindow;
  readonly options: Readonly<UseTableCursorOptions>;
  readonly references: TableCursorReferences;
  readonly selection: TableCursorSelection;
}

const { DEFAULT_OVERSCAN, DEFAULT_ROW_HEIGHT } = tableCursorHelpersModule,
  createTableWindowOptions = function createTableWindowOptions(
    options: Readonly<UseTableCursorOptions>,
    references: LockNode<TableCursorReferences>,
  ): Parameters<typeof tableCursorRuntime.useTableCursorWindow>[0] {
    return {
      overscan: options.overscan ?? DEFAULT_OVERSCAN,
      rowHeight: options.rowHeight ?? DEFAULT_ROW_HEIGHT,
      rows: options.rows,
      scrollReference: references.scrollReference,
    };
  },
  buildTableCursorRuntime = function buildTableCursorRuntime(
    parts: LockNode<TableCursorRuntimeParts>,
  ): TableCursorRuntime {
    const { cursorWindow, options, references, selection } = parts;
    return {
      ...cursorWindow,
      ...options,
      ...references,
      ...selection,
      navigationRows: options.indexRows ?? options.rows,
      overscan: options.overscan ?? DEFAULT_OVERSCAN,
      rowHeight: options.rowHeight ?? DEFAULT_ROW_HEIGHT,
    };
  },
  useTableCursorState = function useTableCursorState(
    options: Readonly<UseTableCursorOptions>,
  ): TableCursorRuntime {
    const references = tableCursorRuntime.useTableCursorReferences(),
      selection = tableCursorRuntime.useTableCursorSelection(),
      cursorWindow = tableCursorRuntime.useTableCursorWindow(
        createTableWindowOptions(options, references),
      );
    return buildTableCursorRuntime({
      cursorWindow,
      options,
      references,
      selection,
    });
  },
  createNavigationContext = function createNavigationContext(
    runtime: LockNode<TableCursorRuntime>,
    focusActions: LockNode<TableCursorFocusActions>,
  ): Parameters<typeof useTableCursorNavigation>[0] {
    return {
      focusRowByNoteId: focusActions.focusRowByNoteId,
      focusedRowIdReference: runtime.focusedRowIdReference,
      handOffToFilters: focusActions.handOffToFilters,
      navigationRows: runtime.navigationRows,
      rowElementMapReference: runtime.rowElementMapReference,
      rowHeight: runtime.rowHeight,
      rowVirtualizer: runtime.rowVirtualizer,
      rows: runtime.rows,
      scrollReference: runtime.scrollReference,
    };
  },
  useTableCursorActions = function useTableCursorActions(
    runtime: LockNode<TableCursorRuntime>,
  ): {
    readonly focusActions: TableCursorFocusActions;
    readonly navigationActions: ReturnType<typeof useTableCursorNavigation>;
  } {
    const focusActions = useTableCursorFocus(runtime),
      navigationActions = useTableCursorNavigation(
        createNavigationContext(runtime, focusActions),
      );
    return { focusActions, navigationActions };
  },
  buildTableCursorStateFields = function buildTableCursorStateFields(
    runtime: LockNode<TableCursorRuntime>,
  ): TableCursorStateFields {
    return {
      activeNoteId: runtime.activeNoteId,
      bottomSpacerHeight: runtime.bottomSpacerHeight,
      focusedRowIdRef: runtime.focusedRowIdReference,
      lastActiveNoteIdRef: runtime.lastActiveNoteIdReference,
      rowElementMapRef: runtime.rowElementMapReference,
      rowVirtualizer: runtime.rowVirtualizer,
      scrollRef: runtime.scrollReference,
      setActiveNoteId: runtime.setActiveNoteId,
      topSpacerHeight: runtime.topSpacerHeight,
      virtualRows: runtime.virtualRows,
    };
  },
  buildTableCursorFocusFields = function buildTableCursorFocusFields(
    focusActions: LockNode<TableCursorFocusActions>,
  ): TableCursorFocusResultFields {
    return {
      cancelPendingFocus: focusActions.cancelPendingFocus,
      clearRowCursor: focusActions.clearRowCursor,
      ensureRowVisible: focusActions.ensureRowVisible,
      focusFirstRow: focusActions.focusFirstRow,
      focusLastRow: focusActions.focusLastRow,
      focusRowByNoteId: focusActions.focusRowByNoteId,
      markActiveNote: focusActions.markActiveNote,
      pinRowToTop: focusActions.pinRowToTop,
      registerRowElement: focusActions.registerRowElement,
      requestFocus: focusActions.requestFocus,
    };
  },
  useTableCursorResult = function useTableCursorResult(
    runtime: LockNode<TableCursorRuntime>,
    actions: Readonly<{
      readonly focusActions: TableCursorFocusActions;
      readonly navigationActions: ReturnType<typeof useTableCursorNavigation>;
    }>,
  ): UseTableCursorResult {
    return {
      ...buildTableCursorStateFields(runtime),
      ...buildTableCursorFocusFields(actions.focusActions),
      moveRowFocus: actions.navigationActions.moveRowFocus,
      pageRows: actions.navigationActions.pageRows,
      revealRow: actions.navigationActions.revealRow,
    };
  },
  useTableCursor = function useTableCursor(
    options: Readonly<UseTableCursorOptions>,
  ): UseTableCursorResult {
    const runtime = useTableCursorState(options),
      actions = useTableCursorActions(runtime);
    return useTableCursorResult(runtime, actions);
  };

export default useTableCursor;
