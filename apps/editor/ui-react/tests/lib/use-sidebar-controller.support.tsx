import type { Dispatch, JSX, SetStateAction } from "react";
import type {
  IconName,
  RowScope,
  RowTarget,
  SidebarDropTarget,
  SidebarItem,
} from "../../src/lib/sidebar-model";
import { type Mock, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import fixturesModule from "../support/fixtures";
import { renderHook } from "@testing-library/react";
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
  readonly createShowcase: (name?: string) => Promise<DomainTypes.Showcase>;
  readonly discardPendingCollection: () => boolean;
  readonly pageFocusRef?: LockedReferenceObject<LockedHTMLElement | null>;
  readonly pendingCollection: undefined;
  readonly reorderCollections: SidebarReorderCollectionFunction &
    SidebarReorderMock;
  readonly reorderShowcases: SidebarReorderCollectionFunction;
  readonly showcases: DomainTypes.Showcase[];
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
  noop = function noop(): void {},
  isTrue = function isTrue(): boolean {
    return true;
  },
  defaultCreateShowcase = async function defaultCreateShowcase(
    _name?: string,
  ): Promise<DomainTypes.Showcase> {
    await Promise.resolve();
    return makeShowcase({ id: 9 });
  },
  noopReorder = async function noopReorder(
    _ids: readonly number[],
  ): Promise<void> {
    await Promise.resolve();
  },
  makeCollections = function makeCollections(): DomainTypes.Collection[] {
    const returnValue = [
      makeCollection({ id: 1, name: "One" }),
      makeCollection({ id: 2, name: "Two" }),
    ];
    return returnValue;
  },
  makeShowcases = function makeShowcases(): DomainTypes.Showcase[] {
    const returnValue = [
      makeShowcase({ id: 1, name: "Show One" }),
      makeShowcase({ id: 2, name: "Show Two" }),
    ];
    return returnValue;
  },
  createSidebarOptions = function createSidebarOptions(
    overrides: Readonly<SidebarSetupOverrides>,
    toastShow: () => void,
  ): SidebarTestOptions {
    return {
      beginPendingCollection: vi.fn(noop),
      collections: makeCollections(),
      createShowcase: overrides.createShowcase ?? vi.fn(defaultCreateShowcase),
      discardPendingCollection: vi.fn(isTrue),
      pageFocusRef: overrides.pageFocusRef,
      pendingCollection: undefined,
      reorderCollections: overrides.reorderCollections ?? vi.fn(noopReorder),
      reorderShowcases: overrides.reorderShowcases ?? vi.fn(noopReorder),
      showcases: makeShowcases(),
      toastHost: { current: { show: toastShow } },
    };
  },
  setup = function setup(
    overrides: Readonly<SidebarSetupOverrides> = {},
  ): SidebarSetupResult {
    const toastShow = vi.fn((): void => {}),
      options = createSidebarOptions(overrides, toastShow),
      { result, unmount, rerender } = renderHook(
        () => useSidebarController(options),
        { wrapper },
      ),
      nav = document.createElement("nav");
    document.body.append(nav);
    Reflect.set(result.current.navRef, "current", nav);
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
  useSidebarControllerSupport = {
    OUT_OF_RANGE_CURSOR_INDEX,
    dragEvent,
    key,
    requirePendingValue,
    requireResolver,
    requireStopIndex,
    setup,
    setupTest,
    sidebarItem,
  };

export default useSidebarControllerSupport;
