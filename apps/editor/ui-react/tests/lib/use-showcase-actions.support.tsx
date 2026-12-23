import { MemoryRouter, useLocation } from "react-router-dom";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import type ShowcaseActionTypes from "./use-showcase-actions.types";
import api from "./use-showcase-actions.api";
import fixturesModule from "../support/fixtures";
import { renderHook } from "@testing-library/react";
import useShowcaseActions from "../../src/lib/use-showcase-actions";
import { vi } from "vitest";

const {
    makeCatalogEntry,
    makeCategory,
    makeNote,
    makeShowcase,
    makeShowcaseNode,
  } = fixturesModule,
  CATEGORY_NODE_ID = 5,
  CHILD_NOTE_NODE_ID = 3,
  ROOT_NOTE_NODE_ID = 4,
  UNKNOWN_NODE_ID = 999,
  UNKNOWN_NOTE_ID = 999,
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
  },
  wrapper = ({
    children,
  }: {
    readonly children: LockedReactNode;
  }): JSX.Element => {
    const returnValue = (
      <MemoryRouter initialEntries={["/showcases/1"]}>{children}</MemoryRouter>
    );
    return returnValue;
  },
  isUndoAction = function isUndoAction(
    value: unknown,
  ): value is ShowcaseActionTypes["UndoAction"] {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "onClick" in value &&
      typeof value.onClick === "function"
    );
  },
  note30 = makeNote({
    catalog_number: "Fr. 1",
    collection_id: 1,
    denomination: "20 lei",
    id: 30,
    owned: true,
  }),
  note31 = makeNote({
    collection_id: 1,
    denomination: "5 lei",
    id: 31,
    owned: false,
  }),
  buildNodes = function buildNodes(): readonly DomainTypes.ShowcaseNode[] {
    return [
      makeShowcaseNode({
        category_id: 1,
        id: CATEGORY_NODE_ID,
        name: "Romania",
        node_type: "category",
      }),
      makeShowcaseNode({
        children: [
          makeShowcaseNode({
            id: CHILD_NOTE_NODE_ID,
            node_type: "note",
            note: note30,
            note_id: 30,
          }),
        ],
        id: 2,
        name: "Group",
        node_type: "grouping",
      }),
      makeShowcaseNode({
        id: ROOT_NOTE_NODE_ID,
        node_type: "note",
        note: note31,
        note_id: 31,
      }),
    ];
  },
  resolveDisplayNode = function resolveDisplayNode(
    overrides: ShowcaseActionTypes["ShowcaseSetupOverrides"],
    nodes: readonly DomainTypes.ShowcaseNode[],
  ): DomainTypes.ShowcaseNode | undefined {
    if (Object.hasOwn(overrides, "displayNode")) {
      return overrides.displayNode;
    }
    return nodes[1];
  },
  buildShowcaseHarness = function buildShowcaseHarness(
    nodes: readonly DomainTypes.ShowcaseNode[],
    overrides: ShowcaseActionTypes["ShowcaseSetupOverrides"],
  ): ShowcaseActionTypes["ShowcaseHarnessResult"] {
    const toastShow = vi.fn(),
      tree: ShowcaseActionTypes["ShowcaseTreeState"] = {
        categories: [makeCategory({ id: 1, name: "Romania" })],
        nodes,
        nodesRef: { current: nodes },
        placeCreated: vi.fn(async () => {}),
        refreshCategoryPool: vi.fn(async () => {}),
        replaceServerNode: vi.fn(),
        reportActionError: vi.fn(),
        setActionError: vi.fn(),
        setAnnouncement: vi.fn(),
        setNodes: vi.fn(),
      },
      dialogs: ShowcaseActionTypes["ShowcaseActionsDialogs"] = {
        addTarget: {
          afterId: undefined,
          mode: "notes",
          parent: nodes[1],
        },
        duplicateSourceId: undefined,
        editShellId: undefined,
        nameDialog: undefined,
        replaceNodeId: undefined,
        setReplaceNodeId: vi.fn((): void => {}),
        setSiblingTrayNodeId: vi.fn((): void => {}),
        siblingTrayNodeId: undefined,
        ...overrides.dialogs,
      },
      refreshShowcases = vi.fn(async () => {}),
      confirm = vi.fn(
        overrides.confirm ??
          (async (): Promise<boolean> => {
            await Promise.resolve();
            return true;
          }),
      ),
      section = document.createElement("section"),
      displayNodeValue = resolveDisplayNode(overrides, nodes);
    return {
      confirm,
      dialogs,
      displayNodeValue,
      refreshShowcases,
      section,
      toastShow,
      tree,
    };
  },
  setup = function setup(
    overrides: ShowcaseActionTypes["ShowcaseSetupOverrides"] = {},
  ): ShowcaseActionTypes["ShowcaseTestHarness"] {
    const nodes = overrides.nodes ?? buildNodes(),
      {
        confirm,
        dialogs,
        displayNodeValue,
        refreshShowcases,
        section,
        toastShow,
        tree,
      } = buildShowcaseHarness(nodes, overrides),
      options = {
        cardFilter: "all" as const,
        confirm,
        dialogs,
        displayNode: displayNodeValue,
        loading: false,
        refreshShowcases,
        sectionRef: { current: section },
        showcaseId: 1,
        showcases: [
          makeShowcase({ id: 1, name: "First" }),
          makeShowcase({ id: 2, name: "Second" }),
        ],
        toastHost: { current: { show: toastShow } },
        tree,
        urlDrillIds: overrides.urlDrillIds ?? [],
      },
      { result, unmount } = renderHook(
        () => {
          const returnValue = {
            actions: useShowcaseActions(options),
            location: useLocation(),
          };
          return returnValue;
        },
        { wrapper },
      );
    return {
      confirm,
      dialogs,
      nodes,
      refreshShowcases,
      result,
      toastShow,
      tree,
      unmount,
    };
  },
  // Keep the fixture builders reachable for the split test files.
  showcaseActionsSupportModule = {
    CATEGORY_NODE_ID,
    CHILD_NOTE_NODE_ID,
    ROOT_NOTE_NODE_ID,
    UNKNOWN_NODE_ID,
    UNKNOWN_NOTE_ID,
    api,
    buildNodes,
    isUndoAction,
    makeCatalogEntry,
    makeShowcaseNode,
    note30,
    note31,
    setup,
    setupTest,
  };

export default showcaseActionsSupportModule;
