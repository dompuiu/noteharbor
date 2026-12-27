import showcaseGridFocusModule, {
  type FocusController,
} from "./showcase-grid-focus";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type ShowcaseGridWindowTypes from "./showcase-grid-window-types";
import chooseLazy from "./choose-lazy";
import showcaseGridLayoutModule from "./showcase-grid-layout";
import showcaseGridWindowDomModule from "./showcase-grid-window-dom";
import showcaseGridWindowRevealModule from "./showcase-grid-window-reveal";
import showcaseGridWindowSyncModule from "./showcase-grid-window-sync";

type GridWindowState = ShowcaseGridWindowTypes["GridWindowState"];
type GridWindowMeasurements = ShowcaseGridWindowTypes["GridWindowMeasurements"];
type GridWindowModel = ShowcaseGridWindowTypes["GridWindowModel"];
type GridWindowSyncOptions = ShowcaseGridWindowTypes["GridWindowSyncOptions"];
type UseShowcaseGridWindowOptions =
  ShowcaseGridWindowTypes["UseShowcaseGridWindowOptions"];

const { registerShowcaseGridController } = showcaseGridFocusModule,
  { DEFAULT_COLUMNS, DEFAULT_GAP, DEFAULT_ROW_HEIGHT, initialGridWindow } =
    showcaseGridLayoutModule,
  { attachGridWindowListeners } = showcaseGridWindowDomModule,
  { buildFocusController } = showcaseGridWindowRevealModule,
  {
    finishPendingFocus,
    hasGridWindowChanged,
    refreshGridWindow,
    syncGridWindowScroll,
  } = showcaseGridWindowSyncModule,
  noOpCleanup = function noOpCleanup(): void {
    return;
  },
  createMeasurements = function createMeasurements(): GridWindowMeasurements {
    return {
      columns: { current: DEFAULT_COLUMNS },
      defaultHeight: { current: DEFAULT_ROW_HEIGHT },
      gap: { current: DEFAULT_GAP },
      geometryReady: { current: false },
      heights: new Map<number, number>(),
      items: { current: undefined },
      layoutKey: { current: "" },
      scroller: { current: undefined },
    };
  },
  syncOptionsFor = function syncOptionsFor(
    options: Readonly<UseShowcaseGridWindowOptions>,
    model: Readonly<GridWindowModel>,
  ): GridWindowSyncOptions {
    return {
      currentWindow: model.gridWindow,
      gridReference: options.gridReference,
      isEnabled: options.isEnabled,
      itemCount: options.items.length,
      items: options.items,
      layoutKey: options.layoutKey,
      measurements: model.measurements,
      pendingFocus: model.pendingFocus,
      setWindow: model.setGridWindow,
    };
  },
  subscribeGridViewport = function subscribeGridViewport(
    options: Readonly<UseShowcaseGridWindowOptions>,
    model: Readonly<GridWindowModel>,
    listener: (shouldRefresh: boolean) => void,
  ): () => void {
    const grid = options.gridReference.current;
    if (!options.isEnabled || !grid) {
      return noOpCleanup;
    }
    return attachGridWindowListeners({
      grid,
      onResize: (): void => {
        listener(true);
      },
      onScroll: (): void => {
        listener(false);
      },
      scroller: model.measurements.current.scroller.current,
    });
  },
  buildController = function buildController(
    options: Readonly<UseShowcaseGridWindowOptions>,
    model: Readonly<GridWindowModel>,
    grid: LockedHTMLElement,
  ): FocusController {
    return buildFocusController({
      grid,
      gridReference: options.gridReference,
      items: options.items,
      measurements: model.measurements,
      pendingFocus: model.pendingFocus,
      setWindow: model.setGridWindow,
    });
  },
  useGridWindowModel = function useGridWindowModel(
    options: Readonly<UseShowcaseGridWindowOptions>,
  ): GridWindowModel {
    const [gridWindow, setGridWindow] = useState<GridWindowState>(() =>
        initialGridWindow(options.items.length),
      ),
      measurements = useRef<GridWindowMeasurements>(createMeasurements()),
      pendingFocus = useRef<
        ShowcaseGridWindowTypes["PendingFocus"] | undefined
      >(undefined);
    return {
      gridWindow,
      measurements,
      pendingFocus,
      setGridWindow,
    };
  },
  gridWindowFor = function gridWindowFor(
    isEnabled: boolean,
    model: Readonly<GridWindowModel>,
  ): GridWindowState | undefined {
    const { gridWindow } = model;
    return chooseLazy(
      isEnabled,
      () => gridWindow,
      (): undefined => undefined,
    );
  },
  runLayoutSync = function runLayoutSync(
    options: Readonly<UseShowcaseGridWindowOptions>,
    model: Readonly<GridWindowModel>,
  ): void {
    const hasChanged = hasGridWindowChanged(syncOptionsFor(options, model));
    if (!options.isEnabled) {
      return;
    }
    finishPendingFocus({
      gridReference: options.gridReference,
      hasChanged,
      pendingFocus: model.pendingFocus,
    });
  },
  useGridWindowLayoutEffect = function useGridWindowLayoutEffect(
    options: Readonly<UseShowcaseGridWindowOptions>,
    model: Readonly<GridWindowModel>,
  ): void {
    const syncLayout = useEffectEvent((): void => {
      runLayoutSync(options, model);
    });
    useLayoutEffect(() => {
      syncLayout();
    }, [
      model.gridWindow,
      options.gridReference,
      options.isEnabled,
      options.items,
      options.layoutKey,
    ]);
  },
  useGridWindowListeners = function useGridWindowListeners(
    options: Readonly<UseShowcaseGridWindowOptions>,
    model: Readonly<GridWindowModel>,
  ): void {
    const sync = useEffectEvent((shouldRefresh: boolean): void => {
        if (shouldRefresh) {
          refreshGridWindow(syncOptionsFor(options, model));
          return;
        }
        syncGridWindowScroll(syncOptionsFor(options, model));
      }),
      connect = useEffectEvent(() =>
        subscribeGridViewport(options, model, sync),
      );
    useEffect(
      () => connect(),
      [model.measurements, options.gridReference, options.isEnabled],
    );
  },
  registerGridControllerFor = function registerGridControllerFor(
    options: Readonly<UseShowcaseGridWindowOptions>,
    model: Readonly<GridWindowModel>,
  ): () => void {
    if (!options.isEnabled) {
      return noOpCleanup;
    }
    const grid = options.gridReference.current;
    if (!grid) {
      return noOpCleanup;
    }
    return registerShowcaseGridController(
      grid,
      buildController(options, model, grid),
    );
  },
  useGridControllerRegistration = function useGridControllerRegistration(
    options: Readonly<UseShowcaseGridWindowOptions>,
    model: Readonly<GridWindowModel>,
  ): void {
    const registerController = useEffectEvent((): (() => void) =>
      registerGridControllerFor(options, model),
    );
    useLayoutEffect(
      () => registerController(),
      [
        model.measurements,
        options.gridReference,
        options.isEnabled,
        options.items,
      ],
    );
  },
  useShowcaseGridWindow = function useShowcaseGridWindow(
    options: Readonly<UseShowcaseGridWindowOptions>,
  ): { readonly gridWindow: GridWindowState | undefined } {
    const model = useGridWindowModel(options);
    useGridWindowLayoutEffect(options, model);
    useGridWindowListeners(options, model);
    useGridControllerRegistration(options, model);
    return {
      gridWindow: gridWindowFor(options.isEnabled, model),
    };
  },
  useShowcaseGridWindowModule = {
    useShowcaseGridWindow,
  };

export default useShowcaseGridWindowModule;
