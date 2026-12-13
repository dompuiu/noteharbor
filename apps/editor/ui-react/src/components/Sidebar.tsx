import { useLocation } from "react-router-dom";
import type { RefObject } from "react";
import { useCollections } from "../lib/collections";
import { useShowcases } from "../lib/showcases";
import { useSidebarController } from "../lib/useSidebarController";
import { APP_VERSION } from "../lib/version";
import { useToastHost } from "./Toast";
import type { ToastHandle } from "./Toast";
import { ItemIcon } from "./SidebarIcon";
import { SidebarRow } from "./SidebarRow";

// The Editor's persistent chrome. It renders on every route beside the main
// region: a 64px rail of destination icons that expands to 288px on hover or
// keyboard focus. The layout holds a fixed 1200px desktop floor, so the rail
// never becomes a drawer: narrow windows scroll horizontally instead. The pin
// in the head holds the expanded width without hover or focus, and then takes
// that width out of the main column's flow so the table reflows beside it.
//
// Collapsed, each collection and showcase row keeps its glyph and gains a
// second line of identity under it: the row's note count in tabular figures,
// or the name's initials when no count has loaded. Hover still reveals the
// full name, but it is confirmation rather than the only source of truth.
//
// The Catalog group is data-driven for collections (the sidebar *is* the
// collection list): one row per collection, a `+ New collection`
// action above Import / Export. The Showcases group is data-driven the same
// way: one row per showcase plus a `+ New showcase` action. Both create
// actions stage a draft row and open its edit canvas; nothing POSTs until
// Save, and Cancel or leaving the route discards the draft.
//
// Keyboard model (matches the tables): "b" is global — from a row, the
// selection bar, or any other control — and opens the rail with the cursor on
// the current option. Text fields and modal surfaces keep the letter.
// ↑/↓ and j/k move the cursor through every stop in DOM order — the pin
// toggle, then each row link/action; Home/End jump; Enter/Space activates the
// stop (pins the rail or follows the option); Escape returns focus to the
// control that opened the rail and collapses it. Tab cycles the stops like ↓,
// and Shift+Tab like ↑, both wrapping off the ends, so the rail is left with
// Escape.
//
// Reordering has no mode. A saved collection or showcase row is always
// draggable while the rail is expanded or pinned: its grip appears on row
// hover or focus, its 24px Move up/down buttons sit beside it, and Shift+↑/↓
// jumps the focused row to the top or bottom of its group. A drag outlives
// pointer-leave and blur — only a drop, Escape, or a click outside the rail
// ends it — and the dock holds the open layout for the whole gesture so the
// grip and the drop targets never vanish under the pointer.
//
// The cursor, the drag state and both reorder requests live in
// useSidebarController; this component paints the head, the groups and the
// footer.

interface SidebarProps {
  pageFocusRef?: RefObject<HTMLElement | null>;
}

type ToastHandleRef = { current: ToastHandle | null };

function Sidebar({ pageFocusRef }: SidebarProps) {
  const { pathname } = useLocation();
  const { showcases, createShowcase, reorderShowcases } = useShowcases();
  const {
    collections,
    pendingCollection,
    beginPendingCollection,
    discardPendingCollection,
    reorderCollections,
  } = useCollections();
  // The shell owns the one toast host; the rail only tells it when a reorder
  // failed. A rail rendered on its own (a test) raises no message rather than
  // mounting a second host.
  const toastHost = useToastHost() as ToastHandleRef | null;
  const controller = useSidebarController({
    beginPendingCollection,
    collections,
    createShowcase,
    discardPendingCollection,
    pageFocusRef,
    pendingCollection,
    reorderCollections,
    reorderShowcases,
    showcases,
    toastHost,
  });
  const {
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

  return (
    <div
      className={[
        "sidebar-dock",
        pinned ? "sidebar-dock--pinned" : "",
        // The open layout is held for the whole drag so pointer-leave cannot
        // hide the grips and drop targets mid-gesture.
        cursorIndex !== null || dragActive ? "sidebar-dock--open" : "",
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
          // mouse click can arrive without one — fall back to the newly
          // focused element, which is already current. A drag survives
          // blur: only drop, Escape, or a click-away ends it.
          const next =
            event.relatedTarget instanceof Node
              ? event.relatedTarget
              : document.activeElement;
          const focusLeft =
            !(next instanceof Node) || !event.currentTarget.contains(next);

          if (cursorIndex !== null && focusLeft) {
            setCursorIndex(null);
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
            className={`sidebar-pin${pinned ? " sidebar-pin--active" : ""}${
              cursorIndex === pinIndex ? " sidebar-pin--cursor" : ""
            }`}
            data-sidebar-index={pinIndex}
            onClick={() => {
              if (cursorIndex !== null) {
                setCursorIndex(pinIndex);
              }

              togglePinned();
            }}
            ref={(node) => {
              linksRef.current[pinIndex] = node;
            }}
            title={pinned ? "Unpin sidebar" : "Pin sidebar"}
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
                    key={item.key ?? item.to}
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
}

export { Sidebar };
