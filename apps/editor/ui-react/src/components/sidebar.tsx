import APP_VERSION from "../lib/version";
import type { JSX } from "react";
import SidebarRow from "./sidebar-row";
import collectionsModule from "../lib/collections";
import showcasesModule from "../lib/showcases";
import sidebarIconModule from "./sidebar-icon";
import toastModule from "./toast";
import { useLocation } from "react-router-dom";
import useSidebarController from "../lib/use-sidebar-controller";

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
// Control that opened the rail and collapses it. Tab cycles the stops like ↓,
// And Shift+Tab like ↑, both wrapping off the ends, so the rail is left with
// Escape.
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

interface SidebarProperties {
  readonly pageFocusRef?: LockedReferenceObject<LockedHTMLElement | null>;
}

type SidebarController = Readonly<
  Omit<
    ReturnType<typeof useSidebarController>,
    "linksRef" | "navRef" | "stopIndexByKey"
  >
> & {
  readonly linksRef: LockedReferenceObject<
    readonly (LockedHTMLElement | null)[]
  >;
  readonly navRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly stopIndexByKey: Readonly<Map<string, number>>;
};

interface SidebarPinButtonProperties {
  readonly active: boolean;
  readonly onClick: () => void;
  readonly pinIndex: number;
  readonly pinned: boolean;
  readonly registerRef: (node: LockedHTMLButtonElement | null) => void;
}

interface SidebarGroupProperties {
  readonly controller: SidebarController;
  readonly group: SidebarController["groups"][number];
  readonly pathname: string;
  readonly stopIndexByKey: SidebarController["stopIndexByKey"];
}

