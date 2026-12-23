import { type Mock, expect, vi } from "vitest";
import { type RenderHookResult, renderHook } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import useShowcaseShortcuts from "../../src/lib/use-showcase-shortcuts";

type ShortcutOptions = Parameters<typeof useShowcaseShortcuts>[0];

const { makeShowcaseNode } = fixturesModule,
  setupTest = function setupTest(
    registerCleanup: (cleanup: () => void) => void,
  ): void {
    registerCleanup(() => {
      document.body.replaceChildren();
    });
  },
  CARD_HEIGHT = 40,
  CARD_WIDTH = 100,
  SECOND_CARD_TOP = 100,
  NOTE_NODE_ID = 3,
  SECOND_NODE_ID = 4,
  OUT_OF_RANGE_CARD_INDEX = 99,
  key = function key(
    key: string,
    init: Readonly<
      Pick<KeyboardEventInit, "altKey" | "ctrlKey" | "metaKey" | "shiftKey">
    > = {},
    target: LockedEventTarget = globalThis,
  ): KeyboardEvent {
    const event = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key,
      ...init,
    });
    target.dispatchEvent(event);
    return event;
  },
  makeCard = function makeCard(nodeId: number, top = 0): HTMLDivElement {
    const card = document.createElement("div");
    card.setAttribute("class", "showcase-card");
    card.tabIndex = 0;
    card.dataset.showcaseNodeId = String(nodeId);
    card.getBoundingClientRect = (): {
      bottom: number;
      height: number;
      left: number;
      right: number;
      toJSON: () => Record<string, never>;
      top: number;
      width: number;
      x: number;
      y: number;
    } => {
      const returnValue = {
        bottom: top + CARD_HEIGHT,
        height: CARD_HEIGHT,
        left: 0,
        right: CARD_WIDTH,
        toJSON: (): Record<string, never> => ({}),
        top,
        width: CARD_WIDTH,
        x: 0,
        y: top,
      };
      return returnValue;
    };
    return card;
  },
  renderShortcuts = function renderShortcuts(
    overrides: Readonly<Partial<ShortcutOptions>> = {},
  ): RenderHookResult<{ focusCardAt: (index: number) => void }, unknown> {
    return renderHook(() => {
      const returnValue = useShowcaseShortcuts({
        drillDepth: 0,
        enabled: true,
        nodesRef: { current: [] },
        onAddAfter: vi.fn((): void => {}),
        onNavigateUp: vi.fn((): void => {}),
        onShowHelp: vi.fn((): void => {}),
        sectionRef: { current: undefined },
        ...overrides,
      });
      return returnValue;
    });
  },
  pressKeyFocus = function pressKeyFocus(
    keyName: string,
    target: LockedHTMLElement,
  ): void {
    key(keyName);

    expect(target).toHaveFocus();
  },
  pressIgnoredNavigationKeys = function pressIgnoredNavigationKeys(): void {
    key("h");
    key("ArrowDown");
    key("PageDown");
    key("Home");
  },
  setupTwoCardShortcuts = function setupTwoCardShortcuts(): {
    first: HTMLDivElement;
    result: { current: { focusCardAt: (index: number) => void } };
    second: HTMLDivElement;
  } {
    const section = document.createElement("section"),
      first = makeCard(NOTE_NODE_ID),
      second = makeCard(SECOND_NODE_ID, SECOND_CARD_TOP);
    section.append(first, second);
    document.body.append(section);
    {
      const group = makeShowcaseNode({
          children: [
            makeShowcaseNode({ id: 3, node_type: "note", note_id: 3 }),
          ],
          id: 2,
          name: "Group",
          node_type: "grouping",
        }),
        { result } = renderShortcuts({
          nodesRef: { current: [group] },
          sectionRef: { current: section },
        });
      return { first, result, second };
    }
  },
  setupParentedCard = function setupParentedCard(): {
    card: HTMLDivElement;
    noteNode: DomainTypes.ShowcaseNode;
    onAddAfter: Mock;
    parent: DomainTypes.ShowcaseNode;
  } {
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
          children: [noteNode],
          id: 2,
          name: "Group",
          node_type: "grouping",
        }),
        onAddAfter = vi.fn((): void => {});
      renderShortcuts({
        nodesRef: { current: [parent] },
        onAddAfter,
        sectionRef: { current: section },
      });
      return { card, noteNode, onAddAfter, parent };
    }
  },
  appendSidebarButton = function appendSidebarButton(): HTMLButtonElement {
    const sidebar = document.createElement("div"),
      sidebarButton = document.createElement("button");
    sidebar.id = "app-sidebar";
    sidebar.append(sidebarButton);
    document.body.append(sidebar);
    return sidebarButton;
  },
  setupSidebarEscapeShortcuts = function setupSidebarEscapeShortcuts(): {
    card: HTMLDivElement;
    onNavigateUp: Mock;
    onShowHelp: Mock;
    sidebarButton: HTMLButtonElement;
  } {
    const section = document.createElement("section"),
      card = makeCard(NOTE_NODE_ID);
    section.append(card);
    document.body.append(section);
    {
      const sidebarButton = appendSidebarButton();
      {
        const onShowHelp = vi.fn((): void => {}),
          onNavigateUp = vi.fn((): void => {});
        renderShortcuts({
          drillDepth: 2,
          nodesRef: { current: [] },
          onNavigateUp,
          onShowHelp,
          sectionRef: { current: section },
        });
        return { card, onNavigateUp, onShowHelp, sidebarButton };
      }
    }
  },
  expectEscapeBlursCardThenStepsUp = function expectEscapeBlursCardThenStepsUp(
    card: LockedHTMLElement,
    onNavigateUp: unknown,
  ): void {
    card.focus();
    key("Escape");

    expect(card).not.toHaveFocus();

    key("Escape");

    expect(onNavigateUp).toHaveBeenCalledWith(0);
  },
  renderDisabledShortcuts = function renderDisabledShortcuts(): {
    onShowHelp: Mock;
    rerender: (properties?: { readonly enabled: boolean }) => void;
  } {
    const section = document.createElement("section"),
      onShowHelp = vi.fn((): void => {});
    section.append(makeCard(NOTE_NODE_ID));
    document.body.append(section);
    {
      const { rerender } = renderHook(
        ({ enabled }: { readonly enabled: boolean }) => {
          const returnValue = useShowcaseShortcuts({
            drillDepth: 0,
            enabled,
            nodesRef: { current: [] },
            onAddAfter: vi.fn((): void => {}),
            onNavigateUp: vi.fn((): void => {}),
            onShowHelp,
            sectionRef: { current: section },
          });
          return returnValue;
        },
        { initialProps: { enabled: false } },
      );
      return { onShowHelp, rerender };
    }
  },
  showcaseShortcutsSupport = {
    OUT_OF_RANGE_CARD_INDEX,
    expectEscapeBlursCardThenStepsUp,
    key,
    pressIgnoredNavigationKeys,
    pressKeyFocus,
    renderDisabledShortcuts,
    renderShortcuts,
    setupParentedCard,
    setupSidebarEscapeShortcuts,
    setupTest,
    setupTwoCardShortcuts,
  };

export default showcaseShortcutsSupport;
