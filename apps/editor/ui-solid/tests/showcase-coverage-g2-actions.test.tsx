/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/explicit-function-return-type, typescript/no-unsafe-type-assertion, typescript/strict-void-return, unicorn/consistent-function-scoping, unicorn/no-null, unicorn/no-useless-undefined, vitest/no-conditional-in-test, vitest/padding-around-all -- Focused coverage cases share one mocked API module and drive action modules directly. */
import { describe, expect, test, vi } from "vitest";
import MemoryRouter from "./support/memory-router";
import fixturesModule from "./support/fixtures";
import { renderHook, waitFor } from "./support/solid-testing-library";
import useShowcaseActionsModel from "../src/lib/showcase-actions-model";
import createShowcaseAddsActions from "../src/lib/showcase-action-adds";
import createShowcaseCategoryActions from "../src/lib/showcase-action-categories";
import createShowcaseMoveActions from "../src/lib/showcase-action-moves";
import createShowcaseNoteActions from "../src/lib/showcase-action-notes";
import createShowcaseOwnershipActions from "../src/lib/showcase-action-ownership";
import showcaseActionHelpersModule from "../src/lib/showcase-action-helpers";
import useShowcaseTree from "../src/lib/use-showcase-tree";
import useShowcaseTreeActions from "../src/lib/use-showcase-tree-actions";

const apiMocks = vi.hoisted(() => {
  return {
    createCatalogEntry: vi.fn(),
    createShowcaseNode: vi.fn(),
    deleteCategory: vi.fn(),
    deleteNode: vi.fn(),
    duplicateNode: vi.fn(),
    getCategories: vi.fn(),
    getShowcaseTree: vi.fn(),
    moveNode: vi.fn(),
    reorderNodes: vi.fn(),
    replaceCatalogEntryWithNote: vi.fn(),
    updateCatalogEntry: vi.fn(),
    updateNode: vi.fn(),
    updateNote: vi.fn(),
  };
});

vi.mock("../src/lib/api", () => ({ default: apiMocks }));

const { makeCatalogEntry, makeCategory, makeNote, makeShowcaseNode } =
    fixturesModule,
  { getShowcaseTreeOrUndefined } = showcaseActionHelpersModule,
  CATEGORY_ID = 10,
  NOTE_NODE_ID = 2,
  category = function category(
    id: number,
  ): ReturnType<typeof makeShowcaseNode> {
    return makeShowcaseNode({
      category_id: 1,
      children: [],
      id,
      name: "Romania",
      node_type: "category",
    });
  },
  noteNode = function noteNode(
    id: number,
    noteId: number,
  ): ReturnType<typeof makeShowcaseNode> {
    return makeShowcaseNode({
      children: [],
      id,
      node_type: "note",
      note_id: noteId,
    });
  },
  makeAddsContext = function makeAddsContext(): Parameters<
    typeof createShowcaseAddsActions
  >[0] {
    return {
      addTarget: {
        afterId: undefined,
        mode: "notes",
        parent: category(CATEGORY_ID),
      },
      placeCreated: vi.fn<() => Promise<void>>().mockResolvedValue(),
      reportActionError: vi.fn(),
      setActionError: vi.fn(),
      showcaseId: 1,
    };
  },
  makeCategoryContext = function makeCategoryContext(): Parameters<
    typeof createShowcaseCategoryActions
  >[0] {
    return {
      categories: [makeCategory({ id: 1, name: "Romania" })],
      nameDialog: undefined,
      nodes: [category(CATEGORY_ID)],
      nodesRef: { current: [category(CATEGORY_ID)] },
      refreshCategoryPool: vi.fn<() => Promise<void>>().mockResolvedValue(),
      refreshShowcasesQuietly: vi.fn<() => Promise<void>>().mockResolvedValue(),
      replaceServerNode: vi.fn(),
      reportActionError: vi.fn(),
      setActionError: vi.fn(),
      setNodes: vi.fn(),
      showcaseId: 1,
    };
  },
  makeNotesContext = function makeNotesContext(): Parameters<
    typeof createShowcaseNoteActions
  >[0] {
    const nodes = [noteNode(NOTE_NODE_ID, 1)];

    return {
      nodesRef: { current: nodes },
      refreshShowcasesQuietly: vi.fn<() => Promise<void>>().mockResolvedValue(),
      replaceNodeId: NOTE_NODE_ID,
      replaceServerNode: vi.fn(),
      reportActionError: vi.fn(),
      setActionError: vi.fn(),
      setNodes: vi.fn(),
      setReplaceNodeId: vi.fn(),
      setSiblingTrayNodeId: vi.fn(),
      showcaseId: 1,
      siblingTrayNodeId: undefined,
      toastHost: undefined,
    };
  },
  makeMoveContext = function makeMoveContext(): Parameters<
    typeof createShowcaseMoveActions
  >[0] {
    return {
      nodesRef: { current: [category(1), noteNode(NOTE_NODE_ID, 1)] },
      reportActionError: vi.fn(),
      sectionRef: { current: null },
      setActionError: vi.fn(),
      setAnnouncement: vi.fn(),
      setNodes: vi.fn(),
      toastHost: undefined,
    };
  };

