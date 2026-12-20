import { useLocation } from "react-router-dom";
import type { RefObject } from "react";
import { useCollections } from "../lib/collections";
import { useShowcases } from "../lib/showcases";
import { useSidebarController } from "../lib/useSidebarController";
import { APP_VERSION } from "../lib/version";
import { useToastHost } from "./Toast";
import { ItemIcon } from "./SidebarIcon";
import { SidebarRow } from "./SidebarRow";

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

interface SidebarProps {
  pageFocusRef?: RefObject<HTMLElement | null>;
}

const Sidebar = function Sidebar({ pageFocusRef }: SidebarProps) {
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
      linksRef,
      navRef,
      pinIndex,
      pinned,
      setCursorIndex,
      stopIndexByKey,
      togglePinned,
    } = controller;

  let resolvedClassName,
    resolvedClassName2,
    resolvedClassName3,
    resolvedClassName4,
    resolvedTitle;
  if (pinned) {
    resolvedClassName = "sidebar-dock--pinned";
  } else {
    resolvedClassName = "";
  }

  if (cursorIndex != undefined || dragActive) {
    resolvedClassName2 = "sidebar-dock--open";
  } else {
    resolvedClassName2 = "";
  }

  if (pinned) {
    resolvedClassName3 = " sidebar-pin--active";
  } else {
    resolvedClassName3 = "";
  }

  if (cursorIndex === pinIndex) {
    resolvedClassName4 = " sidebar-pin--cursor";
  } else {
    resolvedClassName4 = "";
  }

  if (pinned) {
    resolvedTitle = "Unpin sidebar";
  } else {
    resolvedTitle = "Pin sidebar";
  }
  return (
    <div
      className={[
        "sidebar-dock",
        resolvedClassName,
        // The open layout is held for the whole drag so pointer-leave cannot
        // Hide the grips and drop targets mid-gesture.
        resolvedClassName2,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <nav
        aria-label="Sections"
        className="sidebar"
        id="app-sidebar"
        onBlur={(event) => {
          // Focus leaving the rail collapses the keyboard cursor.
          // `relatedTarget` is the primary signal, but focus moved by a
          // Mouse click can arrive without one — fall back to the newly
          // Focused element, which is already current. A drag survives
          // Blur: only drop, Escape, or a click-away ends it.
          let next, focusLeft;
          if (event.relatedTarget instanceof Node) {
            next = event.relatedTarget;
          } else {
            next = document.activeElement;
          }

          focusLeft =
            !(next instanceof Node) || !event.currentTarget.contains(next);

          if (cursorIndex != undefined && focusLeft) {
            setCursorIndex(undefined);
          }
        }}
        ref={navRef}
        tabIndex={-1}
      >
        <div className="sidebar-head">
          <div className="sidebar-brand">
            <span aria-hidden="true" className="sidebar-mark">
              <ItemIcon icon="banknote" />
            </span>
            <span className="sidebar-wordmark">Note Harbor</span>
          </div>
          <button
            aria-label="Pin sidebar"
            aria-pressed={pinned}
            className={`sidebar-pin${resolvedClassName3}${resolvedClassName4}`}
            data-sidebar-index={pinIndex}
            onClick={() => {
              if (cursorIndex != undefined) {
                setCursorIndex(pinIndex);
              }

              togglePinned();
            }}
            ref={(node) => {
              linksRef.current[pinIndex] = node;
            }}
            title={resolvedTitle}
            type="button"
          >
            <ItemIcon className="sidebar-pin-ic" icon="pin" />
          </button>
        </div>

        <div className="sidebar-nav">
          {groups.map((group) => (
            <div
              aria-labelledby={`sidebar-group-${group.id}`}
              className="sidebar-group"
              key={group.id}
              role="group"
            >
              <p
                className="sidebar-group-label"
                id={`sidebar-group-${group.id}`}
              >
                <ItemIcon className="sidebar-group-ic" icon={group.icon} />
                <span className="sidebar-group-name">{group.label}</span>
              </p>
              <div className="sidebar-group-links">
                {group.items.map((item) => (
                  <SidebarRow
                    controller={controller}
                    item={item}
                    key={item.key}
                    pathname={pathname}
                    stopIndex={stopIndexByKey.get(item.key) ?? 0}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="sidebar-foot">
          <span className="sidebar-version">v{APP_VERSION}</span>
        </div>
      </nav>
    </div>
  );
};

export { Sidebar };
