import type DomainTypes from "../types/domain";
import type { FocusController } from "./showcase-grid-focus";
import type ShowcaseGridLayoutTypes from "./showcase-grid-layout-types";
import type ShowcaseGridWindowTypes from "./showcase-grid-window-types";
import showcaseGridLayoutModule from "./showcase-grid-layout";
import showcaseGridMeasureModule from "./showcase-grid-measure";

type GridWindowMeasurements = ShowcaseGridWindowTypes["GridWindowMeasurements"];
type GridWindowState = ShowcaseGridWindowTypes["GridWindowState"];
type GridViewport = ShowcaseGridLayoutTypes["GridViewport"];
type RowStartLayout = ShowcaseGridLayoutTypes["RowStartLayout"];
type RevealContext = ShowcaseGridWindowTypes["RevealContext"];
type GridControllerOptions = ShowcaseGridWindowTypes["GridControllerOptions"];

interface RevealRow {
  readonly row: number;
  readonly rowHeight: number;
  readonly rowTop: number;
}

interface RevealWindowInput {
  readonly context: Readonly<RevealContext>;
  readonly grid: LockedHTMLElement;
  readonly measurements: Readonly<GridWindowMeasurements>;
  readonly row: number;
}

interface RevealTarget {
  readonly context: Readonly<RevealContext>;
  readonly grid: LockedHTMLElement;
  readonly index: number;
  readonly selector: string;
}

interface RevealCallbacks {
  readonly revealIndex: (index: number) => boolean;
  readonly revealNode: (nodeId: number, selector?: string) => boolean;
}

