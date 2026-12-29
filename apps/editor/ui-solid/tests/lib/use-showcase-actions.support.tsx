/* oxlint-disable eslint/sort-imports, typescript/prefer-readonly-parameter-types -- The use-showcase-actions support suite mirrors the React scenarios and shares their fixtures and assertions. */
import MemoryRouter from "../support/memory-router";
import { useLocation } from "@solidjs/router";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "@solidjs/web";
import type ShowcaseActionTypes from "./use-showcase-actions.types";
import api from "./use-showcase-actions.api";
import fixturesModule from "../support/fixtures";
import { renderHook } from "../support/solid-testing-library";
import useShowcaseActions from "../../src/lib/showcase-actions-model";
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
  wrapper = (properties: {
    readonly children: ReadonlyContent;
  }): JSX.Element => {
    const returnValue = (
      <MemoryRouter initialEntries={["/showcases/1"]}>
        {properties.children}
      </MemoryRouter>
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
  makeCategoryNode = function makeCategoryNode(): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      category_id: 1,
      id: CATEGORY_NODE_ID,
      name: "Romania",
      node_type: "category",
    });
  },
  makeGroupNode = function makeGroupNode(): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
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
    });
  },
  makeRootNoteNode = function makeRootNoteNode(): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      id: ROOT_NOTE_NODE_ID,
      node_type: "note",
      note: note31,
      note_id: 31,
    });
  },
  buildNodes = function buildNodes(): readonly DomainTypes.ShowcaseNode[] {
    return [makeCategoryNode(), makeGroupNode(), makeRootNoteNode()];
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
  buildShowcaseTree = function buildShowcaseTree(
    nodes: readonly DomainTypes.ShowcaseNode[],
  ): ShowcaseActionTypes["ShowcaseTreeState"] {
    return {
      categories: [makeCategory({ id: 1, name: "Romania" })],
      nodes,
      nodesRef: { current: nodes },
      placeCreated: vi.fn<() => Promise<void>>().mockResolvedValue(),
      refreshCategoryPool: vi.fn<() => Promise<void>>().mockResolvedValue(),
      replaceServerNode: vi.fn(),
      reportActionError: vi.fn(),
      setActionError: vi.fn(),
      setAnnouncement: vi.fn(),
      setNodes: vi.fn(),
    };
  },
  buildShowcaseDialogs = function buildShowcaseDialogs(
    nodes: readonly DomainTypes.ShowcaseNode[],
    overrides: ShowcaseActionTypes["ShowcaseSetupOverrides"],
  ): ShowcaseActionTypes["ShowcaseActionsDialogs"] {
    return {
      addTarget: {
        afterId: undefined,
        mode: "notes",
        parent: nodes[1],
      },
      duplicateSourceId: undefined,
      editShellId: undefined,
      nameDialog: undefined,
      replaceNodeId: undefined,
      setReplaceNodeId: vi.fn(),
      setSiblingTrayNodeId: vi.fn(),
      siblingTrayNodeId: undefined,
      ...overrides.dialogs,
    };
  },
  buildConfirm = function buildConfirm(
    overrides: ShowcaseActionTypes["ShowcaseSetupOverrides"],
  ): ShowcaseActionTypes["ShowcaseHarnessResult"]["confirm"] {
    return vi.fn(
      overrides.confirm ??
        (async (): Promise<boolean> => {
          await Promise.resolve();
          return true;
        }),
    );
  },
  buildShowcases = function buildShowcases(): ReturnType<
    typeof makeShowcase
  >[] {
    return [
      makeShowcase({ id: 1, name: "First" }),
      makeShowcase({ id: 2, name: "Second" }),
    ];
  },
  makeToastHost = function makeToastHost(
    readHarness: () => ShowcaseActionTypes["ShowcaseHarnessResult"],
  ): NonNullable<Parameters<typeof useShowcaseActions>[0]["toastHost"]> {
    const { toastShow } = readHarness();
    return {
      show: (message, tone, action): void => {
        if (action === undefined) {
          if (tone === undefined) {
            toastShow(message);
          } else {
            toastShow(message, tone);
          }
        } else {
          toastShow(message, tone, action);
        }
      },
    };
  },
  buildShowcaseOptions = function buildShowcaseOptions(
    readHarness: () => ShowcaseActionTypes["ShowcaseHarnessResult"],
    overrides: ShowcaseActionTypes["ShowcaseSetupOverrides"],
  ): Parameters<typeof useShowcaseActions>[0] {
    const harness = readHarness();
    return {
      cardFilter: "all",
      confirm: harness.confirm,
      dialogs: harness.dialogs,
      displayNode: harness.displayNodeValue,
      loading: false,
      refreshShowcases: harness.refreshShowcases,
      sectionRef: { current: harness.section },
      showcaseId: 1,
      showcases: buildShowcases(),
      toastHost: makeToastHost(readHarness),
      tree: harness.tree,
      urlDrillIds: overrides.urlDrillIds ?? [],
    };
  },
  buildShowcaseHarness = function buildShowcaseHarness(
    nodes: readonly DomainTypes.ShowcaseNode[],
    overrides: ShowcaseActionTypes["ShowcaseSetupOverrides"],
  ): ShowcaseActionTypes["ShowcaseHarnessResult"] {
    const toastShow = vi.fn<() => void>(),
      refreshShowcases = vi.fn<() => Promise<void>>().mockResolvedValue(),
      section = document.createElement("section");
    return {
      confirm: buildConfirm(overrides),
      dialogs: buildShowcaseDialogs(nodes, overrides),
      displayNodeValue: resolveDisplayNode(overrides, nodes),
      refreshShowcases,
      section,
      toastShow,
      tree: buildShowcaseTree(nodes),
    };
  },
  renderShowcaseActions = function renderShowcaseActions(
    options: Parameters<typeof useShowcaseActions>[0],
  ): {
    readonly result: ShowcaseActionTypes["ShowcaseTestHarness"]["result"];
    readonly unmount: () => void;
  } {
    return renderHook(
      () => {
        const returnValue = {
          actions: useShowcaseActions(options),
          location: useLocation(),
        };
        return returnValue;
      },
      { wrapper },
    );
  },
  setup = function setup(
    overrides: ShowcaseActionTypes["ShowcaseSetupOverrides"] = {},
  ): ShowcaseActionTypes["ShowcaseTestHarness"] {
    const nodes = overrides.nodes ?? buildNodes(),
      harness = buildShowcaseHarness(nodes, overrides),
      options = buildShowcaseOptions(() => harness, overrides),
      { result, unmount } = renderShowcaseActions(options);
    return {
      confirm: harness.confirm,
      dialogs: harness.dialogs,
      nodes,
      refreshShowcases: harness.refreshShowcases,
      result,
      toastShow: harness.toastShow,
      tree: harness.tree,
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
