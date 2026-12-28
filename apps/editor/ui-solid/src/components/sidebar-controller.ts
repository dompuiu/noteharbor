import {
  type Accessor,
  createEffect,
  createMemo,
  createSignal,
} from "solid-js";
import sidebarModelModule, {
  type RowScope,
  type SidebarGroup,
  type SidebarItem,
} from "./sidebar-model";
import { useLocation, useNavigate } from "@solidjs/router";
import type UiTypes from "../types/ui";
import collectionsModule from "../lib/collections";
import draftMessage from "../lib/draft-messages";
import routesModule from "../lib/routes";
import showcasesModule from "../lib/showcases";
import sidebarPinModule from "../lib/sidebar-pin";
import steppedOrder from "../lib/sidebar-reorder";
import toastModule from "./toast";

interface SidebarControllerOptions {
  readonly focusPage: () => void;
}

type CollectionsContextValue = ReturnType<
  typeof collectionsModule.useCollections
>;
type ShowcasesContextValue = ReturnType<typeof showcasesModule.useShowcases>;

interface SidebarActionContext {
  readonly collections: CollectionsContextValue;
  readonly navigate: ReturnType<typeof useNavigate>;
  readonly pathname: Accessor<string>;
  readonly showcases: ShowcasesContextValue;
  readonly toast: UiTypes.ToastHandle | undefined;
}

interface SidebarController {
  readonly groups: Accessor<readonly SidebarGroup[]>;
  readonly handleAction: (item: SidebarItem) => void;
  readonly isOpen: Accessor<boolean>;
  readonly linkClick: (to: string) => void;
  readonly moveBounds: (item: SidebarItem) => {
    readonly canMoveDown: boolean;
    readonly canMoveUp: boolean;
  };
  readonly moveRow: (item: SidebarItem, direction: number) => Promise<void>;
  readonly pathname: Accessor<string>;
  readonly pinned: Accessor<boolean>;
  readonly setFocused: (isFocused: boolean) => void;
  readonly setHovered: (isHovered: boolean) => void;
  readonly togglePinned: () => void;
  readonly stopIndex: (key: string) => number;
}

