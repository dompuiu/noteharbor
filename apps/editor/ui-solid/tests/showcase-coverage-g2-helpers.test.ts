/* oxlint-disable eslint/arrow-body-style, eslint/init-declarations, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, eslint/sort-keys, typescript/explicit-function-return-type, typescript/no-unsafe-type-assertion, typescript/no-unnecessary-type-assertion, unicorn/max-nested-calls, unicorn/no-null, unicorn/no-useless-undefined, unicorn/prefer-global-this, unicorn-js/consistent-arrow-return-style, unicorn-js/no-unnecessary-parameters, vitest/no-conditional-in-test, vitest/padding-around-all -- Focused coverage cases group independent helper modules and build minimal DOM doubles. */
import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../src/types/domain";
import fakeResizeObserver from "./support/fake-resize-observer";
import fixturesModule from "./support/fixtures";
import showcaseActionHelpersModule from "../src/lib/showcase-action-helpers";
import showcaseActionPlacementModule from "../src/lib/showcase-action-placement";
import showcaseGridLayoutModule from "../src/lib/showcase-grid-layout";
import showcaseGridFocusModule from "../src/lib/showcase-grid-focus";
import showcaseItemMenuListActionsModule from "../src/lib/showcase-item-menu-list-actions";
import showcaseNoteEditorHelpersModule from "../src/lib/use-showcase-note-editor-helpers";
import showcaseNoteLabelsModule from "../src/lib/showcase-note-labels";
import showcasePickerListHelpersModule from "../src/lib/showcase-picker-list-helpers";
import showcasePickerViewModel from "../src/lib/showcase-picker-view";
import showcasePreviewModule from "../src/lib/showcase-preview";
import createDragHandlers from "../src/lib/showcase-reorder-drag";
import showcaseReorderDropTargetDomModule from "../src/lib/showcase-reorder-drop-target-dom";
import showcaseReorderGeometryModule from "../src/lib/showcase-reorder-geometry";
import showcaseScreenModule from "../src/lib/showcase-screen";
import showcaseScreenDragLabelsModule from "../src/lib/showcase-screen-drag-labels";
import showcaseShortcutsHelpersModule from "../src/lib/use-showcase-shortcuts-helpers";
import showcaseTreeCatalogLabelsModule from "../src/lib/showcase-tree-catalog-labels";
import showcaseTreeIndexModule from "../src/lib/showcase-tree-index";
import showcaseTreeMutateModule from "../src/lib/showcase-tree-mutate";
import showcaseTreeOwnershipModule from "../src/lib/showcase-tree-ownership";
import showcaseViewHelpersModule from "../src/lib/showcase-view-helpers";
import showcaseViewStateModule from "../src/lib/use-showcase-view-state";
import previewHandlerModule from "../src/lib/use-showcase-preview-handlers";

