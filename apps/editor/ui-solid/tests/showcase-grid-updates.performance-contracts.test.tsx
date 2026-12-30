/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/sort-imports, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn/consistent-function-scoping, unicorn/no-useless-undefined, vitest/padding-around-all -- Showcase grid update contracts render cards with reactive reorder state and observe row reports, cached menus, and drawers; the shared fixture and controller setup pushes the file over the line cap. */
import { createSignal } from "solid-js";
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "@solidjs/web";
import { fireEvent, render, screen } from "./support/solid-testing-library";
import MemoryRouter from "./support/memory-router";
import fixtureModule from "./support/fixtures";
import performanceRowsModule from "../src/lib/performance-rows";
import showcaseItemsGridContentModule from "../src/components/showcase-items-grid-content";
import showcaseItemsGridItemModule from "../src/components/showcase-items-grid-item";
import type ShowcaseItemsGridTypes from "../src/components/showcase-items-grid-types";

vi.mock("../src/components/showcase-items-grid-cards", () => {
  const cardFor =
    (kind: string) =>
    (): ((renderArguments: { readonly menu: JSX.Element }) => JSX.Element) =>
    (renderArguments: { readonly menu: JSX.Element }): JSX.Element => (
      <div class="showcase-card" data-card={kind}>
        {renderArguments.menu}
      </div>
    );
  return {
    default: {
      renderCatalogEntryCard: cardFor("catalog"),
      renderGroupingCard: cardFor("grouping"),
      renderNoteCard: cardFor("note"),
    },
  };
});

type ShowcaseCellGridProperties =
  ShowcaseItemsGridTypes["ShowcaseCellGridProperties"];
type ShowcaseReorderController =
  ShowcaseItemsGridTypes["ShowcaseItemsGridContentProperties"]["reorder"];
type ShowcaseDrawerTarget = ShowcaseItemsGridTypes["ReorderDrawerTarget"];
interface PlacementTarget {
  readonly nodeId: number;
  readonly placement: "before";
}

interface ReorderSignals {
  readonly draggedId?: () => number | undefined;
  readonly drawerId?: () => number | undefined;
  readonly drawerTarget?: () => ShowcaseDrawerTarget | undefined;
  readonly dropTarget?: () => PlacementTarget | undefined;
  readonly springId?: () => number | undefined;
}

const { makeNote, makeShowcaseNode } = fixtureModule,
  { PERF_ROWS_KEY } = performanceRowsModule,
  { ShowcaseItemsGridContent } = showcaseItemsGridContentModule,
  { isSameGridItemInteraction } = showcaseItemsGridItemModule,
  noop = function noop(): void {
    return;
  },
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
  noteNode = makeShowcaseNode({
    id: 42,
    node_type: "note",
    note: makeNote({ id: 4 }),
    note_id: 4,
  }),
  secondNode = makeShowcaseNode({
    id: 43,
    node_type: "note",
    note: makeNote({ id: 5 }),
    note_id: 5,
  }),
  groupingNode = makeShowcaseNode({
    children: [noteNode],
    id: 44,
    name: "Group",
    node_type: "grouping",
  }),
  makeGrid = function makeGrid(
    items: readonly ReturnType<typeof makeShowcaseNode>[],
  ): ShowcaseCellGridProperties {
    return {
      canDuplicate: false,
      catalogLayout: "labels",
      items,
      onAdd: noop,
      onAddGroupingAfter: noop,
      onAddNoteAfter: noop,
      onAddShellAfter: noop,
      onClearCover: noop,
      onDuplicate: noop,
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
    };
  },
  makeReorderController = function makeReorderController(
    signals: Readonly<ReorderSignals> = {},
  ): ShowcaseReorderController {
    return {
      ...actions,
      actions,
      get draggedId(): number | undefined {
        return signals.draggedId?.();
      },
      get drawerId(): number | undefined {
        return signals.drawerId?.();
      },
      get drawerTarget(): ShowcaseDrawerTarget | undefined {
        return signals.drawerTarget?.();
      },
      get dropTarget(): PlacementTarget | undefined {
        return signals.dropTarget?.();
      },
      get springId(): number | undefined {
        return signals.springId?.();
      },
    };
  },
  settle = async function settle(): Promise<void> {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
  },
  reportSet = function reportSet(): Set<number> {
    const rows = new Set<number>();
    Reflect.set(globalThis, PERF_ROWS_KEY, rows);
    return rows;
  },
  renderGrid = function renderGrid(
    grid: ShowcaseCellGridProperties,
    reorder: ShowcaseReorderController,
  ): ReturnType<typeof render> {
    return render(() => (
      <MemoryRouter>
        <ShowcaseItemsGridContent grid={grid} reorder={reorder} />
      </MemoryRouter>
    ));
  },
  cardCells = function cardCells(
    container: LockedHTMLElement,
  ): readonly LockedHTMLElement[] {
    return [
      ...container.querySelectorAll<HTMLElement>(".showcase-reorder-cell"),
    ];
  },
  cardNodes = function cardNodes(
    container: LockedHTMLElement,
  ): readonly Element[] {
    return [
      ...container.querySelectorAll(
        ".showcase-reorder-cell, .showcase-card, .showcase-item-menu-trigger",
      ),
    ];
  },
  expectNodesSame = function expectNodesSame(
    container: LockedHTMLElement,
    before: readonly Element[],
  ): void {
    const after = cardNodes(container);

    expect(after).toHaveLength(before.length);
    for (const [index, node] of after.entries()) {
      expect(node).toBe(before[index]);
    }
  };

