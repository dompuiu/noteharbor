"use no memo";

import type { ComponentProps, JSX } from "react";
import type SidebarRowTypes from "./sidebar-row-types";
import collectionsModule from "../lib/collections";
import showcasesModule from "../lib/showcases";
import sidebarChromeModule from "./sidebar-chrome";
import toastModule from "./toast";
import { useLocation } from "react-router-dom";
import useSidebarController from "../lib/use-sidebar-controller";

type SidebarController = SidebarRowTypes["SidebarController"];
type SidebarControllerOptions = Parameters<typeof useSidebarController>[0];
type GroupsProperties = ComponentProps<
  typeof sidebarChromeModule.SidebarGroups
>;

interface SidebarProperties {
  readonly pageFocusRef?: LockedReferenceObject<LockedHTMLElement | null>;
}

interface SidebarStores {
  readonly collectionState: Readonly<
    ReturnType<typeof collectionsModule.useCollections>
  >;
  readonly location: Readonly<ReturnType<typeof useLocation>>;
  readonly showcaseState: Readonly<
    ReturnType<typeof showcasesModule.useShowcases>
  >;
  readonly toastHost: SidebarControllerOptions["toastHost"];
}

interface SidebarModel {
  readonly controller: SidebarController;
  readonly pathname: string;
}

interface SidebarDockFlags {
  readonly isHoverClosed: boolean;
  readonly isHoverFocused: boolean;
  readonly isOpen: boolean;
  readonly isPinned: boolean;
}

interface SidebarSurfaceProperties {
  readonly controller: SidebarController;
  readonly dockClassName: string;
  readonly pathname: string;
}

interface SidebarNavFrameProperties {
  readonly children: LockedReactNode;
  readonly controller: SidebarController;
}