const { makeCategory, makeNote, makeShowcase, makeShowcaseNode } =
    fixturesModule,
  { noteOwnershipPayload } = showcaseScreenModule,
  { buildShowcaseTreeIndex, findNodePathFromIndex } = showcaseTreeIndexModule,
  {
    categoryNodeValue,
    createShowcasesRefresher,
    replaceFailureMessage,
    resolveOwnershipFocusSelector,
    swapFailureMessage,
  } = showcaseActionHelpersModule,
  { dragOutcomeLabel } = showcaseScreenDragLabelsModule,
  {
    buildShowcasePreviewSearch,
    collectShowcasePreviewNotes,
    parseShowcasePreviewParam,
  } = showcasePreviewModule,
  { cardNode, pageStep, parentNodeFor } = showcaseShortcutsHelpersModule,
  { refreshShowcaseRail, resolveEditingNote, restoreShowcaseCardFocus } =
    showcaseNoteEditorHelpersModule,
  { appendChildren } = showcaseTreeMutateModule,
  { isCenter, isNoopMove } = showcaseReorderGeometryModule,
  { resolveDropTarget, syncDropTargetDom } = showcaseReorderDropTargetDomModule,
  { applyPickerView } = showcasePickerViewModel,
  { resolveViewDerived } = showcaseViewStateModule,
  { clearPreviewRequest } = previewHandlerModule,
  { includeForcedRow } = showcaseGridLayoutModule,
  { removeAction } = showcaseItemMenuListActionsModule,
  { showcaseNodeTypeLabel } = showcaseTreeCatalogLabelsModule,
  { searchWithoutNode } = showcaseViewHelpersModule,
  { showcaseCountLabel } = showcaseTreeOwnershipModule,
  { formatShowcaseCatalogNumber } = showcaseNoteLabelsModule,
  { moveBaseIndex, observePreviewResize, pageBaseIndex } =
    showcasePickerListHelpersModule,
  { placementParentError } = showcaseActionPlacementModule,
  { registerShowcaseGridController } = showcaseGridFocusModule,
  dragState = function dragState(
    overrides: Readonly<Partial<DomainTypes.ShowcaseNode>> = {},
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      id: 1,
      name: "Cat",
      node_type: "category",
      ...overrides,
    });
  },
  noteNode = function noteNode(
    id: number,
    children: readonly DomainTypes.ShowcaseNode[] = [],
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children,
      id,
      name: `N${id}`,
      node_type: "note",
    });
  },
  grouping = function grouping(
    id: number,
    children: readonly DomainTypes.ShowcaseNode[] = [],
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children,
      id,
      name: `G${id}`,
      node_type: "grouping",
    });
  },
  category = function category(
    id: number,
    children: readonly DomainTypes.ShowcaseNode[] = [],
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children,
      id,
      name: `C${id}`,
      node_type: "category",
    });
  },
  rect = function rect(
    top: number,
    height: number,
    width = 100,
  ): LockedDOMRect {
    return {
      bottom: top + height,
      height,
      left: 0,
      right: width,
      toJSON: (): Record<string, never> => ({}),
      top,
      width,
      x: 0,
      y: top,
    } as LockedDOMRect;
  },
  makeCard = function makeCard(
    bounds: Readonly<LockedDOMRect>,
  ): LockedHTMLElement {
    return {
      getBoundingClientRect: (): LockedDOMRect => bounds,
    } as LockedHTMLElement;
  };

describe("showcase screen ownership payload tags", () => {
  test("keeps string and named tag values and drops malformed ones", () => {
    expect.hasAssertions();

    const note = makeNote({
      tags: [
        "front",
        { name: "owned" },
        { name: 42 },
        { other: "x" },
        null,
        7,
      ] as unknown as readonly DomainTypes.Tag[],
    });

    expect(noteOwnershipPayload(note, true).tags).toStrictEqual([
      "front",
      "owned",
    ]);
  });

  test("returns no tags when the tags field is not an array", () => {
    expect.hasAssertions();

    const note = makeNote({
      tags: undefined as unknown as readonly DomainTypes.Tag[],
    });

    expect(noteOwnershipPayload(note, false).tags).toStrictEqual([]);
  });
});

describe("showcase tree index paths", () => {
  test("returns node paths and tolerates missing entries", () => {
    expect.hasAssertions();

    const child = noteNode(3),
      parent = grouping(2, [child]),
      index = buildShowcaseTreeIndex([category(1, [parent])]);

    expect(
      findNodePathFromIndex(index, 2).map((node) => node.id),
    ).toStrictEqual([1, 2]);
    expect(findNodePathFromIndex(index, 999)).toStrictEqual([]);

    const brokenIndex = {
      byId: {
        1: {
          node: parent,
          noteCount: 0,
          parentId: 1,
          path: [1, 2],
        },
      },
      noteNodeIdByNoteId: {},
      roots: [],
    } as unknown as Parameters<typeof findNodePathFromIndex>[0];

    expect(findNodePathFromIndex(brokenIndex, 1)).toStrictEqual([parent]);
  });
});

