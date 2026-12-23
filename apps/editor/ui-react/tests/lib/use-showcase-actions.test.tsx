import { type Location, MemoryRouter, useLocation } from "react-router-dom";
import { type Mock, describe, expect, test, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useShowcaseActions from "../../src/lib/use-showcase-actions";

const {
    api,
    CATEGORY_NODE_ID,
    CHILD_NOTE_NODE_ID,
    ROOT_NOTE_NODE_ID,
    UNKNOWN_NODE_ID,
    UNKNOWN_NOTE_ID,
  } = vi.hoisted(() => {
    const returnValue = {
      CATEGORY_NODE_ID: 5,
      CHILD_NOTE_NODE_ID: 3,
      ROOT_NOTE_NODE_ID: 4,
      UNKNOWN_NODE_ID: 999,
      UNKNOWN_NOTE_ID: 999,
      api: {
        createCatalogEntry: vi.fn(),
        createShowcaseNode: vi.fn(),
        deleteNode: vi.fn(),
        duplicateNode: vi.fn(),
        getShowcaseTree: vi.fn(),
        moveNode: vi.fn(),
        reorderNodes: vi.fn(),
        replaceCatalogEntryWithNote: vi.fn(),
        updateCatalogEntry: vi.fn(),
        updateNode: vi.fn(),
        updateNote: vi.fn(),
      },
    };
    return returnValue;
  }),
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
  isUndoAction = function isUndoAction(value: unknown): value is UndoAction {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "onClick" in value &&
      typeof value.onClick === "function"
    );
  };

vi.mock("../../src/lib/api", () => ({ default: api }));

interface ShowcaseSetupOverrides {
  readonly confirm?: () => Promise<boolean>;
  readonly dialogs?: Readonly<Record<string, unknown>>;
  readonly displayNode?: DomainTypes.ShowcaseNode;
  readonly nodes?: readonly DomainTypes.ShowcaseNode[];
  readonly urlDrillIds?: readonly number[];
}

interface ShowcaseActionsController {
  readonly handleAddCategory: (name: string) => Promise<void>;
  readonly handleAddGrouping: (name: string) => Promise<void>;
  readonly handleAddNotes: (
    noteIds: readonly number[],
    allNotes: readonly DomainTypes.Note[],
  ) => Promise<void>;
  readonly handleAddShells: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void>;
  readonly handleClearCover: (
    groupingNode: DomainTypes.ShowcaseNode,
  ) => Promise<void>;
  readonly handleDuplicateNode: (
    targetShowcaseId: number,
    parentId?: number,
  ) => Promise<void>;
  readonly handleEditShell: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void>;
  readonly handleMoveCategory: (
    node: DomainTypes.ShowcaseNode,
    direction: number,
  ) => Promise<void>;
  readonly handleMoveNode: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean>;
  readonly handleMoveOut: (node: DomainTypes.ShowcaseNode) => void;
  readonly handleOwnershipToggle: (
    note: DomainTypes.Note | undefined,
    isOwned: boolean,
    nodeId?: number,
  ) => void;
  readonly handleRemove: (node?: DomainTypes.ShowcaseNode) => Promise<void>;
  readonly handleReorder: (
    parentId: number | undefined,
    orderedIds: readonly number[],
  ) => Promise<void>;
  readonly handleReplaceNode: (noteIds: readonly number[]) => Promise<void>;
  readonly handleSetCover: (
    noteNode: DomainTypes.ShowcaseNode,
  ) => Promise<void>;
  readonly handleSiblingReplace: (sibling: DomainTypes.Note) => Promise<void>;
  readonly submitNameDialog: (trimmed: string) => Promise<void>;
}

interface ShowcaseActionResult {
  readonly current: {
    readonly actions: ShowcaseActionsController;
    readonly location: { readonly search: string };
  };
}

interface ShowcaseTreeHarness {
  readonly refreshCategoryPool: () => Promise<void>;
  readonly replaceServerNode: (updated: DomainTypes.ShowcaseNode) => void;
  readonly reportActionError: (error: unknown, fallback: string) => void;
  readonly setActionError: (message: string) => void;
  readonly setAnnouncement: (message: string) => void;
  readonly setNodes: (updater: unknown) => void;
}

interface ToastCallRecorder {
  readonly mock: {
    readonly calls: readonly (readonly unknown[])[];
  };
}

interface UndoAction {
  readonly onClick: () => void;
}