// The Editor's persistent chrome. It renders on every route beside the main
// Region: a 64px rail of destination icons that expands to 288px on hover or
// Keyboard focus. The layout holds a fixed 1200px desktop floor, so the rail
// Never becomes a drawer: narrow windows scroll horizontally instead. The pin
// In the head holds the expanded width without hover or focus, and then takes
// That width out of the main column's flow so the table reflows beside it.
//
// Collapsed, each collection and showcase row keeps its glyph and gains a
// Second line of identity under it: the row's note count in tabular figures,
// Or the name's initials when no count has loaded. Hover still reveals the
// Full name, but it is confirmation rather than the only source of truth.
//
// The Catalog group is data-driven for collections (the sidebar *is* the
// Collection list): one row per collection, a `+ New collection`
// Action above Import / Export. The Showcases group is data-driven the same
// Way: one row per showcase plus a `+ New showcase` action. Both create
// Actions stage a draft row and open its edit canvas; nothing POSTs until
// Save, and Cancel or leaving the route discards the draft.
//
// Keyboard model (matches the tables): "b" is global — from a row, the
// Selection bar, or any other control — and opens the rail with the cursor on
// The current option. Text fields and modal surfaces keep the letter.
// ↑/↓ and j/k move the cursor through every stop in DOM order — the pin
// Toggle, then each row link/action; Home/End jump; Enter/Space activates the
// Stop (pins the rail or follows the option); Escape returns focus to the
// Control that opened the rail and collapses it. On a reorderable row, Tab
// Visits its move arrows before the next stop; elsewhere it steps like ↓.
// Shift+Tab reverses that order, both wrapping off the ends, so the rail is
// Left with Escape.
//
// Reordering has no mode. A saved collection or showcase row is always
// Draggable while the rail is expanded or pinned: its grip appears on row
// Hover or focus, its 24px Move up/down buttons sit beside it, and Shift+↑/↓
// Jumps the focused row to the top or bottom of its group. A drag outlives
// Pointer-leave and blur — only a drop, Escape, or a click outside the rail
// Ends it — and the dock holds the open layout for the whole gesture so the
// Grip and the drop targets never vanish under the pointer.
//
// The cursor, the drag state and both reorder requests live in
// `useSidebarController`; this component paints the head, the groups and the
// Footer.
const { useCollections } = collectionsModule,
  { useShowcases } = showcasesModule,
  { useToastHost } = toastModule,
  { SidebarFooter, SidebarGroups, SidebarHead } = sidebarChromeModule,
  sidebarDockClassName = function sidebarDockClassName(
    flags: Readonly<SidebarDockFlags>,
  ): string {
    const classes = ["sidebar-dock"];
    if (flags.isPinned) {
      classes.push("sidebar-dock--pinned");
    }
    if (flags.isOpen) {
      classes.push("sidebar-dock--open");
    }
    if (flags.isHoverClosed) {
      classes.push("sidebar-dock--hover-closed");
    }
    if (flags.isHoverFocused) {
      classes.push("sidebar-dock--hover-focus");
    }
    return classes.join(" ");
  },
  useSidebarStores = function useSidebarStores(): SidebarStores {
    const location = useLocation(),
      showcaseState = useShowcases(),
      collectionState = useCollections(),
      toastHost = useToastHost();
    return { collectionState, location, showcaseState, toastHost };
  },
  useSidebarModel = function useSidebarModel(
    properties: SidebarProperties,
  ): SidebarModel {
    const stores = useSidebarStores(),
      controller = useSidebarController({
        beginPendingCollection: stores.collectionState.beginPendingCollection,
        collections: stores.collectionState.collections,
        createShowcase: stores.showcaseState.createShowcase,
        discardPendingCollection:
          stores.collectionState.discardPendingCollection,
        pageFocusRef: properties.pageFocusRef,
        pendingCollection: stores.collectionState.pendingCollection,
        reorderCollections: stores.collectionState.reorderCollections,
        reorderShowcases: stores.showcaseState.reorderShowcases,
        showcases: stores.showcaseState.showcases,
        toastHost: stores.toastHost,
      });
    return { controller, pathname: stores.location.pathname };
  },
  // Focus leaving the rail collapses the keyboard cursor. `relatedTarget` is
  // The primary signal, but focus moved by a mouse click can arrive without
  // One — fall back to the newly focused element, which is already current. A
  // Drag survives blur: only drop, Escape, or a click-away ends it.
  createNavReferenceSetter = function createNavReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLElement | null>,
  ): (element: LockedHTMLElement | null) => void {
    return (element): void => {
      Reflect.set(reference, "current", element);
    };
  },
  handleSidebarFocusLeft = function handleSidebarFocusLeft(
    controller: SidebarController,
  ): void {
    controller.setHoverFocused(false);
    if (controller.pointerInside) {
      controller.setHoverSuppressed(true);
    }
    if (controller.cursorIndex !== undefined) {
      controller.setCursorIndex(undefined);
    }
  },
  createNavBlurHandler = function createNavBlurHandler(
    controller: SidebarController,
  ): (event: LockedReactFocusEvent<LockedHTMLElement>) => void {
    return (event): void => {
      let next: unknown = document.activeElement;
      if (event.relatedTarget instanceof Node) {
        next = event.relatedTarget;
      }
      const isFocusLeft =
        !(next instanceof Node) || !event.currentTarget.contains(next);
      if (isFocusLeft) {
        handleSidebarFocusLeft(controller);
      }
    };
  },
  createNavFocusHandler = function createNavFocusHandler(
    controller: SidebarController,
  ): () => void {
    return (): void => {
      controller.setHoverSuppressed(false);
    };
  },
  SidebarNavFrame = function SidebarNavFrame({
    children,
    controller,
  }: SidebarNavFrameProperties): JSX.Element {
    return (
      <nav
        aria-label="Sections"
        className="sidebar"
        id="app-sidebar"
        onBlur={createNavBlurHandler(controller)}
        onFocus={createNavFocusHandler(controller)}
        ref={createNavReferenceSetter(controller.navRef)}
        tabIndex={-1}
      >
        {children}
      </nav>
    );
  },
  sidebarGroupsProperties = function sidebarGroupsProperties(
    controller: SidebarController,
    pathname: string,
  ): GroupsProperties {
    return {
      controller,
      groups: controller.groups,
      pathname,
      stopIndexByKey: controller.stopIndexByKey,
    };
  },
  createDockPointerHandlers = function createDockPointerHandlers(
    controller: SidebarController,
  ): {
    readonly onMouseEnter: () => void;
    readonly onMouseLeave: () => void;
  } {
    return {
      onMouseEnter: controller.handleDockMouseEnter,
      onMouseLeave: controller.handleDockMouseLeave,
    };
  },
  SidebarSurface = function SidebarSurface({
    controller,
    dockClassName,
    pathname,
  }: SidebarSurfaceProperties): JSX.Element {
    return (
      <div className={dockClassName} {...createDockPointerHandlers(controller)}>
        <SidebarNavFrame controller={controller}>
          <SidebarHead controller={controller} />
          <SidebarGroups {...sidebarGroupsProperties(controller, pathname)} />
          <SidebarFooter />
        </SidebarNavFrame>
      </div>
    );
  },
  Sidebar = function Sidebar(properties: SidebarProperties): JSX.Element {
    const model = useSidebarModel(properties),
      dockClassName = sidebarDockClassName({
        isHoverClosed: model.controller.hoverSuppressed,
        isHoverFocused: model.controller.hoverFocused,
        isOpen:
          model.controller.cursorIndex !== undefined ||
          model.controller.dragActive,
        isPinned: model.controller.pinned,
      });
    return (
      <SidebarSurface
        controller={model.controller}
        dockClassName={dockClassName}
        pathname={model.pathname}
      />
    );
  };

export default Sidebar;