describe("showcase action helpers", () => {
  test("falls back to the filter button when the ownership cell is absent", () => {
    expect.hasAssertions();

    expect(
      resolveOwnershipFocusSelector(
        { nodeId: 7, role: "check" },
        { current: null },
        "owned",
      ),
    ).toBe('[data-showcase-filter="owned"]');
  });

  test("builds category node values for matched and new categories", () => {
    expect.hasAssertions();

    const match = makeCategory({ id: 9, name: "Romania" });

    expect(categoryNodeValue("  Romania ", match)).toStrictEqual({
      category_id: 9,
      type: "category",
    });
    expect(categoryNodeValue("Romania", undefined)).toStrictEqual({
      name: "Romania",
      type: "category",
    });
  });

  test("selects failure and refresh messages for note replacements", async () => {
    expect.hasAssertions();

    expect(replaceFailureMessage(false)).toBe("Could not replace the note.");
    expect(swapFailureMessage(false)).toBe("The note was not replaced.");

    const refresher = createShowcasesRefresher();

    await expect(refresher()).resolves.toBeUndefined();
  });
});

describe("showcase drag outcome labels", () => {
  test("renders placement labels, drawer labels, and the empty fallback", () => {
    expect.hasAssertions();

    const nodes = [dragState()];

    expect(dragOutcomeLabel(undefined, nodes)).toBe("");
    expect(
      dragOutcomeLabel(
        {
          drawerTarget: { childId: undefined, placement: "after" },
          sourceId: 1,
        },
        nodes,
      ),
    ).toBe("Inside “item” · after “item”");
    expect(
      dragOutcomeLabel(
        {
          sourceId: 1,
          target: { nodeId: 1, placement: "before" },
        },
        nodes,
      ),
    ).toBe("Before “Cat”");
  });
});

describe("showcase preview helpers", () => {
  test("ignores missing trees and rejects malformed preview parameters", () => {
    expect.hasAssertions();

    expect(collectShowcasePreviewNotes(undefined)).toStrictEqual([]);
    expect(parseShowcasePreviewParam("abc:front")).toBeUndefined();
    expect(parseShowcasePreviewParam("12:side")).toBeUndefined();
    expect(buildShowcasePreviewSearch({})).toBe("");
  });
});

describe("showcase shortcut helpers", () => {
  test("uses a single card height as the page pitch", () => {
    expect.hasAssertions();

    expect(pageStep([makeCard(rect(0, 80))])).toBe(1);

    vi.stubGlobal("innerHeight", 80);

    const cards = [makeCard(rect(0, 80)), makeCard(rect(0, 80))];

    expect(pageStep(cards)).toBe(2);
  });

  test("falls back to one row when the viewport height is zero", () => {
    expect.hasAssertions();

    vi.stubGlobal("innerHeight", 0);

    const cards = [makeCard(rect(0, 50)), makeCard(rect(100, 50))];

    expect(pageStep(cards)).toBe(1);
  });

  test("resolves parent nodes and ignores root nodes", () => {
    expect.hasAssertions();

    const child = noteNode(2),
      root = category(1, [child]),
      nodes = [root];

    expect(parentNodeFor(root, nodes)).toBeUndefined();
    expect(parentNodeFor(child, nodes)).toBe(root);
  });

  test("ignores cards without a numeric node id", () => {
    expect.hasAssertions();

    expect(
      cardNode({ dataset: {} } as LockedHTMLElement, [category(1)]),
    ).toBeUndefined();
  });
});

describe("showcase note editor helpers", () => {
  test("returns undefined when an editing note's node has no note", () => {
    expect.hasAssertions();

    const nodes = [
      makeShowcaseNode({
        id: 7,
        node_type: "note",
        note_id: 99,
        note: undefined,
        children: [],
      }),
    ];

    expect(resolveEditingNote(99, nodes)).toBeUndefined();
    expect(resolveEditingNote(undefined, nodes)).toBeUndefined();
  });

  test("refreshes a missing showcase rail quietly", async () => {
    expect.hasAssertions();

    await expect(refreshShowcaseRail()).resolves.toBeUndefined();
  });

  test("stops when the virtual grid already reveals the card", () => {
    expect.hasAssertions();

    const section = document.createElement("section"),
      grid = document.createElement("div"),
      dispose = registerShowcaseGridController(grid, {
        pageStep: (): number => 1,
        readItems: (): readonly DomainTypes.ShowcaseNode[] => [noteNode(5)],
        revealIndex: (): boolean => true,
        revealNode: (): boolean => true,
      });

    grid.dataset.showcaseVirtualGrid = "true";
    section.append(grid);
    document.body.append(section);

    restoreShowcaseCardFocus({ current: section }, 5);

    expect(document.activeElement).toBe(document.body);
    dispose();
  });
});

