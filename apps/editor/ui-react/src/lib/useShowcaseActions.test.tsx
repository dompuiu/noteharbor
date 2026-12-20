import type { ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  makeCatalogEntry,
  makeCategory,
  makeNote,
  makeShowcase,
  makeShowcaseNode,
} from "../test/fixtures";
import type { ShowcaseNode } from "../types/domain";

const {
  api,
  CATEGORY_NODE_ID,
  CHILD_NOTE_NODE_ID,
  ROOT_NOTE_NODE_ID,
  UNKNOWN_NODE_ID,
  UNKNOWN_NOTE_ID,
} = vi.hoisted(() => ({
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
}));

vi.mock("./api", () => api);

import { useShowcaseActions } from "./useShowcaseActions";

{
  const note30 = makeNote({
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
    });

  let buildNodes = function buildNodes(): ShowcaseNode[] {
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
    setup = function setup(
      overrides: {
        nodes?: ShowcaseNode[];
        dialogs?: Record<string, unknown>;
        displayNode?: ShowcaseNode;
        urlDrillIds?: number[];
        confirm?: () => Promise<boolean>;
      } = {},
    ) {
      const nodes = overrides.nodes ?? buildNodes();
      {
        const toastShow = vi.fn();
        {
          const tree = {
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
          };
          {
            const dialogs: Record<string, unknown> = {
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
            {
              const refreshShowcases = vi.fn(async () => {});
              {
                const confirm = vi.fn(overrides.confirm ?? (async () => true));
                {
                  const section = document.createElement("section");
                  {
                    let options, displayNodeValue;

                    if (Object.hasOwn(overrides, "displayNode")) {
                      displayNodeValue = overrides.displayNode;
                    } else {
                      displayNodeValue = nodes[1];
                    }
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
                    };
                    {
                      const wrapper = ({
                        children,
                      }: {
                        children: ReactNode;
                      }) => (
                        <MemoryRouter initialEntries={["/showcases/1"]}>
                          {children}
                        </MemoryRouter>
                      );
                      {
                        const { result, unmount } = renderHook(
                          () => ({
                            actions: useShowcaseActions(options as never),
                            location: useLocation(),
                          }),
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
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("useShowcaseActions categories and reorder", () => {
    test("validates and adds categories", async () => {
      expect.hasAssertions();

      const { result, tree, refreshShowcases } = setup();

      await expect(
        result.current.actions.handleAddCategory("  "),
      ).rejects.toThrow("Category name is required.");
      await expect(
        result.current.actions.handleAddCategory("romania"),
      ).rejects.toThrow("This category is already in the showcase.");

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

    test("reports a reorder failure and restores the previous tree", async () => {
      expect.hasAssertions();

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

    test("rejects out-of-range category reorders", async () => {
      expect.hasAssertions();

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

  describe("useShowcaseActions moves and adds", () => {
    test("validates move placements and reports the refusal", async () => {
      expect.hasAssertions();

      const { result, tree, toastShow } = setup();
      {
        const [category, grouping, note] = buildNodes();

        await expect(
          result.current.actions.handleMoveNode(UNKNOWN_NODE_ID, undefined, 0),
        ).resolves.toBe(false);

        expect(
          await result.current.actions.handleMoveNode(
            category.id,
            grouping.id,
            0,
          ),
        ).toBe(false);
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

        expect(
          await result.current.actions.handleMoveNode(note.id, undefined, 0),
        ).toBe(false);
        expect(tree.setActionError).toHaveBeenLastCalledWith(
          "That card needs a category or grouping.",
        );

        expect(
          await result.current.actions.handleMoveNode(
            note.id,
            CHILD_NOTE_NODE_ID,
            0,
          ),
        ).toBe(false);
        expect(tree.setActionError).toHaveBeenLastCalledWith(
          "That level can't hold items.",
        );

        expect(
          await result.current.actions.handleMoveNode(
            grouping.id,
            grouping.id,
            0,
          ),
        ).toBe(false);
      }

      expect(tree.setActionError).toHaveBeenLastCalledWith(
        "A grouping can't move inside itself.",
      );
      expect(api.moveNode).not.toHaveBeenCalled();
    });

    test("reports a failed node move and restores the tree", async () => {
      expect.hasAssertions();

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

    test("steps out of groupings only when a destination level exists", async () => {
      expect.hasAssertions();

      const underCategory = makeShowcaseNode({
        id: 8,
        node_type: "note",
        note: note31,
        note_id: 31,
      });
      {
        const category = makeShowcaseNode({
          children: [underCategory],
          id: 5,
          name: "Romania",
          node_type: "category",
        });
        {
          const grouping = makeShowcaseNode({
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
          });
          {
            const rootNote = makeShowcaseNode({
              id: 4,
              node_type: "note",
              note: note31,
              note_id: 31,
            });
            {
              const { result } = setup({
                nodes: [category, grouping, rootNote],
              });

              act(() => {
                result.current.actions.handleMoveOut(rootNote);
                result.current.actions.handleMoveOut(underCategory);
                result.current.actions.handleMoveOut(grouping.children[0]);
              });
            }
          }
        }
      }

      expect(api.moveNode).not.toHaveBeenCalled();
    });

    test("validates add targets and reports failed adds", async () => {
      expect.hasAssertions();

      const notes = [note30, note31];
      {
        const noTarget = setup({ dialogs: { addTarget: undefined } });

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
      }

      {
        const { result, tree } = setup();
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
      }
    });
  });

  describe("useShowcaseActions dialogs and removal", () => {
    test("submits name dialogs only for real changes", async () => {
      expect.hasAssertions();

      const { result, dialogs } = setup();
      await act(async () => {
        await result.current.actions.submitNameDialog("New");
      });

      dialogs.nameDialog = {
        kind: "rename",
        node: makeShowcaseNode({
          id: 999,
          name: "Gone",
          node_type: "grouping",
        }),
      };
      await act(async () => {
        await result.current.actions.submitNameDialog("New");
      });

      dialogs.nameDialog = {
        kind: "rename",
        node: buildNodes()[1],
      };
      await act(async () => {
        await result.current.actions.submitNameDialog("Group");
      });

      expect(api.updateNode).not.toHaveBeenCalled();
    });

    test("duplicates only existing source nodes", async () => {
      expect.hasAssertions();

      const { result } = setup();

      await expect(
        result.current.actions.handleDuplicateNode(2),
      ).rejects.toThrow("This item is no longer on the canvas.");
    });

    test("removes nodes only after confirmation and navigates off drilled paths", async () => {
      expect.hasAssertions();

      const { result, dialogs, tree } = setup();

      await act(async () => {
        await result.current.actions.handleRemove(undefined);
      });

      {
        const node = buildNodes()[1].children[0];
        {
          const declined = setup({ confirm: async () => false });
          await act(async () => {
            await declined.result.current.actions.handleRemove(node);
          });

          expect(api.deleteNode).not.toHaveBeenCalled();

          declined.unmount();
        }

        api.deleteNode.mockResolvedValueOnce({ node });
        await act(async () => {
          await result.current.actions.handleRemove(node);
        });

        expect(result.current.location.search).toBe("");

        dialogs.nameDialog = undefined;
        {
          const drilled = setup({
            nodes: buildNodes(),
            urlDrillIds: [node.id],
          });
          api.deleteNode.mockResolvedValueOnce({ node });
          await act(async () => {
            await drilled.result.current.actions.handleRemove(node);
          });
        }

        expect(api.deleteNode).toHaveBeenCalledWith(node.id);

        api.deleteNode.mockRejectedValueOnce(new Error("remove failed"));
        await act(async () => {
          await result.current.actions.handleRemove(node);
        });
      }

      expect(tree.reportActionError).toHaveBeenCalledWith(
        expect.any(Error),
        "Could not remove the item.",
      );
    });

    test("covers, clears, and edits shells report failures", async () => {
      expect.hasAssertions();

      const none = setup({ displayNode: undefined });
      await act(async () => {
        await none.result.current.actions.handleSetCover(buildNodes()[2]);
      });

      expect(api.updateNode).not.toHaveBeenCalled();

      none.unmount();

      {
        const { result, tree } = setup();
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
      }

      {
        const editing = setup({ dialogs: { editShellId: 3 } });
        api.updateCatalogEntry.mockRejectedValueOnce(new Error("save failed"));

        await expect(
          editing.result.current.actions.handleEditShell([makeCatalogEntry()]),
        ).rejects.toThrow("save failed");
        expect(editing.tree.reportActionError).toHaveBeenCalledWith(
          expect.any(Error),
          "Could not save the placeholder.",
        );
      }
    });
  });

  describe("useShowcaseActions note ownership and replacement", () => {
    test("rolls back ownership and shows the API error", async () => {
      expect.hasAssertions();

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

    test("replace requires a target and a note", async () => {
      expect.hasAssertions();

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

    test("replace refetches the tree when the write does not convert the node", async () => {
      expect.hasAssertions();

      const { result, tree, toastShow } = setup({
        dialogs: { replaceNodeId: 3 },
      });
      {
        const wrong = makeShowcaseNode({
          entry: makeCatalogEntry(),
          id: 3,
          node_type: "catalog_entry",
        });
        {
          const correct = makeShowcaseNode({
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
        }
      }

      expect(toastShow).toHaveBeenCalledWith("Note replaced.", "success");
    });

    test("sibling replace ignores missing targets and reports write failures", async () => {
      expect.hasAssertions();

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

    test("sibling replace offers undo and reports a failed undo", async () => {
      expect.hasAssertions();

      const { result, dialogs, toastShow } = setup({
        dialogs: { siblingTrayNodeId: 3 },
      });
      {
        const replaced = makeShowcaseNode({
          id: 3,
          node_type: "note",
          note: note31,
          note_id: 31,
        });
        api.updateNode.mockResolvedValueOnce({ node: replaced });
      }

      await act(async () => {
        await result.current.actions.handleSiblingReplace(note31);
      });

      expect(dialogs.setSiblingTrayNodeId).toHaveBeenCalledWith(undefined);

      {
        const toastCall = toastShow.mock.calls.find(
          ([, kind]) => kind === "success",
        );

        expect(toastCall?.[0]).toContain("Replaced");

        {
          const undo = toastCall?.[2] as { onClick: () => void };

          api.updateNode.mockRejectedValueOnce(new Error("undo failed"));
          await act(async () => {
            undo.onClick();
            await Promise.resolve();
          });
        }
      }

      expect(toastShow).toHaveBeenCalledWith("undo failed", "danger");
    });
  });
}
