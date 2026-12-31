/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/sort-imports, eslint/sort-keys, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn-js/prefer-smaller-scope -- The use-showcase-grid-window module keeps the ported React structure, scroll effect helpers, and co-located handlers. */
import { createEffect, createSignal, untrack } from "solid-js";
import type ShowcaseGridWindowTypes from "./showcase-grid-window-types";
import type DomainTypes from "../types/domain";
import showcaseGridFocusModule, {
  type FocusController,
} from "./showcase-grid-focus";
import showcaseGridLayoutModule from "./showcase-grid-layout";
import showcaseGridMeasureModule from "./showcase-grid-measure";
import showcaseGridWindowDomModule from "./showcase-grid-window-dom";
import showcaseGridWindowRevealModule from "./showcase-grid-window-reveal";
import showcaseGridWindowSyncModule from "./showcase-grid-window-sync";

type GridWindowState = ShowcaseGridWindowTypes["GridWindowState"];
type GridWindowMeasurements = ShowcaseGridWindowTypes["GridWindowMeasurements"];
type GridWindowModel = ShowcaseGridWindowTypes["GridWindowModel"];
type GridWindowSyncOptions = ShowcaseGridWindowTypes["GridWindowSyncOptions"];
type PendingFocus = ShowcaseGridWindowTypes["PendingFocus"];
type OptionValue<Value> = Value | (() => Value);

interface UseShowcaseGridWindowOptionsSolid {
  readonly gridReference: LockedReferenceObject<LockedHTMLElement | undefined>;
  readonly isEnabled: OptionValue<boolean>;
  readonly items: OptionValue<readonly DomainTypes.ShowcaseNode[]>;
  readonly layoutKey: OptionValue<string>;
}

interface WindowEffectState {
  readonly gridReference: LockedReferenceObject<LockedHTMLElement | undefined>;
  readonly gridWindow: GridWindowState;
  readonly isEnabled: boolean;
  readonly items: readonly DomainTypes.ShowcaseNode[];
  readonly layoutKey: string;
}

type PreviousWindowState = Omit<WindowEffectState, "gridWindow">;