describe("showcase tree mutate appends", () => {
  test("keeps the same tree when the parent is missing", () => {
    expect.hasAssertions();

    const nodes = [category(1, [grouping(2, [noteNode(3)])])],
      next = appendChildren(nodes, 999, [noteNode(4)]);

    expect(next).toBe(nodes);
  });
});

describe("showcase reorder geometry and DOM helpers", () => {
  test("rejects zero-width centers and missing move nodes", () => {
    expect.hasAssertions();

    expect(
      isCenter({ clientX: 10 } as LockedShowcaseDragEvent, rect(0, 100, 0)),
    ).toBe(false);
    expect(
      isNoopMove({
        nodes: [noteNode(1)],
        placement: "before",
        sourceId: 999,
        targetId: 1,
      }),
    ).toBe(true);
  });

  test("leaves identical drop targets untouched and resolves updater values", () => {
    expect.hasAssertions();

    const target = { nodeId: 1, placement: "before" } as const;

    syncDropTargetDom(target, target);
    syncDropTargetDom(undefined, undefined);

    expect(resolveDropTarget(undefined, target)).toBeUndefined();
    expect(resolveDropTarget((current) => current, target)).toBe(target);
  });
});

describe("showcase picker view sorting", () => {
  test("handles missing collection order and descending default order", () => {
    expect.hasAssertions();

    const first = makeNote({ collection_order: 1, id: 1 }),
      second = makeNote({ collection_order: 2, id: 2 }),
      unordered = makeNote({
        collection_order: Number.NaN,
        id: 3,
      });

    expect(
      applyPickerView([first, second, unordered], {
        sortDirection: "desc",
      }).map((note) => note.id),
    ).toStrictEqual([3, 2, 1]);
    expect(
      applyPickerView([unordered], {
        sortKey: "collection_name",
      }).map((note) => note.id),
    ).toStrictEqual([3]);
  });
});

describe("showcase grid forced rows", () => {
  test("returns the original window when the forced row is out of range", () => {
    expect.hasAssertions();

    const windowRange = {
        bottomSpacerHeight: 0,
        columns: 1,
        endIndex: 1,
        endRow: 1,
        startIndex: 0,
        startRow: 0,
        topSpacerHeight: 0,
      },
      result = includeForcedRow({
        forcedRow: 2,
        gap: 10,
        rowCount: 1,
        starts: [0],
        windowRange,
      });

    expect(result).toStrictEqual({
      bottomSpacerHeight: 0,
      endRow: 1,
      startRow: 0,
      topSpacerHeight: 0,
    });
  });
});

describe("showcase labels, view, and ownership helpers", () => {
  test("labels categories, removes node search, and counts fallback values", () => {
    expect.hasAssertions();

    expect(showcaseNodeTypeLabel(category(1))).toBe("Category");
    expect(searchWithoutNode("?node=1&foo=bar")).toBe("?foo=bar");
    expect(
      showcaseCountLabel(
        makeShowcase({
          catalog_entry_count: 2,
          entry_count: 4,
          owned_count: "unknown" as unknown as number,
        }),
      ),
    ).toBe("0 / 4");
  });

  test("drops empty compact catalog values and omits actions without handlers", () => {
    expect.hasAssertions();

    expect(formatShowcaseCatalogNumber({ compact: true, value: "P" })).toBe("");
    expect(removeAction({} as never)).toStrictEqual([]);
  });
});

describe("showcase picker list helpers", () => {
  test("observes preview resizes and resolves base indices", () => {
    expect.hasAssertions();

    vi.stubGlobal("ResizeObserver", fakeResizeObserver);

    const shell = document.createElement("div"),
      calls = vi.fn<() => void>(),
      observer = observePreviewResize(shell, calls);

    expect(observer).toBeDefined();
    expect(observePreviewResize(null, calls)).toBeUndefined();
    observer?.disconnect();

    expect(moveBaseIndex(-1, -1)).toBe(0);
    expect(pageBaseIndex(3)).toBe(3);
  });
});

