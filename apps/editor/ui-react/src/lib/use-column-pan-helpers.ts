import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type TableViewTypes from "../types/table-view";
import columnPanEventHelpersModule from "./column-pan-event-helpers";
import columnPanScrollModule from "./column-pan-scroll";
import useDependencyVersion from "./use-dependency-version";

interface ColumnPanState {
  readonly active: boolean;
  readonly pointerId: number;
  readonly startScrollLeft: number;
  readonly startX: number;
}

interface UseColumnPanOptions {
  readonly measureDeps?: readonly unknown[];
  readonly onPanEnd?: () => void;
  readonly scrollRef: LockedReferenceObject<LockedHTMLDivElement | null>;
}

interface ColumnPanCoreState {
  readonly columnPanAvailable: boolean;
  readonly columnPanReference: LockedReferenceObject<
    ColumnPanState | undefined
  >;
  readonly measureVersion: number;
  readonly setColumnPanAvailable: Dispatch<SetStateAction<boolean>>;
  readonly suppressColumnPanClickReference: LockedReferenceObject<boolean>;
}

interface ColumnPanActions {
  readonly panColumnsBy: (delta: number) => boolean;
  readonly panColumnsToEdge: (isForward: boolean) => boolean;
  readonly resetColumnScroll: () => void;
}

interface ColumnPanDownHandlers {
  readonly handleColumnPanClickCapture: (
    event: LockedReactMouseEvent<LockedHTMLDivElement>,
  ) => void;
  readonly handleColumnPanMouseDown: (
    event: LockedReactMouseEvent<LockedHTMLDivElement>,
  ) => void;
  readonly handleColumnPanPointerDown: (
    event: LockedReactPointerEvent<LockedHTMLDivElement>,
  ) => void;
}

interface ColumnPanMoveHandlers {
  readonly handleColumnPanPointerEnd: (
    event?: LockedReactPointerEvent<LockedHTMLDivElement>,
  ) => void;
  readonly handleColumnPanPointerMove: (
    event: LockedReactPointerEvent<LockedHTMLDivElement>,
  ) => void;
}

interface ColumnPanHandlers
  extends ColumnPanDownHandlers, ColumnPanMoveHandlers {}

