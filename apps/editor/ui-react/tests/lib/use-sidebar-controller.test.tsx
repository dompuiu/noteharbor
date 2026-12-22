import type { DragEvent, ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import type { SidebarItem } from "../../src/lib/sidebar-model";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useSidebarController from "../../src/lib/use-sidebar-controller";

var { makeCollection, makeShowcase } = fixturesModule;

const OUT_OF_RANGE_CURSOR_INDEX = 99,
  dragEvent = function dragEvent() {
    const currentTarget = document.createElement("div");
    return {
      clientY: 0,
      currentTarget,
      dataTransfer: {
        effectAllowed: "",
        setData: vi.fn(),
      },
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
    } as unknown as DragEvent<HTMLElement>;
  },
  sidebarItem = function sidebarItem(
    item: SidebarItem | undefined,
  ): SidebarItem {
    if (!item) {
      throw new Error("missing sidebar item");
    }
    return item;
  },
  requireStopIndex = function requireStopIndex(
    index: number | undefined,
  ): number {
    if (index === undefined) {
      throw new Error("missing stop index");
    }
    return index;
  },
  setup = function setup(overrides: Record<string, unknown> = {}) {
    const collections = [
        makeCollection({ id: 1, name: "One" }),
        makeCollection({ id: 2, name: "Two" }),
      ],
      showcases = [
        makeShowcase({ id: 1, name: "Show One" }),
        makeShowcase({ id: 2, name: "Show Two" }),
      ],
      toastShow = vi.fn(),
      options = {
        beginPendingCollection: vi.fn(),
        collections,
        createShowcase: vi.fn(async () => makeShowcase({ id: 9 })),
        discardPendingCollection: vi.fn(() => true),
        pageFocusRef: { current: undefined },
        pendingCollection: undefined,
        reorderCollections: vi.fn(async () => {}),
        reorderShowcases: vi.fn(async () => {}),
        showcases,
        toastHost: { current: { show: toastShow } },
        ...overrides,
      },
      { result, unmount, rerender } = renderHook(
        () => useSidebarController(options as never),
        { wrapper },
      ),
      nav = document.createElement("nav");
    document.body.append(nav);
    result.current.navRef.current = nav;
    return { nav, options, rerender, result, toastShow, unmount };
  },
  key = function key(
    keyName: string,
    {
      target = globalThis,
      init = {},
    }: { init?: KeyboardEventInit; target?: EventTarget } = {},
  ) {
    const event = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: keyName,
      ...init,
    });
    target.dispatchEvent(event);
    return event;
  },
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      document.body.replaceChildren();
    });
    localStorage.clear();
  },
  setupWithFocusedPageButton = function setupWithFocusedPageButton(): {
    nav: HTMLElement;
    pageButton: HTMLButtonElement;
    result: SidebarHookResult;
  } {
    const pageButton = document.createElement("button");

    document.body.append(pageButton);
    pageButton.focus();

    {
      const { result, nav } = setup({
        pageFocusRef: { current: pageButton },
      });

      return { nav, pageButton, result };
    }
  },
  expectCursorOpenAndRestored = function expectCursorOpenAndRestored({
    nav,
    pageButton,
    result,
  }: {
    nav: HTMLElement;
    pageButton: HTMLButtonElement;
    result: SidebarHookResult;
  }): void {
    act(() => {
      key("b");
    });

    expect(result.current.cursorIndex).not.toBeNull();

    act(() => {
      key("b");
    });

    expect(result.current.cursorIndex).not.toBeNull();

    act(() => {
      key("Escape", { target: nav });
    });

    expect(result.current.cursorIndex).toBeUndefined();
    expect(pageButton).toHaveFocus();

    act(() => {
      result.current.handleLinkClick("/catalog/collections/1/view");
    });
  },
  expectDragScopeAndDropTargets = function expectDragScopeAndDropTargets({
    result,
  }: {
    result: SidebarHookResult;
  }): void {
    act(() => {
      result.current.updateDropTarget("collection", 2, dragEvent());
      result.current.leaveDropTarget("collection", 2);
    });

    act(() => {
      result.current.startDrag("collection", 1, dragEvent());
    });

    expect(result.current.draggedRow).toStrictEqual({
      id: 1,
      scope: "collection",
    });

    act(() => {
      result.current.updateDropTarget("showcase", 1, dragEvent());
    });

    expect(result.current.dropTarget).toStrictEqual({
      id: 1,
      placement: "before",
      scope: "collection",
    });

    act(() => {
      result.current.updateDropTarget("collection", 2, dragEvent());
      result.current.leaveDropTarget("collection", 1);
    });

    expect(result.current.dropTarget?.id).toBe(2);

    act(() => {
      result.current.leaveDropTarget("collection", 2);
    });

    expect(result.current.dropTarget).toBeUndefined();
  },
  expectDropInFlightSkipped = async function expectDropInFlightSkipped({
    reorderCollections,
    resolve,
    result,
  }: {
    reorderCollections: ReturnType<typeof vi.fn>;
    resolve: () => void;
    result: SidebarHookResult;
  }): Promise<void> {
    act(() => {
      result.current.startDrag("collection", 1, dragEvent());
    });

    let first!: Promise<void>;

    act(() => {
      first = result.current.dropRow("collection", 2, "after");
    });
    act(() => {
      result.current.startDrag("collection", 2, dragEvent());
    });
    await act(async () => {
      await result.current.dropRow("collection", 1, "before");
    });

    expect(reorderCollections).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolve();
      await first;
    });
  },
  setupCollectionMoveRow = function setupCollectionMoveRow() {
    const { result, options } = setup(),
      catalog = result.current.groups.find((group) => group.id === "catalog"),
      collectionItem = sidebarItem(
        catalog?.items.find((item) => item.collectionId === 1),
      );

    return { collectionItem, options, result };
  },
  expectDuplicateMoveSkipped = async function expectDuplicateMoveSkipped({
    collectionItem,
    options,
    result,
  }: {
    collectionItem: SidebarItem;
    options: SidebarSetupResult["options"];
    result: SidebarHookResult;
  }): Promise<void> {
    let resolve!: () => void, first!: Promise<void>;

    options.reorderCollections.mockImplementationOnce(() => {
      const returnValue = new Promise<void>((resource) => {
        resolve = resource;
      });
      return returnValue;
    });

    act(() => {
      first = result.current.moveRow(collectionItem, 1);
    });
    await act(async () => {
      await result.current.moveRow(collectionItem, 1);
    });

    expect(options.reorderCollections).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolve();
      await first;
    });
  },
  wrapper = ({ children }: { children: ReactNode }) => {
    const returnValue = (
      <MemoryRouter initialEntries={["/"]}>{children}</MemoryRouter>
    );
    return returnValue;
  };