{
  type ShowcaseActionsDialogs = Parameters<
    typeof useShowcaseActions
  >[0]["dialogs"];

  const {
      makeCatalogEntry,
      makeCategory,
      makeNote,
      makeShowcase,
      makeShowcaseNode,
    } = fixturesModule,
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
      overrides: ShowcaseSetupOverrides,
      nodes: readonly DomainTypes.ShowcaseNode[],
    ): DomainTypes.ShowcaseNode | undefined {
      if (Object.hasOwn(overrides, "displayNode")) {
        return overrides.displayNode;
      }
      return nodes[1];
    },
    buildShowcaseHarness = function buildShowcaseHarness(
      nodes: readonly DomainTypes.ShowcaseNode[],
      overrides: ShowcaseSetupOverrides,
    ): {
      confirm: Mock<() => Promise<boolean>>;
      dialogs: ShowcaseActionsDialogs;
      displayNodeValue: DomainTypes.ShowcaseNode | undefined;
      refreshShowcases: Mock<() => Promise<void>>;
      section: HTMLElement;
      toastShow: Mock;
      tree: {
        categories: DomainTypes.Category[];
        nodes: readonly DomainTypes.ShowcaseNode[];
        nodesRef: { current: readonly DomainTypes.ShowcaseNode[] };
        placeCreated: Mock<() => Promise<void>>;
        refreshCategoryPool: Mock<() => Promise<void>>;
        replaceServerNode: Mock;
        reportActionError: Mock;
        setActionError: Mock;
        setAnnouncement: Mock;
        setNodes: Mock;
      };
    } {
      const toastShow = vi.fn(),
        tree = {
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
        dialogs: ShowcaseActionsDialogs = {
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
    setup = function setup(overrides: ShowcaseSetupOverrides = {}): {
      confirm: Mock<() => Promise<boolean>>;
      dialogs: ShowcaseActionsDialogs;
      nodes: readonly DomainTypes.ShowcaseNode[];
      refreshShowcases: Mock<() => Promise<void>>;
      result: {
        current: {
          actions: {
            handleAddCategory: (name: string) => Promise<void>;
            handleAddGrouping: (name: string) => Promise<void>;
            handleAddNotes: (
              noteIds: readonly number[],
              allNotes: readonly DomainTypes.Note[],
            ) => Promise<void>;
            handleAddShells: (
              entries: readonly DomainTypes.CatalogEntry[],
            ) => Promise<void>;
            handleClearCover: (
              groupingNode: DomainTypes.ShowcaseNode,
            ) => Promise<void>;
            handleDuplicateNode: (
              targetShowcaseId: number,
              parentId?: number,
            ) => Promise<void>;
            handleEditShell: (
              entries: readonly DomainTypes.CatalogEntry[],
            ) => Promise<void>;
            handleMoveCategory: (
              node: DomainTypes.ShowcaseNode,
              direction: number,
            ) => Promise<void>;
            handleMoveNode: (
              sourceId: number,
              parentId: number | undefined,
              position: number,
            ) => Promise<boolean>;
            handleMoveOut: (node: DomainTypes.ShowcaseNode) => void;
            handleOwnershipToggle: (
              note: DomainTypes.Note | undefined,
              isOwned: boolean,
              nodeId?: number,
            ) => void;
            handleRemove: (node?: DomainTypes.ShowcaseNode) => Promise<void>;
            handleReorder: (
              parentId: number | undefined,
              orderedIds: readonly number[],
            ) => Promise<void>;
            handleReplaceNode: (noteIds: readonly number[]) => Promise<void>;
            handleSetCover: (
              noteNode: DomainTypes.ShowcaseNode,
            ) => Promise<void>;
            handleSiblingReplace: (sibling: DomainTypes.Note) => Promise<void>;
            submitNameDialog: (trimmed: string) => Promise<void>;
          };
          location: Location;
        };
      };
      toastShow: Mock;
      tree: {
        categories: DomainTypes.Category[];
        nodes: readonly DomainTypes.ShowcaseNode[];
        nodesRef: { current: readonly DomainTypes.ShowcaseNode[] };
        placeCreated: Mock<() => Promise<void>>;
        refreshCategoryPool: Mock<() => Promise<void>>;
        replaceServerNode: Mock;
        reportActionError: Mock;
        setActionError: Mock;
        setAnnouncement: Mock;
        setNodes: Mock;
      };
      unmount: () => void;
    } {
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
    assertCategoryMoveRefused = async function assertCategoryMoveRefused(
      result: ShowcaseActionResult,
      tree: ShowcaseTreeHarness,
      toastShow: ToastCallRecorder,
    ): Promise<void> {
      const [category, grouping] = buildNodes();

      await expect(
        result.current.actions.handleMoveNode(UNKNOWN_NODE_ID, undefined, 0),
      ).resolves.toBe(false);
      await expect(
        result.current.actions.handleMoveNode(category.id, grouping.id, 0),
      ).resolves.toBe(false);
      expect(tree.setActionError).toHaveBeenLastCalledWith(
        "A category placement stays at the top level.",
      );
      expect(tree.setAnnouncement).toHaveBeenLastCalledWith(
        "Move refused. A category placement stays at the top level.",
      );
      expect(toastShow).toHaveBeenCalledWith(
        "A category placement stays at the top level.",
        "danger",
      );
    },
    exerciseGroupingMoveOut = function exerciseGroupingMoveOut(): void {
      const underCategory = makeShowcaseNode({
          id: 8,
          node_type: "note",
          note: note31,
          note_id: 31,
        }),
        category = makeShowcaseNode({
          children: [underCategory],
          id: 5,
          name: "Romania",
          node_type: "category",
        }),
        grouping = makeShowcaseNode({
          children: [
            makeShowcaseNode({
              id: 3,
              node_type: "note",
              note: note30,
              note_id: 30,
            }),
          ],
          id: 2,
          name: "Group",
          node_type: "grouping",
        }),
        rootNote = makeShowcaseNode({
          id: 4,
          node_type: "note",
          note: note31,
          note_id: 31,
        }),
        { result } = setup({ nodes: [category, grouping, rootNote] }),
        [groupingChild] = grouping.children;
      act(() => {
        result.current.actions.handleMoveOut(rootNote);
        result.current.actions.handleMoveOut(underCategory);
        result.current.actions.handleMoveOut(groupingChild);
      });
    },
    assertAddRequiresTarget =
      async function assertAddRequiresTarget(): Promise<void> {
        const notes = [note30, note31],
          noTarget = setup({ dialogs: { addTarget: undefined } });

        await expect(
          noTarget.result.current.actions.handleAddNotes([note30.id], notes),
        ).rejects.toThrow("Notes need a category or grouping.");
        await expect(
          noTarget.result.current.actions.handleAddShells([makeCatalogEntry()]),
        ).rejects.toThrow("A placeholder needs a category or grouping.");
        await expect(
          noTarget.result.current.actions.handleAddGrouping("Group"),
        ).rejects.toThrow("A grouping needs a category or grouping.");

        noTarget.unmount();
      },
    assertFailedAddReports = async function assertFailedAddReports(
      result: ShowcaseActionResult,
      tree: ShowcaseTreeHarness,
    ): Promise<void> {
      const notes = [note30, note31];
      await act(async () => {
        await result.current.actions.handleAddNotes([UNKNOWN_NOTE_ID], notes);
      });

      expect(api.createShowcaseNode).not.toHaveBeenCalled();

      api.createShowcaseNode.mockRejectedValueOnce(new Error("add failed"));

      await expect(
        result.current.actions.handleAddNotes([note30.id], notes),
      ).rejects.toThrow("add failed");
      expect(tree.reportActionError).toHaveBeenCalledWith(
        expect.any(Error),
        "Could not add the notes.",
      );

      api.createCatalogEntry.mockRejectedValueOnce(new Error("shell failed"));

      await expect(
        result.current.actions.handleAddShells([makeCatalogEntry()]),
      ).rejects.toThrow("shell failed");
      expect(tree.reportActionError).toHaveBeenCalledWith(
        expect.any(Error),
        "Could not add the placeholders.",
      );
    },
    runEmptyRemoveAndDecline = async function runEmptyRemoveAndDecline(
      result: ShowcaseActionResult,
      node: DomainTypes.ShowcaseNode,
    ): Promise<void> {
      await act(async () => {
        await result.current.actions.handleRemove();
      });
      const declined = setup({
        confirm: async () => {
          await Promise.resolve();
          return false;
        },
      });
      await act(async () => {
        await declined.result.current.actions.handleRemove(node);
      });

      expect(api.deleteNode).not.toHaveBeenCalled();

      declined.unmount();
    },
    runSuccessfulDrilledRemove = async function runSuccessfulDrilledRemove(
      result: ShowcaseActionResult,
      dialogs: ShowcaseActionsDialogs,
      node: DomainTypes.ShowcaseNode,
    ): Promise<void> {
      api.deleteNode.mockResolvedValueOnce({ node });
      await act(async () => {
        await result.current.actions.handleRemove(node);
      });

      expect(result.current.location.search).toBe("");

      Reflect.set(dialogs, "nameDialog", undefined);
      const drilled = setup({
        nodes: buildNodes(),
        urlDrillIds: [node.id],
      });
      api.deleteNode.mockResolvedValueOnce({ node });
      await act(async () => {
        await drilled.result.current.actions.handleRemove(node);
      });

      expect(api.deleteNode).toHaveBeenCalledWith(node.id);
    },
    runCoverWithoutDisplayNode =
      async function runCoverWithoutDisplayNode(): Promise<void> {
        const none = setup({ displayNode: undefined });
        await act(async () => {
          await none.result.current.actions.handleSetCover(buildNodes()[2]);
        });

        expect(api.updateNode).not.toHaveBeenCalled();

        none.unmount();
      },
    assertCoverAndClearFailures = async function assertCoverAndClearFailures(
      result: ShowcaseActionResult,
      tree: ShowcaseTreeHarness,
    ): Promise<void> {
      api.updateNode.mockRejectedValueOnce(new Error("cover failed"));
      await act(async () => {
        await result.current.actions.handleSetCover(buildNodes()[2]);
      });

      expect(tree.reportActionError).toHaveBeenLastCalledWith(
        expect.any(Error),
        "Could not set the cover.",
      );

      api.updateNode.mockRejectedValueOnce(new Error("clear failed"));
      await act(async () => {
        await result.current.actions.handleClearCover(buildNodes()[1]);
      });

      expect(tree.reportActionError).toHaveBeenLastCalledWith(
        expect.any(Error),
        "Could not clear the cover.",
      );

      await act(async () => {
        await result.current.actions.handleEditShell([makeCatalogEntry()]);
      });
    },
    assertFailedShellEdit =
      async function assertFailedShellEdit(): Promise<void> {
        const editing = setup({ dialogs: { editShellId: 3 } });
        api.updateCatalogEntry.mockRejectedValueOnce(new Error("save failed"));

        await expect(
          editing.result.current.actions.handleEditShell([makeCatalogEntry()]),
        ).rejects.toThrow("save failed");
        expect(editing.tree.reportActionError).toHaveBeenCalledWith(
          expect.any(Error),
          "Could not save the placeholder.",
        );
      },
    assertUnconvertedReplaceRefetches =
      async function assertUnconvertedReplaceRefetches(): Promise<void> {
        const { result, tree, toastShow } = setup({
            dialogs: { replaceNodeId: 3 },
          }),
          wrong = makeShowcaseNode({
            entry: makeCatalogEntry(),
            id: 3,
            node_type: "catalog_entry",
          }),
          correct = makeShowcaseNode({
            id: 3,
            node_type: "note",
            note: note31,
            note_id: 31,
          });
        api.updateNode.mockResolvedValueOnce({ node: wrong });
        api.getShowcaseTree.mockResolvedValueOnce({
          nodes: [correct],
          showcase_id: 1,
        });
        await act(async () => {
          await result.current.actions.handleReplaceNode([note31.id]);
        });

        expect(api.getShowcaseTree).toHaveBeenCalledWith(1);
        expect(tree.setNodes).toHaveBeenCalledWith([correct]);
        expect(tree.replaceServerNode).toHaveBeenCalledWith(correct);
        expect(toastShow).toHaveBeenCalledWith("Note replaced.", "success");
      },
    setupAndRunSiblingReplace =
      async function setupAndRunSiblingReplace(): Promise<{
        dialogs: ShowcaseActionsDialogs;
        toastShow: Mock;
      }> {
        const { dialogs, result, toastShow } = setup({
            dialogs: { siblingTrayNodeId: 3 },
          }),
          replaced = makeShowcaseNode({
            id: 3,
            node_type: "note",
            note: note31,
            note_id: 31,
          });
        api.updateNode.mockResolvedValueOnce({ node: replaced });
        await act(async () => {
          await result.current.actions.handleSiblingReplace(note31);
        });
        return { dialogs, toastShow };
      },
    findSiblingUndo = function findSiblingUndo(
      toastShow: ToastCallRecorder,
    ): UndoAction {
      const toastCall = toastShow.mock.calls.find(
          ([, kind]) => kind === "success",
        ),
        undo = toastCall?.[2];

      expect(toastCall?.[0]).toContain("Replaced");

      if (isUndoAction(undo)) {
        return undo;
      }
      throw new Error("Expected a toast undo action.");
    };

  describe("useShowcaseActions categories and reorder", () => {
    test("validates category names", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result } = setup();

        await expect(
          result.current.actions.handleAddCategory("  "),
        ).rejects.toThrow("Category name is required.");
        await expect(
          result.current.actions.handleAddCategory("romania"),
        ).rejects.toThrow("This category is already in the showcase.");
      });
    });

    test("adds a category and refreshes the showcase", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result, tree, refreshShowcases } = setup();

        api.createShowcaseNode.mockResolvedValueOnce({
          node: makeShowcaseNode({ id: 9, name: "New", node_type: "category" }),
        });
        await act(async () => {
          await result.current.actions.handleAddCategory("New");
        });

        expect(api.createShowcaseNode).toHaveBeenCalledWith(1, {
          name: "New",
          type: "category",
        });
        expect(tree.setNodes).toHaveBeenCalled();
        expect(tree.refreshCategoryPool).toHaveBeenCalled();
        expect(refreshShowcases).toHaveBeenCalled();
      });
    });

    test("reports a reorder failure and restores the previous tree", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result, tree, nodes } = setup();
        api.reorderNodes.mockRejectedValueOnce(new Error("boom"));

        await act(async () => {
          await result.current.actions.handleReorder(undefined, [
            ROOT_NOTE_NODE_ID,
            2,
            CATEGORY_NODE_ID,
          ]);
        });

        expect(tree.setNodes).toHaveBeenCalledWith(nodes);
        expect(tree.reportActionError).toHaveBeenCalledWith(
          expect.any(Error),
          "Could not reorder the items.",
        );
      });
    });

    test("rejects out-of-range category reorders", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result } = setup();

        await act(async () => {
          await result.current.actions.handleMoveCategory(buildNodes()[0], -1);
          await result.current.actions.handleMoveCategory(
            makeShowcaseNode({ id: 999 }),
            1,
          );
        });

        expect(api.reorderNodes).not.toHaveBeenCalled();
      });
    });
  });

  describe("useShowcaseActions moves and adds", () => {
    test("validates category move placements and reports the refusal", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result, tree, toastShow } = setup();

        await assertCategoryMoveRefused(result, tree, toastShow);
      });
    });

    test("rejects moves to missing levels and invalid parents", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result, tree } = setup(),
          nodes = buildNodes(),
          [note] = nodes.slice(2);

        await expect(
          result.current.actions.handleMoveNode(note.id, undefined, 0),
        ).resolves.toBe(false);
        expect(tree.setActionError).toHaveBeenLastCalledWith(
          "That card needs a category or grouping.",
        );
        await expect(
          result.current.actions.handleMoveNode(note.id, CHILD_NOTE_NODE_ID, 0),
        ).resolves.toBe(false);
        expect(tree.setActionError).toHaveBeenLastCalledWith(
          "That level can't hold items.",
        );
      });
    });

    test("rejects moving a grouping inside itself", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result, tree } = setup(),
          nodes = buildNodes(),
          [, grouping] = nodes;

        await expect(
          result.current.actions.handleMoveNode(grouping.id, grouping.id, 0),
        ).resolves.toBe(false);
        expect(tree.setActionError).toHaveBeenLastCalledWith(
          "A grouping can't move inside itself.",
        );
        expect(api.moveNode).not.toHaveBeenCalled();
      });
    });

    test("reports a failed node move and restores the tree", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result, tree, nodes } = setup();
        api.moveNode.mockRejectedValueOnce(new Error("move failed"));

        await act(async () => {
          await result.current.actions.handleMoveNode(ROOT_NOTE_NODE_ID, 2, 0);
        });

        expect(tree.setNodes).toHaveBeenCalledWith(nodes);
        expect(tree.reportActionError).toHaveBeenCalledWith(
          expect.any(Error),
          "Could not move the item.",
        );
      });
    });

    test("steps out of groupings only when a destination level exists", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, () => {
        exerciseGroupingMoveOut();

        expect(api.moveNode).not.toHaveBeenCalled();
      });
    });

    test("validates add targets and reports failed adds", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await assertAddRequiresTarget();

        const { result, tree } = setup();

        await assertFailedAddReports(result, tree);
      });
    });
  });

  describe("useShowcaseActions dialogs and removal", () => {
    test("submits name dialogs only for real changes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result, dialogs } = setup();
        await act(async () => {
          await result.current.actions.submitNameDialog("New");
        });

        Reflect.set(dialogs, "nameDialog", {
          kind: "rename",
          node: makeShowcaseNode({
            id: 999,
            name: "Gone",
            node_type: "grouping",
          }),
        });
        await act(async () => {
          await result.current.actions.submitNameDialog("New");
        });

        Reflect.set(dialogs, "nameDialog", {
          kind: "rename",
          node: buildNodes()[1],
        });
        await act(async () => {
          await result.current.actions.submitNameDialog("Group");
        });

        expect(api.updateNode).not.toHaveBeenCalled();
      });
    });

    test("duplicates only existing source nodes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result } = setup();

        await expect(
          result.current.actions.handleDuplicateNode(2),
        ).rejects.toThrow("This item is no longer on the canvas.");
      });
    });

    test("removes nodes only after confirmation and navigates off drilled paths", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result, dialogs, tree } = setup(),
          [node] = buildNodes()[1].children;

        await runEmptyRemoveAndDecline(result, node);
        await runSuccessfulDrilledRemove(result, dialogs, node);

        api.deleteNode.mockRejectedValueOnce(new Error("remove failed"));
        await act(async () => {
          await result.current.actions.handleRemove(node);
        });

        expect(tree.reportActionError).toHaveBeenCalledWith(
          expect.any(Error),
          "Could not remove the item.",
        );
      });
    });

    test("covers, clears, and edits shells report failures", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await runCoverWithoutDisplayNode();

        const { result, tree } = setup();

        await assertCoverAndClearFailures(result, tree);
        await assertFailedShellEdit();
      });
    });
  });

  describe("useShowcaseActions note ownership and replacement", () => {
    test("rolls back ownership and shows the API error", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result, tree, toastShow } = setup();
        api.updateNote.mockRejectedValueOnce(new Error("owned failed"));

        await act(async () => {
          result.current.actions.handleOwnershipToggle(
            note30,
            false,
            CHILD_NOTE_NODE_ID,
          );
          await Promise.resolve();
        });

        expect(tree.setNodes).toHaveBeenCalled();
        expect(toastShow).toHaveBeenCalledWith("owned failed", "danger");
      });
    });

    test("replace requires a target and a note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { result } = setup();
        await act(async () => {
          await result.current.actions.handleReplaceNode([note31.id]);
        });

        {
          const withTarget = setup({ dialogs: { replaceNodeId: 3 } });
          await act(async () => {
            await withTarget.result.current.actions.handleReplaceNode([]);
          });
        }

        expect(api.updateNode).not.toHaveBeenCalled();
      });
    });

    test("replace refetches the tree when the write does not convert the node", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await assertUnconvertedReplaceRefetches();
      });
    });

    test("sibling replace ignores missing targets and reports write failures", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const none = setup();
        await act(async () => {
          await none.result.current.actions.handleSiblingReplace(note31);
        });

        expect(api.updateNode).not.toHaveBeenCalled();

        none.unmount();

        {
          const failing = setup({ dialogs: { siblingTrayNodeId: 3 } });
          api.updateNode.mockRejectedValueOnce(new Error("swap failed"));
          await act(async () => {
            await failing.result.current.actions.handleSiblingReplace(note31);
          });

          expect(failing.tree.reportActionError).toHaveBeenCalledWith(
            expect.any(Error),
            "Could not replace the note.",
          );
        }
      });
    });

    test("sibling replace offers undo and reports a failed undo", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const { dialogs, toastShow } = await setupAndRunSiblingReplace();

        expect(dialogs.setSiblingTrayNodeId).toHaveBeenCalledWith(undefined);

        {
          const undo = findSiblingUndo(toastShow);

          api.updateNode.mockRejectedValueOnce(new Error("undo failed"));
          await act(async () => {
            undo.onClick();
            await Promise.resolve();
          });
        }

        expect(toastShow).toHaveBeenCalledWith("undo failed", "danger");
      });
    });
  });
}