describe("showcase action additions reject malformed responses", () => {
  test("rejects a non-list notes response", async () => {
    expect.hasAssertions();

    const context = makeAddsContext(),
      actions = createShowcaseAddsActions(context);

    apiMocks.createShowcaseNode.mockResolvedValueOnce({
      node: noteNode(3, 9),
    });

    await expect(
      actions.handleAddNotes([1], [makeNote({ id: 1 })]),
    ).rejects.toThrow("The notes response was not a node list.");
    expect(context.placeCreated).not.toHaveBeenCalled();
    expect(context.reportActionError).toHaveBeenCalledWith(
      expect.any(Error),
      "Could not add the notes.",
    );
  });

  test("rejects a non-node placeholder response", async () => {
    expect.hasAssertions();

    const context = makeAddsContext(),
      actions = createShowcaseAddsActions(context);

    apiMocks.createCatalogEntry.mockResolvedValueOnce({ nodes: [] });

    await expect(
      actions.handleAddShells([makeCatalogEntry({ catalog_number: "1" })]),
    ).rejects.toThrow("The placeholder response was not a node.");
    expect(context.reportActionError).toHaveBeenCalledWith(
      expect.any(Error),
      "Could not add the placeholders.",
    );
  });

  test("rejects a non-node grouping response", async () => {
    expect.hasAssertions();

    const context = makeAddsContext(),
      actions = createShowcaseAddsActions(context);

    apiMocks.createShowcaseNode.mockResolvedValueOnce({ nodes: [] });

    await expect(actions.handleAddGrouping("New grouping")).rejects.toThrow(
      "The grouping response was not a node.",
    );
  });
});

describe("showcase category additions reject malformed responses", () => {
  test("rejects a category response without a node", async () => {
    expect.hasAssertions();

    const context = makeCategoryContext(),
      actions = createShowcaseCategoryActions(context);

    apiMocks.createShowcaseNode.mockResolvedValueOnce({ nodes: [] });

    await expect(actions.handleAddCategory("France")).rejects.toThrow(
      "The category response was not a node.",
    );
  });
});

describe("showcase note replacements", () => {
  test("treats a failing tree reload as a failed replacement", async () => {
    expect.hasAssertions();

    const context = makeNotesContext(),
      actions = createShowcaseNoteActions(context);

    apiMocks.updateNode.mockResolvedValueOnce({
      node: noteNode(NOTE_NODE_ID, 99),
    });
    apiMocks.getShowcaseTree.mockRejectedValueOnce(new Error("offline"));

    await expect(actions.handleReplaceNode([5])).rejects.toThrow(
      "The note was not replaced.",
    );
    await expect(getShowcaseTreeOrUndefined(1)).resolves.toBeUndefined();
    expect(context.reportActionError).toHaveBeenCalledWith(
      expect.any(Error),
      "Could not replace the note.",
    );
  });
});

describe("showcase node moves", () => {
  test("moves a category at the top level", async () => {
    expect.hasAssertions();

    const context = makeMoveContext(),
      actions = createShowcaseMoveActions(context);

    apiMocks.moveNode.mockResolvedValueOnce(undefined);

    await expect(actions.handleMoveNode(1, undefined, 0)).resolves.toBe(true);
    expect(context.setNodes).toHaveBeenCalled();
    expect(context.setActionError).toHaveBeenCalledWith("");
  });
});

describe("showcase tree actions", () => {
  test("reorders created nodes after a specified sibling", async () => {
    expect.hasAssertions();

    const setNodes = vi.fn(),
      setActionError = vi.fn(),
      actions = useShowcaseTreeActions({
        nodesReference: { current: [category(1)] },
        refreshShowcases: undefined,
        setActionError,
        setCategories: vi.fn(),
        setNodes,
        showcaseId: 1,
        toastHost: undefined,
      });

    apiMocks.reorderNodes.mockResolvedValueOnce(undefined);

    await actions.placeCreated(1, 1, [noteNode(3, 9)]);

    expect(apiMocks.reorderNodes).toHaveBeenCalledWith(1, 1, [3]);
    expect(setNodes).toHaveBeenCalled();
    expect(setActionError).not.toHaveBeenCalled();
  });
});