describe("showcase grid item interaction equality", () => {
  test("treats equal interactions as unchanged and detects each change", () => {
    expect.hasAssertions();

    type ShowcaseGridItemInteraction = Parameters<
      typeof isSameGridItemInteraction
    >[0];
    const interaction: ShowcaseGridItemInteraction = {
        drawerDraggedId: undefined,
        drawerTarget: undefined,
        dropPlacement: undefined,
        isDragged: false,
        isDrawerOpen: false,
        isSpringing: false,
      },
      drawerTarget: ShowcaseDrawerTarget = {
        childId: 7,
        parentId: 8,
        placement: "into",
      },
      withDrawer = { ...interaction, drawerTarget },
      changedValues: readonly Partial<typeof interaction>[] = [
        { drawerDraggedId: 7 },
        { drawerTarget: { ...drawerTarget, childId: 9 } },
        { dropPlacement: "before" },
        { isDragged: true },
        { isDrawerOpen: true },
        { isSpringing: true },
      ];

    expect(isSameGridItemInteraction(interaction, { ...interaction })).toBe(
      true,
    );
    expect(
      isSameGridItemInteraction(withDrawer, {
        ...withDrawer,
        drawerTarget: { ...drawerTarget },
      }),
    ).toBe(true);
    expect(
      isSameGridItemInteraction(withDrawer, {
        ...withDrawer,
        drawerTarget: undefined,
      }),
    ).toBe(false);
    for (const changed of changedValues) {
      expect(
        isSameGridItemInteraction(interaction, {
          ...interaction,
          ...changed,
        }),
      ).toBe(false);
    }
  });
});

describe("showcase grid item updates", () => {
  test("updates only the drop target card and keeps cards and menus mounted", async () => {
    expect.hasAssertions();

    const [dropTarget, setDropTarget] = createSignal<
        PlacementTarget | undefined
      >(undefined),
      rows = reportSet(),
      view = renderGrid(
        makeGrid([noteNode, secondNode]),
        makeReorderController({ dropTarget }),
      );
    try {
      await settle();
      rows.clear();
      const cells = cardCells(view.container),
        nodes = cardNodes(view.container);

      expect(cells).toHaveLength(2);
      expect(
        view.container.querySelectorAll(".showcase-item-menu-trigger"),
      ).toHaveLength(2);

      setDropTarget({ nodeId: secondNode.id, placement: "before" });
      await settle();

      expect([...rows]).toStrictEqual([secondNode.id]);
      expectNodesSame(view.container, nodes);
    } finally {
      view.unmount();
      Reflect.deleteProperty(globalThis, PERF_ROWS_KEY);
    }
  });

  test("keeps the grouping drawer reactive while its cell stays mounted", async () => {
    expect.hasAssertions();

    const [drawerId, setDrawerId] = createSignal<number | undefined>(undefined),
      [drawerTarget, setDrawerTarget] = createSignal<
        ShowcaseDrawerTarget | undefined
      >(undefined),
      view = renderGrid(
        makeGrid([groupingNode]),
        makeReorderController({ drawerId, drawerTarget }),
      );

    expect(view.container.querySelector(".showcase-spring-drawer")).toBeNull();

    setDrawerId(groupingNode.id);
    await settle();
    expect(
      view.container.querySelector(".showcase-spring-drawer"),
    ).toHaveTextContent("Group");

    setDrawerTarget({
      childId: undefined,
      parentId: groupingNode.id,
      placement: "into",
    });
    await settle();
    expect(view.container.querySelector(".showcase-spring-drawer")).toHaveClass(
      "showcase-spring-drawer--target",
    );

    setDrawerId(undefined);
    await settle();
    expect(view.container.querySelector(".showcase-spring-drawer")).toBeNull();
  });

  test("keeps the cached menu reactive when grid flags change", async () => {
    expect.hasAssertions();

    const [canDuplicate, setCanDuplicate] = createSignal(false),
      grid: ShowcaseCellGridProperties = {
        ...makeGrid([groupingNode]),
        get canDuplicate(): boolean {
          return canDuplicate();
        },
      },
      view = renderGrid(grid, makeReorderController()),
      trigger = view.container.querySelector<HTMLElement>(
        ".showcase-item-menu-trigger",
      );

    expect(trigger).not.toBeNull();
    // oxlint-disable-next-line typescript/no-non-null-assertion -- Asserted above.
    fireEvent.click(trigger!);
    await expect(
      screen.findByRole("menuitem", { name: "Duplicate to showcase…" }),
    ).resolves.toBeDisabled();

    setCanDuplicate(true);
    await settle();

    expect(
      screen.getByRole("menuitem", { name: "Duplicate to showcase…" }),
    ).not.toBeDisabled();
  });
});
