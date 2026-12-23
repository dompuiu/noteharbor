import { type Mock, expect } from "vitest";
import type ShowcaseActionTypes from "./use-showcase-actions.types";
import { act } from "@testing-library/react";
import api from "./use-showcase-actions.api";
import fixturesModule from "../support/fixtures";
import showcaseActionsSupportModule from "./use-showcase-actions.support";

const { makeCatalogEntry, makeShowcaseNode } = fixturesModule,
  { isUndoAction, note31, setup } = showcaseActionsSupportModule,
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
      dialogs: ShowcaseActionTypes["ShowcaseActionsDialogs"];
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
    toastShow: ShowcaseActionTypes["ToastCallRecorder"],
  ): ShowcaseActionTypes["UndoAction"] {
    const toastCall = toastShow.mock.calls.find(
        ([, kind]) => kind === "success",
      ),
      undo = toastCall?.[2];

    expect(toastCall?.[0]).toContain("Replaced");

    if (isUndoAction(undo)) {
      return undo;
    }
    throw new Error("Expected a toast undo action.");
  },
  showcaseActionsReplaceModule = {
    assertUnconvertedReplaceRefetches,
    findSiblingUndo,
    setupAndRunSiblingReplace,
  };

export default showcaseActionsReplaceModule;
