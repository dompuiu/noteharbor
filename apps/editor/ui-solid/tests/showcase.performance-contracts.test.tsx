/* oxlint-disable eslint/max-lines-per-function, eslint/max-statements, eslint/sort-imports, solid/reactivity, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn/no-useless-undefined, vitest/padding-around-all -- Showcase performance contracts render one grid card with reactive props and observe row reporting. */
import { createSignal } from "solid-js";
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "@solidjs/web";
import { render } from "./support/solid-testing-library";
import fixtureModule from "./support/fixtures";
import performanceRowsModule from "../src/lib/performance-rows";
import showcaseItemsGridCellModule from "../src/components/showcase-items-grid-cell";
import type ShowcaseItemsGridTypes from "../src/components/showcase-items-grid-types";

vi.mock("../src/components/showcase-items-grid-cards", () => ({
  default: {
    renderCatalogEntryCard: (): (() => JSX.Element) => (): JSX.Element => (
      <div>catalog</div>
    ),
    renderGroupingCard: (): (() => JSX.Element) => (): JSX.Element => (
      <div>grouping</div>
    ),
    renderNoteCard: (): (() => JSX.Element) => (): JSX.Element => (
      <div>note</div>
    ),
  },
}));

type ShowcaseGridItemProperties =
  ShowcaseItemsGridTypes["ShowcaseGridItemProperties"];
type ShowcaseCellGridProperties =
  ShowcaseItemsGridTypes["ShowcaseCellGridProperties"];

const { makeNote, makeShowcaseNode } = fixtureModule,
  { PERF_ROWS_KEY } = performanceRowsModule,
  { ShowcaseGridItem } = showcaseItemsGridCellModule,
  noop = function noop(): void {
    return;
  },
  node = makeShowcaseNode({
    id: 42,
    node_type: "note",
    note: makeNote({ id: 4 }),
    note_id: 4,
  }),
  actions = {
    clear: noop,
    handleDragLeave: noop,
    handleDragOver: noop,
    handleDragStart: noop,
    handleDrawerDragOver: noop,
    handleDrawerDrop: noop,
    handleDrawerIntoDragOver: noop,
    handleDrawerIntoDrop: noop,
    handleDrawerSurfaceDragOver: noop,
    handleDrawerSurfaceDrop: noop,
    handleDrop: noop,
  },
  grid: ShowcaseCellGridProperties = {
    canDuplicate: false,
    catalogLayout: "labels",
    items: [node],
    onAdd: noop,
    onAddGroupingAfter: noop,
    onAddNoteAfter: noop,
    onAddShellAfter: noop,
    onClearCover: noop,
    onEditShell: noop,
    onMove: (): boolean => true,
    onOpenGrouping: noop,
    onOpenNote: noop,
    onOpenShell: noop,
    onRemove: noop,
    onRenameGrouping: noop,
    onReorder: noop,
    onSetCover: noop,
    parent: undefined,
    photoSize: "small",
    reorderEnabled: true,
  },
  reportSet = function reportSet(): Set<number> {
    const rows = new Set<number>();
    Reflect.set(globalThis, PERF_ROWS_KEY, rows);
    return rows;
  },
  settle = async function settle(): Promise<void> {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
  },
  renderCard = function renderCard(
    properties: () => Pick<
      ShowcaseGridItemProperties,
      "dropPlacement" | "isDragged"
    >,
  ): ReturnType<typeof render> {
    const cardProperties = (): ShowcaseGridItemProperties => {
      const current = properties();
      return {
        actions,
        drawerDraggedId: undefined,
        drawerTarget: undefined,
        dropPlacement: current.dropPlacement,
        grid,
        isDragged: current.isDragged,
        isDrawerOpen: false,
        isSpringing: false,
        node,
      };
    };
    return render(() => <ShowcaseGridItem {...cardProperties()} />);
  };

describe("showcase performance row reporting", () => {
  test("skips card reporting when no performance hook is installed", async () => {
    expect.hasAssertions();

    const reportSpy = vi.spyOn(performanceRowsModule, "reportPerformanceRow"),
      [dropPlacement, setDropPlacement] = createSignal<
        "before" | "after" | "into" | undefined
      >(undefined),
      view = renderCard(() => ({
        dropPlacement: dropPlacement(),
        isDragged: false,
      }));
    try {
      await settle();
      setDropPlacement("before");
      await settle();

      expect(reportSpy).not.toHaveBeenCalled();
    } finally {
      view.unmount();
      reportSpy.mockRestore();
    }
  });

  test("reports the card when a reactive drop prop changes", async () => {
    expect.hasAssertions();

    const [dropPlacement, setDropPlacement] = createSignal<
        "before" | "after" | "into" | undefined
      >(undefined),
      rows = reportSet(),
      view = renderCard(() => ({
        dropPlacement: dropPlacement(),
        isDragged: false,
      }));
    try {
      await settle();
      expect(rows.has(node.id)).toBe(true);
      rows.clear();

      setDropPlacement("before");
      await settle();

      expect(rows.has(node.id)).toBe(true);
    } finally {
      view.unmount();
      Reflect.deleteProperty(globalThis, PERF_ROWS_KEY);
    }
  });

  test("reports the card when dragged state changes", async () => {
    expect.hasAssertions();

    const [isDragged, setIsDragged] = createSignal(false),
      rows = reportSet(),
      view = renderCard(() => ({
        dropPlacement: undefined,
        isDragged: isDragged(),
      }));
    try {
      await settle();
      rows.clear();

      setIsDragged(true);
      await settle();

      expect(rows.has(node.id)).toBe(true);
    } finally {
      view.unmount();
      Reflect.deleteProperty(globalThis, PERF_ROWS_KEY);
    }
  });
});
