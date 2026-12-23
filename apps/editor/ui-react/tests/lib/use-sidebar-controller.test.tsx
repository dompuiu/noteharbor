import type { Dispatch, JSX, SetStateAction } from "react";
import type {
  IconName,
  RowScope,
  RowTarget,
  SidebarDropTarget,
  SidebarItem,
} from "../../src/lib/sidebar-model";
import { type Mock, describe, expect, test, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useSidebarController from "../../src/lib/use-sidebar-controller";

var { makeCollection, makeShowcase } = fixturesModule;

interface SidebarHookController {
  readonly cursorIndex: number | undefined;
  readonly dragActive: boolean;
  readonly draggedRow: RowTarget | undefined;
  readonly dropRow: (
    scope: RowScope,
    id: number | string,
    placement: "before" | "after",
  ) => Promise<void>;
  readonly dropTarget: SidebarDropTarget | undefined;
  readonly groups: readonly {
    readonly id: string;
    readonly icon: IconName;
    readonly label: string;
    readonly items: readonly SidebarItem[];
  }[];
  readonly handleActionClick: (item: SidebarItem) => void;
  readonly handleLinkClick: (to: string) => void;
  readonly leaveDropTarget: (scope: RowScope, id: number | string) => void;
  readonly moveRow: (
    item: SidebarItem,
    direction: number,
    { jump }?: { readonly jump?: boolean },
  ) => Promise<void>;
  readonly navRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly setCursorIndex: Dispatch<SetStateAction<number | undefined>>;
  readonly startDrag: (
    scope: RowScope,
    id: number | string,
    event: LockedReactDragEvent<LockedHTMLElement>,
  ) => void;
  readonly stopIndexByKey: Readonly<Map<string, number>>;
  readonly updateDropTarget: (
    scope: RowScope,
    id: number | string,
    event: LockedReactDragEvent<LockedHTMLElement>,
  ) => void;
}

interface SidebarHookResult {
  readonly current: SidebarHookController;
}

interface SidebarReorderMock {
  readonly mockImplementationOnce: (
    implementation: () => Promise<void>,
  ) => unknown;
}

type SidebarReorderCollectionFunction = (
  ids: readonly number[],
) => Promise<unknown>;

interface SidebarTestOptions {
  readonly beginPendingCollection: () => void;
  collections: DomainTypes.Collection[];
  readonly reorderCollections: SidebarReorderCollectionFunction &
    SidebarReorderMock;
  readonly toastHost: { readonly current: { readonly show: () => void } };
}

interface SidebarSetupOverrides {
  readonly createShowcase?: (name?: string) => Promise<DomainTypes.Showcase>;
  readonly pageFocusRef?: LockedReferenceObject<LockedHTMLElement | null>;
  readonly reorderCollections?: SidebarReorderCollectionFunction &
    SidebarReorderMock;
  readonly reorderShowcases?: SidebarReorderCollectionFunction;
}

interface SidebarKeyInit {
  readonly shiftKey?: boolean;
}

interface SidebarSetupResult {
  readonly nav: HTMLElement;
  readonly options: SidebarTestOptions;
  readonly rerender: (properties?: unknown) => void;
  readonly result: SidebarHookResult;
  readonly toastShow: Mock;
  readonly unmount: () => void;
}

const OUT_OF_RANGE_CURSOR_INDEX = 99,
  requirePendingValue = function requirePendingValue<T>(
    value: T | undefined,
  ): T {
    if (value === undefined) {
      throw new TypeError("Expected a pending value");
    }
    return value;
  },
  requireResolver = function requireResolver(holder: {
    readonly resolve?: () => void;
  }): () => void {
    return requirePendingValue(holder.resolve);
  },
  isLockedDragEvent = function isLockedDragEvent(
    value: unknown,
  ): value is LockedReactDragEvent<LockedHTMLElement> {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "clientY" in value &&
      "currentTarget" in value &&
      "dataTransfer" in value &&
      "preventDefault" in value
    );
  },
  dragEvent = function dragEvent(): LockedReactDragEvent<LockedHTMLElement> {
    const currentTarget = document.createElement("div"),
      event = {
        clientY: 0,
        currentTarget,
        dataTransfer: {
          effectAllowed: "",
          setData: vi.fn(),
        },
        preventDefault: vi.fn(),
        stopPropagation: vi.fn(),
      };
    if (!isLockedDragEvent(event)) {
      throw new TypeError("Expected a drag event");
    }
    return event;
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
  wrapper = ({
    children,
  }: {
    readonly children: LockedReactNode;
  }): JSX.Element => {
    const returnValue = (
      <MemoryRouter initialEntries={["/"]}>{children}</MemoryRouter>
    );
    return returnValue;
  },
  setup = function setup(
    overrides: Readonly<SidebarSetupOverrides> = {},
  ): SidebarSetupResult {
    const collections = [
        makeCollection({ id: 1, name: "One" }),
        makeCollection({ id: 2, name: "Two" }),
      ],
      showcases = [
        makeShowcase({ id: 1, name: "Show One" }),
        makeShowcase({ id: 2, name: "Show Two" }),
      ],
      toastShow = vi.fn((): void => {}),
      options = {
        beginPendingCollection: vi.fn((): void => {}),
        collections,
        createShowcase:
          overrides.createShowcase ??
          vi.fn(async (_name?: string): Promise<DomainTypes.Showcase> => {
            await Promise.resolve();
            return makeShowcase({ id: 9 });
          }),
        discardPendingCollection: vi.fn((): boolean => true),
        pageFocusRef: overrides.pageFocusRef,
        pendingCollection: undefined,
        reorderCollections:
          overrides.reorderCollections ??
          vi.fn(async (_ids: readonly number[]): Promise<void> => {
            await Promise.resolve();
          }),
        reorderShowcases:
          overrides.reorderShowcases ??
          vi.fn(async (_ids: readonly number[]): Promise<void> => {
            await Promise.resolve();
          }),
        showcases,
        toastHost: { current: { show: toastShow } },
      },
      { result, unmount, rerender } = renderHook(
        () => useSidebarController(options),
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
    }: {
      readonly init?: SidebarKeyInit;
      readonly target?: LockedEventTarget;
    } = {},
  ): KeyboardEvent {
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
    readonly nav: LockedHTMLElement;
    readonly pageButton: LockedHTMLButtonElement;
    readonly result: SidebarHookResult;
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
    readonly result: SidebarHookResult;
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
    readonly reorderCollections: unknown;
    readonly resolve: () => void;
    readonly result: SidebarHookResult;
  }): Promise<void> {
    act(() => {
      result.current.startDrag("collection", 1, dragEvent());
    });

    const pending: { first?: Promise<void> } = {};

    act(() => {
      pending.first = result.current.dropRow("collection", 2, "after");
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
      await requirePendingValue(pending.first);
    });
  },
  setupCollectionMoveRow = function setupCollectionMoveRow(): {
    readonly collectionItem: SidebarItem;
    readonly options: SidebarTestOptions;
    readonly result: SidebarHookResult;
  } {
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
    readonly collectionItem: SidebarItem;
    readonly options: {
      readonly reorderCollections: {
        readonly mockImplementationOnce: (
          implementation: () => Promise<void>,
        ) => unknown;
      };
    };
    readonly result: SidebarHookResult;
  }): Promise<void> {
    const pending: { first?: Promise<void>; resolve?: () => void } = {};

    options.reorderCollections.mockImplementationOnce(async () => {
      const returnValue = new Promise<void>((resource) => {
        pending.resolve = resource;
      });
      return returnValue;
    });

    act(() => {
      pending.first = result.current.moveRow(collectionItem, 1);
    });
    await act(async () => {
      await result.current.moveRow(collectionItem, 1);
    });

    expect(options.reorderCollections).toHaveBeenCalledTimes(1);

    await act(async () => {
      requireResolver(pending)();
      await requirePendingValue(pending.first);
    });
  };