const { registerShowcaseGridController: registerShowcaseGridControllerSolid } =
    showcaseGridFocusModule,
  {
    DEFAULT_COLUMNS: DEFAULT_COLUMNSSolid,
    DEFAULT_GAP: DEFAULT_GAPSolid,
    DEFAULT_ROW_HEIGHT: DEFAULT_ROW_HEIGHTSolid,
    initialGridWindow: initialGridWindowSolid,
  } = showcaseGridLayoutModule,
  { findGridScroller: findGridScrollerSolid } = showcaseGridMeasureModule,
  { attachGridWindowListeners: attachGridWindowListenersSolid } =
    showcaseGridWindowDomModule,
  { buildFocusController: buildFocusControllerSolid } =
    showcaseGridWindowRevealModule,
  {
    cancelDeferredMeasure: cancelDeferredMeasureSolid,
    finishPendingFocus: finishPendingFocusSolid,
    hasGridWindowChanged: hasGridWindowChangedSolid,
    refreshGridWindow: refreshGridWindowSolid,
    scheduleDeferredMeasure: scheduleDeferredMeasureSolid,
    syncGridWindowScroll: syncGridWindowScrollSolid,
  } = showcaseGridWindowSyncModule,
  readOptionSolid = function readOptionSolid<Value>(
    valueSolid: OptionValue<Value>,
  ): Value {
    if (typeof valueSolid === "function") {
      return (valueSolid as () => Value)();
    }
    return valueSolid;
  },
  noOpCleanupSolid = function noOpCleanupSolid(): void {
    return;
  },
  createMeasurementsSolid =
    function createMeasurementsSolid(): GridWindowMeasurements {
      return {
        columns: { current: DEFAULT_COLUMNSSolid },
        defaultHeight: { current: DEFAULT_ROW_HEIGHTSolid },
        gap: { current: DEFAULT_GAPSolid },
        geometryReady: { current: false },
        heights: new Map<number, number>(),
        items: { current: undefined },
        layoutKey: { current: "" },
        scroller: { current: undefined },
      };
    },
  subscribeViewportStateSolid = function subscribeViewportStateSolid(
    stateSolid: Readonly<{
      readonly gridReference: LockedReferenceObject<
        LockedHTMLElement | undefined
      >;
      readonly isEnabled: boolean;
    }>,
    modelSolid: Readonly<GridWindowModel>,
    listenerSolid: (shouldRefresh: boolean) => void,
  ): () => void {
    const gridSolid = stateSolid.gridReference.current;
    if (!stateSolid.isEnabled || !gridSolid) {
      return noOpCleanupSolid;
    }
    return attachGridWindowListenersSolid({
      grid: gridSolid,
      onResize: (): void => {
        listenerSolid(true);
      },
      onScroll: (): void => {
        listenerSolid(false);
      },
      scroller:
        modelSolid.measurements.current.scroller.current ??
        findGridScrollerSolid(gridSolid),
    });
  },
  buildControllerFromStateSolid = function buildControllerFromStateSolid(
    stateSolid: Readonly<{
      readonly gridReference: LockedReferenceObject<
        LockedHTMLElement | undefined
      >;
      readonly items: readonly DomainTypes.ShowcaseNode[];
    }>,
    modelSolid: Readonly<GridWindowModel>,
    gridSolid: LockedHTMLElement,
  ): FocusController {
    return buildFocusControllerSolid({
      grid: gridSolid,
      gridReference: stateSolid.gridReference,
      items: stateSolid.items,
      measurements: modelSolid.measurements,
      pendingFocus: modelSolid.pendingFocus,
      setWindow: modelSolid.setGridWindow,
    });
  },
  registerGridControllerForStateSolid =
    function registerGridControllerForStateSolid(
      stateSolid: Readonly<{
        readonly gridReference: LockedReferenceObject<
          LockedHTMLElement | undefined
        >;
        readonly isEnabled: boolean;
        readonly items: readonly DomainTypes.ShowcaseNode[];
      }>,
      modelSolid: Readonly<GridWindowModel>,
    ): () => void {
      if (!stateSolid.isEnabled) {
        return noOpCleanupSolid;
      }
      const gridSolid = stateSolid.gridReference.current;
      if (!gridSolid) {
        return noOpCleanupSolid;
      }
      return registerShowcaseGridControllerSolid(
        gridSolid,
        buildControllerFromStateSolid(stateSolid, modelSolid, gridSolid),
      );
    },
  syncOptionsFromStateSolid = function syncOptionsFromStateSolid(
    stateSolid: Readonly<WindowEffectState>,
    modelSolid: Readonly<GridWindowModel>,
  ): GridWindowSyncOptions {
    return {
      currentWindow: stateSolid.gridWindow,
      gridReference: stateSolid.gridReference,
      isEnabled: stateSolid.isEnabled,
      itemCount: stateSolid.items.length,
      items: stateSolid.items,
      layoutKey: stateSolid.layoutKey,
      measurements: modelSolid.measurements,
      pendingFocus: modelSolid.pendingFocus,
      setWindow: modelSolid.setGridWindow,
    };
  },
  previousStateForSolid = function previousStateForSolid(
    stateSolid: Readonly<WindowEffectState>,
  ): PreviousWindowState {
    return {
      gridReference: stateSolid.gridReference,
      isEnabled: stateSolid.isEnabled,
      items: stateSolid.items,
      layoutKey: stateSolid.layoutKey,
    };
  },
  hasSameWindowOptionsSolid = function hasSameWindowOptionsSolid(
    previousSolid: Readonly<PreviousWindowState> | undefined,
    stateSolid: Readonly<WindowEffectState>,
  ): boolean {
    return (
      previousSolid !== undefined &&
      previousSolid.gridReference === stateSolid.gridReference &&
      previousSolid.isEnabled === stateSolid.isEnabled &&
      previousSolid.items === stateSolid.items &&
      previousSolid.layoutKey === stateSolid.layoutKey
    );
  },
  isScrollWindowUpdateSolid = function isScrollWindowUpdateSolid(
    previousSolid: Readonly<PreviousWindowState> | undefined,
    stateSolid: Readonly<WindowEffectState>,
    measurementsSolid: LockedReferenceObject<GridWindowMeasurements>,
  ): boolean {
    return (
      hasSameWindowOptionsSolid(previousSolid, stateSolid) &&
      measurementsSolid.current.geometryReady.current &&
      measurementsSolid.current.heights.size > 0
    );
  },
  finishSyncedWindowSolid = function finishSyncedWindowSolid(
    stateSolid: Readonly<WindowEffectState>,
    modelSolid: Readonly<GridWindowModel>,
  ): void {
    const hasChangedSolid = hasGridWindowChangedSolid(
      syncOptionsFromStateSolid(stateSolid, modelSolid),
    );
    if (!stateSolid.isEnabled) {
      return;
    }
    finishPendingFocusSolid({
      gridReference: stateSolid.gridReference,
      hasChanged: hasChangedSolid,
      pendingFocus: modelSolid.pendingFocus,
    });
  },
  runWindowEffectSolid = function runWindowEffectSolid(
    stateSolid: Readonly<WindowEffectState>,
    modelSolid: Readonly<GridWindowModel>,
    previousStateSolid: LockedReferenceObject<PreviousWindowState | undefined>,
  ): void {
    const previousSolid = previousStateSolid.current,
      isScrollUpdateSolid =
        modelSolid.pendingFocus.current === undefined &&
        isScrollWindowUpdateSolid(
          previousSolid,
          stateSolid,
          modelSolid.measurements,
        );
    previousStateSolid.current = previousStateForSolid(stateSolid);
    if (isScrollUpdateSolid) {
      scheduleDeferredMeasureSolid(
        syncOptionsFromStateSolid(stateSolid, modelSolid),
      );
      return;
    }
    cancelDeferredMeasureSolid(modelSolid.measurements.current);
    // Reading card bounds forces layout inside the mount flush. Defer the
    // First window sync one tick so the initial render and the measure land
    // In separate tasks.
    if (
      previousSolid === undefined &&
      modelSolid.pendingFocus.current === undefined
    ) {
      scheduleDeferredMeasureSolid(
        syncOptionsFromStateSolid(stateSolid, modelSolid),
      );
      return;
    }
    finishSyncedWindowSolid(stateSolid, modelSolid);
  },
  useShowcaseGridWindowSolid = function useShowcaseGridWindowSolid(
    optionsSolid: Readonly<UseShowcaseGridWindowOptionsSolid>,
  ): { readonly gridWindow: GridWindowState | undefined } {
    const [gridWindowSignalSolid, setGridWindowSolid] =
        createSignal<GridWindowState>(
          initialGridWindowSolid(
            untrack(() => readOptionSolid(optionsSolid.items).length),
          ),
        ),
      measurementsSolid: LockedReferenceObject<GridWindowMeasurements> = {
        current: createMeasurementsSolid(),
      },
      pendingFocusSolid: LockedReferenceObject<PendingFocus | undefined> = {
        current: undefined,
      },
      modelSolid: GridWindowModel = {
        get gridWindow(): GridWindowState {
          return gridWindowSignalSolid();
        },
        measurements: measurementsSolid,
        pendingFocus: pendingFocusSolid,
        setGridWindow: setGridWindowSolid,
      },
      previousStateSolid: LockedReferenceObject<
        PreviousWindowState | undefined
      > = { current: undefined };
    createEffect(
      () => ({
        gridWindow: modelSolid.gridWindow,
        gridReference: optionsSolid.gridReference,
        isEnabled: readOptionSolid(optionsSolid.isEnabled),
        items: readOptionSolid(optionsSolid.items),
        layoutKey: readOptionSolid(optionsSolid.layoutKey),
      }),
      (stateSolid): void => {
        runWindowEffectSolid(stateSolid, modelSolid, previousStateSolid);
      },
    );

    createEffect(
      () => ({
        gridReference: optionsSolid.gridReference,
        isEnabled: readOptionSolid(optionsSolid.isEnabled),
      }),
      (stateSolid): (() => void) => {
        const gridReferenceSolid = stateSolid.gridReference,
          cleanupSolid = subscribeViewportStateSolid(
            stateSolid,
            modelSolid,
            (shouldRefreshSolid: boolean): void => {
              const currentItemsSolid = readOptionSolid(optionsSolid.items),
                currentLayoutKeySolid = readOptionSolid(optionsSolid.layoutKey),
                currentWindowSolid = modelSolid.gridWindow,
                currentOptionsSolid: GridWindowSyncOptions = {
                  currentWindow: currentWindowSolid,
                  gridReference: gridReferenceSolid,
                  isEnabled: stateSolid.isEnabled,
                  itemCount: currentItemsSolid.length,
                  items: currentItemsSolid,
                  layoutKey: currentLayoutKeySolid,
                  measurements: modelSolid.measurements,
                  pendingFocus: modelSolid.pendingFocus,
                  setWindow: modelSolid.setGridWindow,
                };
              if (shouldRefreshSolid) {
                refreshGridWindowSolid(currentOptionsSolid);
                return;
              }
              syncGridWindowScrollSolid(currentOptionsSolid);
            },
          );
        return (): void => {
          cancelDeferredMeasureSolid(modelSolid.measurements.current);
          cleanupSolid();
        };
      },
    );

    createEffect(
      () => ({
        gridReference: optionsSolid.gridReference,
        isEnabled: readOptionSolid(optionsSolid.isEnabled),
        items: readOptionSolid(optionsSolid.items),
      }),
      (stateSolid): (() => void) =>
        registerGridControllerForStateSolid(stateSolid, modelSolid),
    );

    return {
      get gridWindow(): GridWindowState | undefined {
        if (readOptionSolid(optionsSolid.isEnabled)) {
          return modelSolid.gridWindow;
        }
        return undefined;
      },
    };
  },
  useShowcaseGridWindowModuleSolid = {
    useShowcaseGridWindow: useShowcaseGridWindowSolid,
  };

export default useShowcaseGridWindowModuleSolid;
