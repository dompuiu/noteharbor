"use no memo";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import importScreenLayoutPartsModule from "./import-screen-layout-parts";

interface ImportScreenScrollProperties {
  readonly collections: readonly unknown[];
  readonly loadingCollections: boolean;
  readonly loadingShowcases?: boolean;
  readonly showcases?: readonly unknown[];
}

interface ImportScreenScrollFlags {
  readonly archiveResult: unknown;
  readonly error: string;
}

interface ImportScreenExportTransfer {
  readonly selectedExportCollectionIds: readonly number[];
  readonly selectedExportShowcaseIds: readonly number[];
}

interface ImportScreenScrollState {
  readonly getPanelElement: () => HTMLDivElement | null;
  readonly panelScrollReference: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly scrollFadeClass: string;
  readonly setCanScrollDown: (canScroll: boolean) => void;
  readonly setCanScrollUp: (canScroll: boolean) => void;
}

interface ImportScreenScroll extends ImportScreenScrollState {
  readonly updatePanelScrollFades: () => void;
}

interface ScrollMetrics {
  readonly clientHeight: number;
  readonly scrollHeight: number;
  readonly scrollTop: number;
}

interface ImportScrollObserverContext {
  readonly getPanelElement: () => HTMLDivElement | null;
  readonly updatePanelScrollFades: () => void;
}

interface ImportScrollDependencies {
  readonly archiveResult: unknown;
  readonly collectionsLength: number;
  readonly error: string;
  readonly loadingCollections: boolean;
  readonly loadingShowcases: boolean;
  readonly selectedExportCollectionIdsLength: number;
  readonly selectedExportShowcaseIdsLength: number;
  readonly showcasesLength: number;
}

const { scrollFadeClassFor } = importScreenLayoutPartsModule,
  useImportScrollState =
    function useImportScrollState(): ImportScreenScrollState {
      const panelScrollReference = useRef<HTMLDivElement>(null),
        [canScrollUp, setCanScrollUp] = useState(false),
        [canScrollDown, setCanScrollDown] = useState(false);
      return {
        getPanelElement: (): HTMLDivElement | null =>
          panelScrollReference.current,
        panelScrollReference: {
          get current(): LockedHTMLDivElement | null {
            return panelScrollReference.current;
          },
        },
        scrollFadeClass: scrollFadeClassFor(canScrollUp, canScrollDown),
        setCanScrollDown,
        setCanScrollUp,
      };
    },
  updateImportScrollState = function updateImportScrollState(
    element: ScrollMetrics | null,
    setCanScrollUp: (canScroll: boolean) => void,
    setCanScrollDown: (canScroll: boolean) => void,
  ): void {
    if (!element) {
      setCanScrollUp(false);
      setCanScrollDown(false);
      return;
    }
    setCanScrollUp(element.scrollTop > 1);
    setCanScrollDown(
      element.scrollHeight - element.clientHeight - element.scrollTop > 1,
    );
  },
  startPanelScrollObserver = function startPanelScrollObserver(
    context: ImportScrollObserverContext,
  ): () => void {
    context.updatePanelScrollFades();
    const timer = setTimeout(context.updatePanelScrollFades, 0),
      element = context.getPanelElement(),
      observer = (function createObserver(): ResizeObserver | undefined {
        if (element && typeof ResizeObserver !== "undefined") {
          const created = new ResizeObserver(context.updatePanelScrollFades);
          created.observe(element);
          return created;
        }
        return undefined;
      })();
    return (): void => {
      clearTimeout(timer);
      observer?.disconnect();
    };
  },
  useImportScrollObserver = function useImportScrollObserver(
    context: ImportScrollObserverContext,
    dependencies: ImportScrollDependencies,
  ): void {
    const start = useEffectEvent(() => startPanelScrollObserver(context));
    useEffect(
      () => start(),
      [
        dependencies.archiveResult,
        dependencies.collectionsLength,
        dependencies.error,
        dependencies.loadingCollections,
        dependencies.loadingShowcases,
        dependencies.selectedExportCollectionIdsLength,
        dependencies.selectedExportShowcaseIdsLength,
        dependencies.showcasesLength,
      ],
    );
  },
  collectImportScrollDependencies = function collectImportScrollDependencies(
    properties: ImportScreenScrollProperties,
    flags: ImportScreenScrollFlags,
    exportTransfer: ImportScreenExportTransfer,
  ): ImportScrollDependencies {
    return {
      archiveResult: flags.archiveResult,
      collectionsLength: properties.collections.length,
      error: flags.error,
      loadingCollections: properties.loadingCollections,
      loadingShowcases: properties.loadingShowcases ?? false,
      selectedExportCollectionIdsLength:
        exportTransfer.selectedExportCollectionIds.length,
      selectedExportShowcaseIdsLength:
        exportTransfer.selectedExportShowcaseIds.length,
      showcasesLength: (properties.showcases ?? []).length,
    };
  },
  createPanelScrollUpdater = function createPanelScrollUpdater(
    getPanelElement: () => HTMLDivElement | null,
    setCanScrollUp: (canScroll: boolean) => void,
    setCanScrollDown: (canScroll: boolean) => void,
  ): () => void {
    return function updatePanelScrollFades(): void {
      updateImportScrollState(
        getPanelElement(),
        setCanScrollUp,
        setCanScrollDown,
      );
    };
  },
  useImportScreenScroll = function useImportScreenScroll(
    properties: ImportScreenScrollProperties,
    flags: ImportScreenScrollFlags,
    exportTransfer: ImportScreenExportTransfer,
  ): ImportScreenScroll {
    const state = useImportScrollState(),
      updatePanelScrollFades = createPanelScrollUpdater(
        state.getPanelElement,
        state.setCanScrollUp,
        state.setCanScrollDown,
      );
    useImportScrollObserver(
      {
        getPanelElement: state.getPanelElement,
        updatePanelScrollFades,
      },
      collectImportScrollDependencies(properties, flags, exportTransfer),
    );
    return { ...state, updatePanelScrollFades };
  },
  importScreenScrollModule = {
    useImportScreenScroll,
  };

export default importScreenScrollModule;
