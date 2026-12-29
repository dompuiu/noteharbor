/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- The use-showcase-shortcuts support suite mirrors the React scenarios and shares their fixtures and assertions. */
import { createSignal } from "solid-js";
import { type Mock, expect, vi } from "vitest";
import {
  type RenderHookResult,
  renderHook,
} from "../support/solid-testing-library";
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
  cardRect = function cardRect(top: number): DOMRect {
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
  },
  makeCard = function makeCard(nodeId: number, top = 0): HTMLDivElement {
    const card = document.createElement("div");
    card.setAttribute("class", "showcase-card");
    card.tabIndex = 0;
    card.dataset.showcaseNodeId = String(nodeId);
    card.getBoundingClientRect = (): DOMRect => cardRect(top);
    return card;
  },
  shortcutOptions = function shortcutOptions(
    overrides: Readonly<Partial<ShortcutOptions>> = {},
  ): ShortcutOptions {
    const returnValue = {
      drillDepth: 0,
      enabled: true,
      nodesRef: { current: [] },
      onAddAfter: vi.fn<() => void>(),
      onNavigateUp: vi.fn<() => void>(),
      onShowHelp: vi.fn<() => void>(),
      sectionRef: { current: undefined },
      ...overrides,
    };
    return returnValue;
  },
  renderShortcuts = function renderShortcuts(
    overrides: Readonly<Partial<ShortcutOptions>> = {},
  ): RenderHookResult<{ focusCardAt: (index: number) => void }> {
    return renderHook(() => {
      const returnValue = useShowcaseShortcuts(shortcutOptions(overrides));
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
  mountSection = function mountSection(
    ...children: readonly LockedHTMLElement[]
  ): HTMLElement {
    const section = document.createElement("section");
    for (const child of children) {
      if (child instanceof Node) {
        section.append(child);
      }
    }
    document.body.append(section);
    return section;
  },
  makeGroupNode = function makeGroupNode(
    children: readonly DomainTypes.ShowcaseNode[],
  ): DomainTypes.ShowcaseNode {
    const returnValue = makeShowcaseNode({
      children,
      id: 2,
      name: "Group",
      node_type: "grouping",
    });
    return returnValue;
  },
  setupTwoCardShortcuts = function setupTwoCardShortcuts(): {
    first: HTMLDivElement;
    result: { current: { focusCardAt: (index: number) => void } };
    second: HTMLDivElement;
  } {
    const first = makeCard(NOTE_NODE_ID),
      second = makeCard(SECOND_NODE_ID, SECOND_CARD_TOP),
      section = mountSection(first, second),
      group = makeGroupNode([
        makeShowcaseNode({ id: 3, node_type: "note", note_id: 3 }),
      ]),
      { result } = renderShortcuts({
        nodesRef: { current: [group] },
        sectionRef: { current: section },
      });
    return { first, result, second };
  },
  setupParentedCard = function setupParentedCard(): {
    card: HTMLDivElement;
    noteNode: DomainTypes.ShowcaseNode;
    onAddAfter: Mock;
    parent: DomainTypes.ShowcaseNode;
  } {
    const card = makeCard(NOTE_NODE_ID),
      section = mountSection(card),
      noteNode = makeShowcaseNode({ id: 3, node_type: "note", note_id: 3 }),
      parent = makeGroupNode([noteNode]),
      onAddAfter = vi.fn<() => void>();
    renderShortcuts({
      nodesRef: { current: [parent] },
      onAddAfter,
      sectionRef: { current: section },
    });
    return { card, noteNode, onAddAfter, parent };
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
    const card = makeCard(NOTE_NODE_ID),
      section = mountSection(card),
      sidebarButton = appendSidebarButton(),
      onShowHelp = vi.fn<() => void>(),
      onNavigateUp = vi.fn<() => void>();
    renderShortcuts({
      drillDepth: 2,
      nodesRef: { current: [] },
      onNavigateUp,
      onShowHelp,
      sectionRef: { current: section },
    });
    return { card, onNavigateUp, onShowHelp, sidebarButton };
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
    const onShowHelp = vi.fn<() => void>(),
      section = mountSection(makeCard(NOTE_NODE_ID)),
      [enabled, setEnabled] = createSignal(false),
      options: ShortcutOptions = {
        drillDepth: 0,
        get enabled(): boolean {
          return enabled();
        },
        nodesRef: { current: [] },
        onAddAfter: vi.fn<() => void>(),
        onNavigateUp: vi.fn<() => void>(),
        onShowHelp,
        sectionRef: { current: section },
      },
      rerender = function rerender(properties?: {
        readonly enabled: boolean;
      }): void {
        setEnabled(properties?.enabled ?? false);
      };
    renderHook(() => useShowcaseShortcuts(options));
    return { onShowHelp, rerender };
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
