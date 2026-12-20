import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { makeShowcaseNode } from "../test/fixtures";
import { useShowcaseShortcuts } from "./useShowcaseShortcuts";

const CARD_HEIGHT = 40,
  CARD_WIDTH = 100,
  SECOND_CARD_TOP = 100,
  NOTE_NODE_ID = 3,
  SECOND_NODE_ID = 4,
  OUT_OF_RANGE_CARD_INDEX = 99,
  key = function key(
    key: string,
    init: KeyboardEventInit = {},
    target: EventTarget = window,
  ) {
    const event = new KeyboardEvent("keydown", {
      key,
      bubbles: true,
      cancelable: true,
      ...init,
    });
    target.dispatchEvent(event);
    return event;
  },
  makeCard = function makeCard(nodeId: number, top = 0) {
    const card = document.createElement("div");
    card.className = "showcase-card";
    card.tabIndex = 0;
    card.dataset.showcaseNodeId = String(nodeId);
    card.getBoundingClientRect = () =>
      ({
        top,
        bottom: top + CARD_HEIGHT,
        left: 0,
        right: CARD_WIDTH,
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        x: 0,
        y: top,
        toJSON: () => ({}),
      }) as DOMRect;
    return card;
  };

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("useShowcaseShortcuts", () => {
  test("handles navigation keys with cards and page steps", () => {
    expect.hasAssertions();

    const section = document.createElement("section"),
      first = makeCard(NOTE_NODE_ID, 0),
      second = makeCard(SECOND_NODE_ID, SECOND_CARD_TOP);
    section.append(first, second);
    document.body.append(section);
    {
      const nodes = [
          makeShowcaseNode({
            id: 2,
            node_type: "grouping",
            name: "Group",
            children: [
              makeShowcaseNode({ id: 3, node_type: "note", note_id: 3 }),
            ],
          }),
        ],
        { result } = renderHook(() =>
          useShowcaseShortcuts({
            sectionRef: { current: section },
            nodesRef: { current: nodes },
            enabled: true,
            drillDepth: 0,
            onShowHelp: vi.fn(),
            onNavigateUp: vi.fn(),
            onAddAfter: vi.fn(),
          }),
        );

      key("h");

      expect(first).toHaveFocus();

      key("Home");

      expect(first).toHaveFocus();

      key("End");

      expect(second).toHaveFocus();

      key("ArrowLeft");

      expect(first).toHaveFocus();

      key("PageDown");

      expect(second).toHaveFocus();

      key("PageUp");

      expect(first).toHaveFocus();

      result.current.focusCardAt(OUT_OF_RANGE_CARD_INDEX);
    }

    expect(second).toHaveFocus();
  });

  test("ignores navigation when there are no cards or no section", () => {
    expect.hasAssertions();

    const empty = document.createElement("section");
    document.body.append(empty);
    {
      const { result } = renderHook(() =>
        useShowcaseShortcuts({
          sectionRef: { current: empty },
          nodesRef: { current: [] },
          enabled: true,
          drillDepth: 0,
          onShowHelp: vi.fn(),
          onNavigateUp: vi.fn(),
          onAddAfter: vi.fn(),
        }),
      );

      key("h");
      key("ArrowDown");
      key("PageDown");
      key("Home");
      result.current.focusCardAt(0);
    }

    expect(document.activeElement).toBe(document.body);
  });

  test("adds after the focused card only when it has a parent", () => {
    expect.hasAssertions();

    const section = document.createElement("section"),
      card = makeCard(NOTE_NODE_ID);
    section.append(card);
    document.body.append(section);
    {
      const noteNode = makeShowcaseNode({
          id: 3,
          node_type: "note",
          note_id: 3,
        }),
        parent = makeShowcaseNode({
          id: 2,
          node_type: "grouping",
          name: "Group",
          children: [noteNode],
        }),
        onAddAfter = vi.fn();
      renderHook(() =>
        useShowcaseShortcuts({
          sectionRef: { current: section },
          nodesRef: { current: [parent] },
          enabled: true,
          drillDepth: 0,
          onShowHelp: vi.fn(),
          onNavigateUp: vi.fn(),
          onAddAfter,
        }),
      );

      key("a");

      expect(onAddAfter).not.toHaveBeenCalled();

      card.focus();
      {
        const event = key("a");

        expect(event.defaultPrevented).toBe(true);
      }

      expect(onAddAfter).toHaveBeenCalledWith(parent, noteNode);
    }
  });

  test("Escape blurs a focused card, steps up a drilled level, and ignores global guards", () => {
    expect.hasAssertions();

    const section = document.createElement("section"),
      card = makeCard(NOTE_NODE_ID);
    section.append(card);
    document.body.append(section);
    {
      const sidebar = document.createElement("div");
      sidebar.id = "app-sidebar";
      {
        const sidebarButton = document.createElement("button");
        sidebar.append(sidebarButton);
        document.body.append(sidebar);
        {
          const onShowHelp = vi.fn(),
            onNavigateUp = vi.fn();
          renderHook(() =>
            useShowcaseShortcuts({
              sectionRef: { current: section },
              nodesRef: { current: [] },
              enabled: true,
              drillDepth: 2,
              onShowHelp,
              onNavigateUp,
              onAddAfter: vi.fn(),
            }),
          );

          card.focus();
          key("Escape");

          expect(card).not.toHaveFocus();

          key("Escape");

          expect(onNavigateUp).toHaveBeenCalledWith(0);

          key("ArrowDown", {}, sidebarButton);
          key("ArrowDown", { ctrlKey: true });
          {
            const help = key("?");

            expect(help.defaultPrevented).toBe(true);
          }

          expect(onShowHelp).toHaveBeenCalled();
        }
      }
    }
  });

  test("does nothing while disabled or while typing in an editable field", () => {
    expect.hasAssertions();

    const section = document.createElement("section"),
      card = makeCard(NOTE_NODE_ID);
    section.append(card);
    document.body.append(section);
    {
      const onShowHelp = vi.fn(),
        { rerender } = renderHook(
          ({ enabled }) =>
            useShowcaseShortcuts({
              sectionRef: { current: section },
              nodesRef: { current: [] },
              enabled,
              drillDepth: 0,
              onShowHelp,
              onNavigateUp: vi.fn(),
              onAddAfter: vi.fn(),
            }),
          { initialProps: { enabled: false } },
        );

      key("?");

      expect(onShowHelp).not.toHaveBeenCalled();

      rerender({ enabled: true });
      {
        const input = document.createElement("input");
        document.body.append(input);
        key("?", {}, input);
      }

      expect(onShowHelp).not.toHaveBeenCalled();
    }
  });

  test("handles a missing section root", () => {
    expect.hasAssertions();

    const { result } = renderHook(() =>
      useShowcaseShortcuts({
        sectionRef: { current: null },
        nodesRef: { current: [] },
        enabled: true,
        drillDepth: 0,
        onShowHelp: vi.fn(),
        onNavigateUp: vi.fn(),
        onAddAfter: vi.fn(),
      }),
    );

    key("ArrowDown");
    result.current.focusCardAt(0);

    expect(document.activeElement).toBe(document.body);
  });
});