type SidebarSetupResult = ReturnType<typeof setup>;
type SidebarHookResult = SidebarSetupResult["result"];

describe("useSidebarController cursor", () => {
  test("opens once, navigates stops, and leaves with focus restoration", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { nav, pageButton, result } = setupWithFocusedPageButton();

      expectCursorOpenAndRestored({ nav, pageButton, result });
    });
  });

  test("clamps a cursor left past the last stop", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, options, rerender } = setup();

      act(() => {
        result.current.setCursorIndex(OUT_OF_RANGE_CURSOR_INDEX);
      });
      options.collections = [options.collections[0]];
      act(() => rerender());

      expect(result.current.cursorIndex).toBe(
        result.current.stopIndexByKey.size - 1,
      );
    });
  });

  test("activates an action stop and runs a new collection action", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, nav, options } = setup(),
        actionIndex = requireStopIndex(
          result.current.stopIndexByKey.get("new-collection"),
        );

      act(() => {
        result.current.setCursorIndex(actionIndex);
      });
      act(() => {
        key("Enter", { target: nav });
      });

      expect(options.beginPendingCollection).toHaveBeenCalled();
    });
  });

  test("enter without an open cursor is ignored", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, nav } = setup();

      act(() => {
        key("Enter", { target: nav });
      });

      expect(result.current.cursorIndex).toBeUndefined();
    });
  });

  test("leaves and blurs when no page focus target exists", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result } = setup(),
        blur = vi.spyOn(document.body, "blur").mockImplementation(() => {});

      act(() => {
        result.current.handleLinkClick("/elsewhere");
      });

      expect(blur).toHaveBeenCalled();
    });
  });
});