const {
    columnPanClickCapture,
    columnPanMouseDown,
    columnPanPointerDown,
    columnPanPointerEnd,
    columnPanPointerMove,
  } = columnPanEventHelpersModule,
  {
    doesPanColumnsBy: panColumnsByScroller,
    doesPanColumnsToEdge: panColumnsToEdgeScroller,
    isSyncColumnScroll,
    resetColumnScroll: resetColumnScrollToStart,
    resolveColumnScroller,
  } = columnPanScrollModule,
  getColumnScroller = function getColumnScroller(
    scrollReference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): LockedHTMLDivElement | undefined {
    return resolveColumnScroller(scrollReference.current);
  },
  syncColumnPanAvailability = function syncColumnPanAvailability(
    scroller: LockedHTMLDivElement,
    setColumnPanAvailable: Dispatch<SetStateAction<boolean>>,
  ): void {
    const isOverflows = isSyncColumnScroll(scroller);
    setColumnPanAvailable((current) => {
      if (current === isOverflows) {
        return current;
      }
      return isOverflows;
    });
  },
  useColumnPanCore = function useColumnPanCore(
    measureDependencies: readonly unknown[],
  ): ColumnPanCoreState {
    const columnPanReference = useRef<ColumnPanState | undefined>(undefined),
      suppressColumnPanClickReference = useRef<boolean>(false),
      measureVersion = useDependencyVersion(measureDependencies),
      [columnPanAvailable, setColumnPanAvailable] = useState<boolean>(false);
    return {
      columnPanAvailable,
      columnPanReference,
      measureVersion,
      setColumnPanAvailable,
      suppressColumnPanClickReference,
    };
  },
  useColumnPanActions = function useColumnPanActions(
    scrollReference: LockedReferenceObject<LockedHTMLDivElement | null>,
  ): ColumnPanActions {
    const columnScroller = function columnScroller():
      | LockedHTMLDivElement
      | undefined {
      return getColumnScroller(scrollReference);
    };
    return {
      panColumnsBy: (delta): boolean =>
        panColumnsByScroller(columnScroller(), delta),
      panColumnsToEdge: (isForward): boolean =>
        panColumnsToEdgeScroller(columnScroller(), isForward),
      resetColumnScroll: (): void => {
        resetColumnScrollToStart(scrollReference.current);
      },
    };
  },
  useColumnPanDownHandlers = function useColumnPanDownHandlers(
    options: Readonly<UseColumnPanOptions>,
    core: Readonly<ColumnPanCoreState>,
  ): ColumnPanDownHandlers {
    return {
      handleColumnPanClickCapture: (event): void => {
        columnPanClickCapture(core.suppressColumnPanClickReference, event);
      },
      handleColumnPanMouseDown: (event): void => {
        columnPanMouseDown(core.columnPanReference, event);
      },
      handleColumnPanPointerDown: (event): void => {
        columnPanPointerDown(options.scrollRef, core.columnPanReference, event);
      },
    };
  },
  useColumnPanMoveHandlers = function useColumnPanMoveHandlers(
    options: Readonly<UseColumnPanOptions>,
    core: Readonly<ColumnPanCoreState>,
  ): ColumnPanMoveHandlers {
    return {
      handleColumnPanPointerEnd: (event): void => {
        columnPanPointerEnd(core, options, event);
      },
      handleColumnPanPointerMove: (event): void => {
        columnPanPointerMove(options.scrollRef, core.columnPanReference, event);
      },
    };
  },
  useColumnPanHandlers = function useColumnPanHandlers(
    options: Readonly<UseColumnPanOptions>,
    core: Readonly<ColumnPanCoreState>,
  ): ColumnPanHandlers {
    const downHandlers = useColumnPanDownHandlers(options, core),
      moveHandlers = useColumnPanMoveHandlers(options, core);
    return { ...downHandlers, ...moveHandlers };
  },
  useColumnPanBlurEffect = function useColumnPanBlurEffect(
    options: Readonly<UseColumnPanOptions>,
    core: Readonly<ColumnPanCoreState>,
  ): void {
    const endPanOnBlur = useEffectEvent(() => {
      if (core.columnPanReference.current) {
        columnPanPointerEnd(core, options);
      }
    });
    useEffect(() => {
      window.addEventListener("blur", endPanOnBlur);
      return (): void => {
        window.removeEventListener("blur", endPanOnBlur);
      };
    }, []);
  },
  useColumnPanLayoutEffect = function useColumnPanLayoutEffect(
    scrollReference: LockedReferenceObject<LockedHTMLDivElement | null>,
    measureVersion: number,
    setColumnPanAvailable: Dispatch<SetStateAction<boolean>>,
  ): void {
    useLayoutEffect(() => {
      const scroller = scrollReference.current;
      if (!scroller) {
        return;
      }
      syncColumnPanAvailability(scroller, setColumnPanAvailable);
    }, [scrollReference, measureVersion, setColumnPanAvailable]);
  },
  createColumnPanScrollHandlers = function createColumnPanScrollHandlers(
    handlers: Readonly<ColumnPanHandlers>,
  ): TableViewTypes.ColumnPan["scrollHandlers"] {
    return {
      onClickCapture: handlers.handleColumnPanClickCapture,
      onLostPointerCapture: handlers.handleColumnPanPointerEnd,
      onMouseDown: handlers.handleColumnPanMouseDown,
      onPointerCancel: handlers.handleColumnPanPointerEnd,
      onPointerDown: handlers.handleColumnPanPointerDown,
      onPointerMove: handlers.handleColumnPanPointerMove,
      onPointerUp: handlers.handleColumnPanPointerEnd,
    };
  },
  useColumnPanController = function useColumnPanController(
    options: Readonly<UseColumnPanOptions>,
  ): TableViewTypes.ColumnPan {
    const core = useColumnPanCore(options.measureDeps ?? []),
      actions = useColumnPanActions(options.scrollRef),
      handlers = useColumnPanHandlers(options, core);
    useColumnPanBlurEffect(options, core);
    useColumnPanLayoutEffect(
      options.scrollRef,
      core.measureVersion,
      core.setColumnPanAvailable,
    );
    return {
      columnPanAvailable: core.columnPanAvailable,
      ...handlers,
      ...actions,
      scrollHandlers: createColumnPanScrollHandlers(handlers),
      syncColumnScroll: isSyncColumnScroll,
    };
  },
  columnPanHelpersModule = {
    useColumnPanController,
  };

export default columnPanHelpersModule;