describe("useSidebarController cursor", () => {
  test("opens once, navigates stops, and leaves with focus restoration", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { nav, pageButton, result } = setupWithFocusedPageButton();

      expectCursorOpenAndRestored({ nav, pageButton, result });
    });
  });

  test("clamps a cursor left past the last stop", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result, options, rerender } = setup();

      act(() => {
        result.current.setCursorIndex(OUT_OF_RANGE_CURSOR_INDEX);
      });
      options.collections = [options.collections[0]];
      act(() => {
        rerender();
      });

      expect(result.current.cursorIndex).toBe(
        result.current.stopIndexByKey.size - 1,
      );
    });
  });

  test("activates an action stop and runs a new collection action", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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

    await runWithSetupModule(setupTest, () => {
      const { result, nav } = setup();

      act(() => {
        key("Enter", { target: nav });
      });

      expect(result.current.cursorIndex).toBeUndefined();
    });
  });

  test("leaves and blurs when no page focus target exists", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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

    await runWithSetupModule(setupTest, () => {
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
      const pending: { resolve?: () => void } = {},
        reorderCollections = vi.fn(async () => {
          const returnValue = new Promise<void>((resource) => {
            pending.resolve = resource;
          });
          return returnValue;
        }),
        { result } = setup({ reorderCollections });

      await expectDropInFlightSkipped({
        reorderCollections,
        resolve: () => {
          requireResolver(pending)();
        },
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

    await runWithSetupModule(setupTest, () => {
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

    await runWithSetupModule(setupTest, () => {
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
      const reorderShowcases = vi.fn(() => {
          throw new Error("failed");
        }),
        { result, options } = setup({
          createShowcase: vi.fn(() => {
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