const { buildGridWindow, buildRowStarts, isSameGridWindow, overscanFor } =
    showcaseGridLayoutModule,
  { readGridViewport, scrollGridRow } = showcaseGridMeasureModule,
  FALLBACK_VIEWPORT_HEIGHT = 768,
  resolveRevealSelector = function resolveRevealSelector(
    item: DomainTypes.ShowcaseNode,
    selector: string | undefined,
  ): string {
    if (selector !== undefined && selector !== "") {
      return selector;
    }
    return `.showcase-card[data-showcase-node-id="${item.id}"]`;
  },
  isExistingCardFocused = function isExistingCardFocused(
    grid: LockedHTMLElement,
    selector: string,
  ): boolean {
    const existing = grid.querySelector<HTMLElement>(selector);
    if (existing) {
      existing.focus();
      return true;
    }
    return false;
  },
  rowIndexFor = function rowIndexFor(
    index: number,
    columns: number,
  ): number | undefined {
    if (columns <= 0) {
      return undefined;
    }
    return Math.floor(index / columns);
  },
  revealRowAt = function revealRowAt(
    row: number,
    gap: number,
    layout: Readonly<RowStartLayout>,
  ): RevealRow {
    const rowTop = layout.starts[row];
    return {
      row,
      rowHeight: layout.starts[row + 1] - rowTop - gap,
      rowTop,
    };
  },
  revealRowFor = function revealRowFor(
    index: number,
    measurements: Readonly<GridWindowMeasurements>,
    layout: Readonly<RowStartLayout>,
  ): RevealRow | undefined {
    const columns = measurements.columns.current,
      row = rowIndexFor(index, columns);
    if (row === undefined || row >= layout.rowCount) {
      return undefined;
    }
    return revealRowAt(row, measurements.gap.current, layout);
  },
  prepareRevealRow = function prepareRevealRow(
    context: Readonly<RevealContext>,
    index: number,
    measurements: Readonly<GridWindowMeasurements>,
  ): RevealRow | undefined {
    const columns = measurements.columns.current,
      layout = buildRowStarts({
        columns,
        defaultHeight: measurements.defaultHeight.current,
        gap: measurements.gap.current,
        heights: measurements.heights,
        itemCount: context.items.length,
      });
    return revealRowFor(index, measurements, layout);
  },
  revealedWindowFor = function revealedWindowFor(
    input: Readonly<RevealWindowInput>,
    viewport: Readonly<GridViewport>,
  ): GridWindowState {
    const { context, measurements } = input,
      columns = measurements.columns.current,
      defaultHeight = measurements.defaultHeight.current,
      gap = measurements.gap.current;
    return buildGridWindow({
      columns,
      defaultHeight,
      forcedRow: input.row,
      gap,
      heights: measurements.heights,
      itemCount: context.items.length,
      overscanPx: overscanFor(defaultHeight, gap),
      viewportBottom: viewport.localBottom,
      viewportTop: viewport.localTop,
    });
  },
  scheduleRevealedWindow = function scheduleRevealedWindow(
    input: Readonly<RevealWindowInput>,
  ): void {
    const viewport = readGridViewport(
        input.grid,
        input.measurements.scroller.current,
      ),
      next = revealedWindowFor(input, viewport);
    input.context.setWindow((current) => {
      if (isSameGridWindow(current, next)) {
        return current;
      }
      return next;
    });
  },
  scrollAndScheduleReveal = function scrollAndScheduleReveal(
    target: Readonly<RevealTarget>,
    measurements: Readonly<GridWindowMeasurements>,
    row: Readonly<RevealRow>,
  ): void {
    scrollGridRow({
      grid: target.grid,
      rowHeight: row.rowHeight,
      rowTop: row.rowTop,
      scroller: measurements.scroller.current,
    });
    scheduleRevealedWindow({
      context: target.context,
      grid: target.grid,
      measurements,
      row: row.row,
    });
  },
  isRevealedRowFocused = function isRevealedRowFocused(
    target: Readonly<RevealTarget>,
  ): boolean {
    const measurements = target.context.measurements.current,
      row = prepareRevealRow(target.context, target.index, measurements);
    if (!row) {
      return false;
    }
    Reflect.set(target.context.pendingFocus, "current", {
      index: target.index,
      selector: target.selector,
    });
    scrollAndScheduleReveal(target, measurements, row);
    return true;
  },
  revealTargetFor = function revealTargetFor(
    context: Readonly<RevealContext>,
    index: number,
    selector: string | undefined,
  ): RevealTarget | undefined {
    const grid = context.gridReference.current,
      item = context.items.at(index);
    if (!grid || !item) {
      return undefined;
    }
    return {
      context,
      grid,
      index,
      selector: resolveRevealSelector(item, selector),
    };
  },
  isGridItemRevealed = function isGridItemRevealed(
    context: Readonly<RevealContext>,
    index: number,
    selector?: string,
  ): boolean {
    const target = revealTargetFor(context, index, selector);
    if (!target) {
      return false;
    }
    if (isExistingCardFocused(target.grid, target.selector)) {
      return true;
    }
    return isRevealedRowFocused(target);
  },
  createRevealCallbacks = function createRevealCallbacks(
    context: Readonly<RevealContext>,
  ): RevealCallbacks {
    return {
      revealIndex: (index): boolean => isGridItemRevealed(context, index),
      revealNode: (nodeId, selector): boolean => {
        const index = context.items.findIndex((item) => item.id === nodeId);
        if (index === -1) {
          return false;
        }
        return isGridItemRevealed(context, index, selector);
      },
    };
  },
  desktopViewportHeight = function desktopViewportHeight(): number {
    if (innerHeight > 0) {
      return innerHeight;
    }
    return FALLBACK_VIEWPORT_HEIGHT;
  },
  computeControllerPageStep = function computeControllerPageStep(
    measurements: Readonly<GridWindowMeasurements>,
  ): number {
    const gap = measurements.gap.current,
      firstHeight =
        measurements.heights.get(0) ?? measurements.defaultHeight.current,
      pitch = firstHeight + gap,
      rows = Math.max(1, Math.floor(desktopViewportHeight() / pitch));
    return Math.max(1, measurements.columns.current) * rows;
  },
  buildFocusController = function buildFocusController(
    options: Readonly<GridControllerOptions>,
  ): FocusController {
    const callbacks = createRevealCallbacks(options);
    return {
      pageStep: (): number =>
        computeControllerPageStep(options.measurements.current),
      readItems: (): readonly DomainTypes.ShowcaseNode[] => options.items,
      revealIndex: callbacks.revealIndex,
      revealNode: callbacks.revealNode,
    };
  },
  showcaseGridWindowRevealModule = {
    buildFocusController,
  };

export default showcaseGridWindowRevealModule;