describe("showcase tree load state", () => {
  test("exposes the initial load attempt", async () => {
    expect.hasAssertions();

    apiMocks.getShowcaseTree.mockResolvedValueOnce({
      nodes: [],
      showcase: { id: 1, name: "One" },
    });
    apiMocks.getCategories.mockResolvedValueOnce({ categories: [] });

    const { result } = renderHook(() =>
      useShowcaseTree({ showcaseId: 1, toastHost: undefined }),
    );

    expect(result.current.loadAttempt).toBe(0);
    expect(result.current.loading).toBe(true);
    await Promise.resolve();
  });
});

describe("showcase actions model option getters", () => {
  test("reads card filter and loading while setting up ownership focus", () => {
    expect.hasAssertions();

    const nodes = [category(CATEGORY_ID)],
      options: Parameters<typeof useShowcaseActionsModel>[0] = {
        cardFilter: "owned",
        confirm: vi.fn<() => Promise<boolean>>().mockResolvedValue(true),
        dialogs: {
          addTarget: undefined,
          duplicateSourceId: undefined,
          editShellId: undefined,
          nameDialog: undefined,
          replaceNodeId: undefined,
          setReplaceNodeId: vi.fn(),
          setSiblingTrayNodeId: vi.fn(),
          siblingTrayNodeId: undefined,
        },
        displayNode: undefined,
        loading: false,
        refreshShowcases: undefined,
        sectionRef: { current: null },
        showcaseId: 1,
        showcases: [],
        toastHost: undefined,
        tree: {
          categories: [],
          nodes,
          nodesRef: { current: nodes },
          placeCreated: vi.fn<() => Promise<void>>().mockResolvedValue(),
          refreshCategoryPool: vi.fn<() => Promise<void>>().mockResolvedValue(),
          replaceServerNode: vi.fn(),
          reportActionError: vi.fn(),
          setActionError: vi.fn(),
          setAnnouncement: vi.fn(),
          setNodes: vi.fn(),
        },
        urlDrillIds: [],
      },
      wrapper = function wrapper(properties: {
        readonly children: ReadonlyContent;
      }) {
        return (
          <MemoryRouter initialEntries={["/showcases/1"]}>
            {properties.children}
          </MemoryRouter>
        );
      },
      { result } = renderHook(() => useShowcaseActionsModel(options), {
        wrapper,
      });

    expect(result.current.handleMoveCategory).toBeTypeOf("function");
    expect(result.current.handleRemove).toBeTypeOf("function");
  });
});

describe("showcase ownership restore", () => {
  test("restores the previous owned flag and reports the failure", async () => {
    expect.hasAssertions();

    const note = makeNote({
        catalog_number: "17",
        collection_id: 1,
        id: 9,
        owned: true,
      }),
      node = makeShowcaseNode({
        children: [],
        id: 2,
        node_type: "note",
        note,
        note_id: 9,
      }),
      currentNodes = [node],
      toastShow = vi.fn<() => void>(),
      setNodes = vi.fn((update: unknown) => {
        if (typeof update === "function") {
          return (update as (current: readonly (typeof node)[]) => unknown)(
            currentNodes,
          );
        }
        return update;
      }),
      context = {
        nodes: currentNodes,
        refreshShowcasesQuietly: vi
          .fn<() => Promise<void>>()
          .mockResolvedValue(),
        setNodes,
        toastHost: { show: toastShow },
      } as unknown as Parameters<typeof createShowcaseOwnershipActions>[0],
      actions = createShowcaseOwnershipActions(context);
    const focusTargets: unknown[] = [];

    apiMocks.updateNote.mockRejectedValueOnce(new Error("ownership failed"));
    actions.applyOwnershipToggle({
      isOwned: false,
      nodeId: 2,
      note,
      setFocus: (target): void => {
        focusTargets.push(target);
      },
    });

    await waitFor(() => {
      expect(toastShow).toHaveBeenCalledWith("ownership failed", "danger");
    });
    expect(setNodes).toHaveBeenCalledTimes(2);
    expect(focusTargets).toStrictEqual([{ nodeId: 2, role: "ownership" }]);
  });
});