describe("showcase action placement parents", () => {
  test("accepts a valid category parent", () => {
    expect.hasAssertions();

    const parent = category(1),
      source = noteNode(2);

    expect(placementParentError(source, 1, [parent, source])).toBe("");
  });
});

describe("showcase reorder drag handlers", () => {
  test("keeps an identical edge target and ignores other nodes on leave", () => {
    expect.hasAssertions();

    const element = document.createElement("div"),
      nodes = [noteNode(1), noteNode(2)];

    document.body.append(element);

    let dropTarget:
        | {
            readonly nodeId: number;
            readonly placement: "before" | "after" | "into";
          }
        | undefined,
      latestDropTarget = undefined as typeof dropTarget;

    const setDropTarget = function setDropTarget(
        value:
          | typeof dropTarget
          | ((current: typeof dropTarget) => typeof dropTarget),
      ): void {
        if (typeof value === "function") {
          dropTarget = value(dropTarget);
        } else {
          dropTarget = value;
        }
        latestDropTarget = dropTarget;
      },
      context = {
        clearDropTarget: (): void => {
          setDropTarget(undefined);
        },
        clearSpring: vi.fn(),
        clearSpringForNode: vi.fn(),
        draggedId: 1,
        drawerId: undefined,
        getLatestNodes: (): readonly DomainTypes.ShowcaseNode[] => nodes,
        setDrawerTarget: vi.fn(),
        setDropTarget,
        springId: undefined,
      } as unknown as Parameters<typeof createDragHandlers>[0],
      handlers = createDragHandlers(context),
      event = {
        clientX: 50,
        currentTarget: element,
        dataTransfer: { dropEffect: "" },
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      } as unknown as LockedDOMDragEvent;

    Object.defineProperty(element, "getBoundingClientRect", {
      configurable: true,
      value: () => rect(0, 100),
    });

    handlers.handleDragOver(event, 2);

    const firstTarget = latestDropTarget;

    expect(firstTarget).toStrictEqual({ nodeId: 2, placement: "after" });

    handlers.handleDragOver(event, 2);
    expect(latestDropTarget).toBe(firstTarget);

    setDropTarget({ nodeId: 3, placement: "before" });

    const otherTarget = latestDropTarget,
      leaveEvent = {
        currentTarget: element,
        relatedTarget: null,
      } as unknown as LockedDOMDragEvent,
      leaveHandler = createDragHandlers(context).handleDragLeave;

    leaveHandler(leaveEvent, 2);
    expect(latestDropTarget).toBe(otherTarget);

    element.remove();
  });
});

describe("showcase view state stale drill paths", () => {
  test("stops drilling when the indexed path has a mismatched parent", () => {
    expect.hasAssertions();

    const leaf = noteNode(3),
      nestedGroup = grouping(2, [leaf]),
      firstCategory = category(1, [nestedGroup]),
      duplicateRoot = category(2),
      derived = resolveViewDerived(
        { cardFilter: "all", nodes: [firstCategory, duplicateRoot] },
        { search: "?node=3" },
      );

    expect(derived.drill.urlDrillIds).toStrictEqual([1, 2, 3]);
    expect(derived.drill.displayPath).toStrictEqual([]);
    expect(derived.entryNodeFound).toBe(true);
  });
});

describe("showcase preview handler clearing", () => {
  test("navigates to the same path without the preview parameter", () => {
    expect.hasAssertions();

    const navigate = vi.fn();

    clearPreviewRequest({
      location: {
        hash: "#top",
        pathname: "/portfolio/showcases/1/view",
        search: "?preview=5%3Afront",
      },
      navigate,
    } as unknown as Parameters<typeof clearPreviewRequest>[0]);

    expect(navigate).toHaveBeenCalledWith("/portfolio/showcases/1/view#top", {
      replace: true,
    });
  });
});