const { ItemIcon } = sidebarIconModule,
  { useCollections } = collectionsModule,
  { useShowcases } = showcasesModule,
  { useToastHost } = toastModule,
  sidebarDockClassName = function sidebarDockClassName(
    isPinned: boolean,
    isOpen: boolean,
  ): string {
    const classes = ["sidebar-dock"];
    if (isPinned) {
      classes.push("sidebar-dock--pinned");
    }
    if (isOpen) {
      classes.push("sidebar-dock--open");
    }
    return classes.join(" ");
  },
  sidebarPinClassName = function sidebarPinClassName(
    isPinned: boolean,
    isCursorOnPin: boolean,
  ): string {
    let elementClass = "sidebar-pin";
    if (isPinned) {
      elementClass += " sidebar-pin--active";
    }
    if (isCursorOnPin) {
      elementClass += " sidebar-pin--cursor";
    }
    return elementClass;
  },
  sidebarPinTitle = function sidebarPinTitle(isPinned: boolean): string {
    if (isPinned) {
      return "Unpin sidebar";
    }
    return "Pin sidebar";
  },
  SidebarBrand = function SidebarBrand(): JSX.Element {
    return (
      <div className="sidebar-brand">
        <span aria-hidden="true" className="sidebar-mark">
          <ItemIcon icon="banknote" />
        </span>
        <span className="sidebar-wordmark">Note Harbor</span>
      </div>
    );
  },
  SidebarPinButton = function SidebarPinButton({
    active,
    onClick,
    pinIndex,
    pinned,
    registerRef,
  }: SidebarPinButtonProperties): JSX.Element {
    return (
      <button
        aria-label="Pin sidebar"
        aria-pressed={pinned}
        className={sidebarPinClassName(pinned, active)}
        data-sidebar-index={pinIndex}
        onClick={onClick}
        ref={registerRef}
        title={sidebarPinTitle(pinned)}
        type="button"
      >
        <ItemIcon elementClass="sidebar-pin-ic" icon="pin" />
      </button>
    );
  },
  SidebarGroup = function SidebarGroup({
    controller,
    group,
    pathname,
    stopIndexByKey,
  }: SidebarGroupProperties): JSX.Element {
    return (
      <div
        aria-labelledby={`sidebar-group-${group.id}`}
        className="sidebar-group"
        role="group"
      >
        <p className="sidebar-group-label" id={`sidebar-group-${group.id}`}>
          <ItemIcon elementClass="sidebar-group-ic" icon={group.icon} />
          <span className="sidebar-group-name">{group.label}</span>
        </p>
        <div className="sidebar-group-links">
          {group.items.map((item) => {
            const returnValue = (
              <SidebarRow
                controller={controller}
                item={item}
                key={item.key}
                pathname={pathname}
                stopIndex={stopIndexByKey.get(item.key) ?? 0}
              />
            );
            return returnValue;
          })}
        </div>
      </div>
    );
  },
  SidebarHead = function SidebarHead({
    controller,
  }: {
    readonly controller: SidebarController;
  }): JSX.Element {
    const {
      cursorIndex,
      linksRef,
      pinIndex,
      pinned,
      setCursorIndex,
      togglePinned,
    } = controller;
    return (
      <div className="sidebar-head">
        <SidebarBrand />
        <SidebarPinButton
          active={cursorIndex === pinIndex}
          onClick={() => {
            if (cursorIndex !== undefined) {
              setCursorIndex(pinIndex);
            }

            togglePinned();
          }}
          pinIndex={pinIndex}
          pinned={pinned}
          registerRef={(node) => {
            Reflect.set(linksRef.current, pinIndex, node);
          }}
        />
      </div>
    );
  },
  SidebarGroups = function SidebarGroups({
    controller,
    groups,
    pathname,
    stopIndexByKey,
  }: {
    readonly controller: SidebarController;
    readonly groups: SidebarController["groups"];
    readonly pathname: string;
    readonly stopIndexByKey: SidebarController["stopIndexByKey"];
  }): JSX.Element {
    return (
      <div className="sidebar-nav">
        {groups.map((group) => {
          const returnValue = (
            <SidebarGroup
              controller={controller}
              group={group}
              key={group.id}
              pathname={pathname}
              stopIndexByKey={stopIndexByKey}
            />
          );
          return returnValue;
        })}
      </div>
    );
  },
  SidebarFooter = function SidebarFooter(): JSX.Element {
    return (
      <div className="sidebar-foot">
        <span className="sidebar-version">v{APP_VERSION}</span>
      </div>
    );
  },
  Sidebar = function Sidebar({ pageFocusRef }: SidebarProperties): JSX.Element {
    const { pathname } = useLocation(),
      { showcases, createShowcase, reorderShowcases } = useShowcases(),
      {
        collections,
        pendingCollection,
        beginPendingCollection,
        discardPendingCollection,
        reorderCollections,
      } = useCollections(),
      // The shell owns the one toast host; the rail only tells it when a reorder
      // Failed. A rail rendered on its own (a test) raises no message rather than
      // Mounting a second host.
      controller = useSidebarController({
        beginPendingCollection,
        collections,
        createShowcase,
        discardPendingCollection,
        pageFocusRef,
        pendingCollection,
        reorderCollections,
        reorderShowcases,
        showcases,
        toastHost: useToastHost(),
      }),
      {
        cursorIndex,
        dragActive,
        groups,
        navRef,
        pinned,
        setCursorIndex,
        stopIndexByKey,
      } = controller;
    return (
      <div
        className={sidebarDockClassName(
          pinned,
          // The open layout is held for the whole drag so pointer-leave cannot
          // Hide the grips and drop targets mid-gesture.
          cursorIndex !== undefined || dragActive,
        )}
      >
        <nav
          aria-label="Sections"
          className="sidebar"
          id="app-sidebar"
          onBlur={(event: LockedReactFocusEvent<LockedHTMLElement>) => {
            // Focus leaving the rail collapses the keyboard cursor.
            // `relatedTarget` is the primary signal, but focus moved by a
            // Mouse click can arrive without one — fall back to the newly
            // Focused element, which is already current. A drag survives
            // Blur: only drop, Escape, or a click-away ends it.
            let next: unknown = document.activeElement;
            if (event.relatedTarget instanceof Node) {
              next = event.relatedTarget;
            }

            const isFocusLeft =
              !(next instanceof Node) || !event.currentTarget.contains(next);

            if (cursorIndex !== undefined && isFocusLeft) {
              setCursorIndex(undefined);
            }
          }}
          ref={navRef}
          tabIndex={-1}
        >
          <SidebarHead controller={controller} />

          <SidebarGroups
            controller={controller}
            groups={groups}
            pathname={pathname}
            stopIndexByKey={stopIndexByKey}
          />
          <SidebarFooter />
        </nav>
      </div>
    );
  };

export default Sidebar;