describe("useSidebarController drag and reorder", () => {
  test("starts drags, ignores other scopes, and leaves drop targets", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result } = setup();

      expectDragScopeAndDropTargets({ result });
    });
  });

  test("drops only a dragged row from the same scope", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, options } = setup();

      await act(async () => {
        await result.current.dropRow("collection", 2, "before");
      });

      expect(options.reorderCollections).not.toHaveBeenCalled();

      act(() => {
        result.current.startDrag("collection", 1, dragEvent());
      });
      await act(async () => {
        await result.current.dropRow("showcase", 2, "before");
      });

      expect(options.reorderCollections).not.toHaveBeenCalled();
      expect(result.current.draggedRow).toBeUndefined();
    });
  });

  test("commits a drop and skips a second request while one is in flight", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      let resolve!: () => void;
      const reorderCollections = vi.fn(() => {
          const returnValue = new Promise<void>((resource) => {
            resolve = resource;
          });
          return returnValue;
        }),
        { result } = setup({ reorderCollections });

      await expectDropInFlightSkipped({
        reorderCollections,
        resolve: () => resolve(),
        result,
      });
    });
  });

  test("moveRow refuses no-op steps and ignores a second move in flight", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { collectionItem, options, result } = setupCollectionMoveRow();

      await act(async () => {
        await result.current.moveRow(collectionItem, -1);
      });

      expect(options.reorderCollections).not.toHaveBeenCalled();

      await expectDuplicateMoveSkipped({ collectionItem, options, result });
    });
  });

  test("shift+arrow outside the rail finds no keyboard reorder stop", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, nav } = setup();
      document.body.focus();

      act(() => {
        key("ArrowDown", { init: { shiftKey: true }, target: nav });
      });

      expect(result.current.cursorIndex).toBeUndefined();
    });
  });

  test("pointer down inside the rail does not cancel an active drag", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { result, nav } = setup(),
        child = document.createElement("button");
      nav.append(child);

      act(() => {
        result.current.startDrag("collection", 1, dragEvent());
      });
      act(() => {
        child.dispatchEvent(
          new MouseEvent("pointerdown", { bubbles: true, cancelable: true }),
        );
      });

      expect(result.current.dragActive).toBe(true);

      act(() => {
        document.body.dispatchEvent(
          new MouseEvent("pointerdown", { bubbles: true, cancelable: true }),
        );
      });

      expect(result.current.dragActive).toBe(false);
    });
  });

  test("reports failed reorders and new showcase errors", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const reorderShowcases = vi.fn(async () => {
          throw new Error("failed");
        }),
        { result, options } = setup({
          createShowcase: vi.fn(async () => {
            throw new Error("create failed");
          }),
          reorderShowcases,
        }),
        showcases = result.current.groups.find(
          (group) => group.id === "showcases",
        ),
        showItem = sidebarItem(
          showcases?.items.find((item) => item.showcaseId === 1),
        );

      await act(async () => {
        await result.current.moveRow(showItem, 1);
      });

      expect(options.toastHost.current.show).toHaveBeenCalled();

      await act(async () => {
        result.current.handleActionClick({
          actionKind: "new-showcase",
          icon: "plus",
          key: "new-showcase",
          label: "New showcase",
          type: "action",
        });
        await Promise.resolve();
      });

      expect(options.toastHost.current.show).toHaveBeenCalledWith(
        "create failed",
        "danger",
      );
    });
  });
});