const { useCollections } = collectionsModule,
  { useShowcases } = showcasesModule,
  { CATALOG_ROUTES, NEW_COLLECTION_ID, SHOWCASE_ROUTES } = routesModule,
  { loadSidebarPinned, saveSidebarPinned } = sidebarPinModule,
  { useToastHost } = toastModule,
  { REORDER_FAILURE_MESSAGE, rowTarget, sidebarGroups } = sidebarModelModule,
  showSidebarToast = function showSidebarToast(
    handle: UiTypes.ToastHandle | undefined,
    message: string,
    tone: UiTypes.ToastTone,
  ): void {
    handle?.show(message, tone);
  },
  showcaseErrorMessage = function showcaseErrorMessage(error: unknown): string {
    if (Error.isError(error) && error.message !== "") {
      return error.message;
    }
    return "Could not create the showcase.";
  },
  scopeFor = function scopeFor(
    context: SidebarActionContext,
    scope: RowScope,
  ): {
    readonly list: readonly { readonly id: number }[];
    readonly reorder: (ids: readonly number[]) => Promise<unknown>;
  } {
    if (scope === "showcase") {
      return {
        list: context.showcases.showcases,
        reorder: context.showcases.reorderShowcases,
      };
    }
    return {
      list: context.collections.collections,
      reorder: context.collections.reorderCollections,
    };
  },
  moveRowFor = async function moveRowFor(
    context: SidebarActionContext,
    item: SidebarItem,
    direction: number,
  ): Promise<void> {
    const target = rowTarget(item),
      { list, reorder } = scopeFor(context, target.scope),
      order = steppedOrder(list, target.id, direction);
    if (!order) {
      return;
    }
    try {
      await reorder(order);
    } catch {
      showSidebarToast(context.toast, REORDER_FAILURE_MESSAGE, "danger");
    }
  },
  startNewCollection = function startNewCollection(
    context: SidebarActionContext,
  ): void {
    context.collections.beginPendingCollection();
    context.navigate(CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID), {
      state: { justCreated: true },
    });
  },
  startNewShowcase = async function startNewShowcase(
    context: SidebarActionContext,
  ): Promise<void> {
    try {
      const created = await context.showcases.createShowcase();
      context.navigate(SHOWCASE_ROUTES.showcase(created.id));
    } catch (error) {
      showSidebarToast(context.toast, showcaseErrorMessage(error), "danger");
    }
  },
  handleActionFor = function handleActionFor(
    context: SidebarActionContext,
    item: SidebarItem,
  ): void {
    if (item.actionKind === "new-collection") {
      startNewCollection(context);
      return;
    }
    void startNewShowcase(context);
  },
  discardPendingFor = function discardPendingFor(
    context: SidebarActionContext,
    nextPath: string,
  ): void {
    if (
      nextPath !== CATALOG_ROUTES.collectionEdit(NEW_COLLECTION_ID) &&
      context.collections.discardPendingCollection()
    ) {
      showSidebarToast(context.toast, draftMessage, "info");
    }
  },
  boundsFor = function boundsFor(
    context: SidebarActionContext,
    item: SidebarItem,
  ): { readonly canMoveDown: boolean; readonly canMoveUp: boolean } {
    const target = rowTarget(item),
      { list } = scopeFor(context, target.scope),
      index = list.findIndex((entry) => entry.id === Number(target.id));
    return {
      canMoveDown: index !== -1 && index < list.length - 1,
      canMoveUp: index > 0,
    };
  },
  useSidebarData = function useSidebarData(): SidebarActionContext {
    const collections = useCollections(),
      showcases = useShowcases(),
      location = useLocation(),
      navigate = useNavigate(),
      pathname = (): string => location.pathname;
    return {
      collections,
      navigate,
      pathname,
      showcases,
      toast: useToastHost(),
    };
  },
  useSidebarPinState = function useSidebarPinState(): {
    readonly pinned: Accessor<boolean>;
    readonly togglePinned: () => void;
  } {
    const [pinned, setPinned] = createSignal(loadSidebarPinned()),
      togglePinned = function togglePinned(): void {
        const isNext = !pinned();
        setPinned(isNext);
        saveSidebarPinned(isNext);
      };
    return { pinned, togglePinned };
  },
  useSidebarOpenState = function useSidebarOpenState(): {
    readonly isOpen: Accessor<boolean>;
    readonly setFocused: (isFocused: boolean) => void;
    readonly setHovered: (isHovered: boolean) => void;
  } {
    const [hovered, setHoveredState] = createSignal(false),
      [focused, setFocusedState] = createSignal(false),
      isOpen = (): boolean => hovered() || focused();
    return {
      isOpen,
      setFocused: function setFocused(isFocused: boolean): void {
        setFocusedState(isFocused);
      },
      setHovered: function setHovered(isHovered: boolean): void {
        setHoveredState(isHovered);
      },
    };
  },
  stopIndexFor = function stopIndexFor(
    groups: readonly SidebarGroup[],
    key: string,
  ): number {
    let index = 1;
    for (const group of groups) {
      for (const item of group.items) {
        if (item.key === key) {
          return index;
        }
        index += 1;
      }
    }
    return 0;
  },
  // eslint-disable-next-line max-lines-per-function -- composes the sidebar's hooks and actions.
  createSidebarController = function createSidebarController(
    options: SidebarControllerOptions,
  ): SidebarController {
    const context = useSidebarData(),
      { pinned, togglePinned } = useSidebarPinState(),
      openState = useSidebarOpenState(),
      groups = createMemo(() => {
        const nextGroups = sidebarGroups({
          collections: context.collections.collections,
          pendingCollection: context.collections.pendingCollection,
          showcases: context.showcases.showcases,
        });
        return nextGroups;
      }),
      discard = function discard(nextPath: string): void {
        discardPendingFor(context, nextPath);
      };
    createEffect(context.pathname, (current) => {
      discard(current);
    });
    return {
      groups,
      handleAction: function handleAction(item: SidebarItem): void {
        handleActionFor(context, item);
      },
      isOpen: (): boolean => pinned() || openState.isOpen(),
      linkClick: function linkClick(to: string): void {
        discard(to);
        options.focusPage();
      },
      moveBounds: function moveBounds(item: SidebarItem): {
        readonly canMoveDown: boolean;
        readonly canMoveUp: boolean;
      } {
        return boundsFor(context, item);
      },
      moveRow: async function moveRow(
        item: SidebarItem,
        direction: number,
      ): Promise<void> {
        await moveRowFor(context, item, direction);
      },
      pathname: context.pathname,
      pinned,
      setFocused: openState.setFocused,
      setHovered: openState.setHovered,
      stopIndex: function stopIndex(key: string): number {
        return stopIndexFor(groups(), key);
      },
      togglePinned,
    };
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { SidebarController };
export default createSidebarController;
