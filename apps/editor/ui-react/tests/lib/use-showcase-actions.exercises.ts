import type DomainTypes from "../../src/types/domain";
import type ShowcaseActionTypes from "./use-showcase-actions.types";
import { act } from "@testing-library/react";
import api from "./use-showcase-actions.api";
import { expect } from "vitest";
import fixturesModule from "../support/fixtures";
import showcaseActionsSupportModule from "./use-showcase-actions.support";

const { makeCatalogEntry, makeShowcaseNode } = fixturesModule,
  { UNKNOWN_NODE_ID, UNKNOWN_NOTE_ID, buildNodes, note30, note31, setup } =
    showcaseActionsSupportModule,
  notes = [note30, note31],
  expectCategoryMoveRefusal = function expectCategoryMoveRefusal(
    tree: ShowcaseActionTypes["ShowcaseTreeHarness"],
    toastShow: ShowcaseActionTypes["ToastCallRecorder"],
  ): void {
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
  assertCategoryMoveRefused = async function assertCategoryMoveRefused(
    result: ShowcaseActionTypes["ShowcaseActionResult"],
    tree: ShowcaseActionTypes["ShowcaseTreeHarness"],
    toastShow: ShowcaseActionTypes["ToastCallRecorder"],
  ): Promise<void> {
    const [category, grouping] = buildNodes();

    await expect(
      result.current.actions.handleMoveNode(UNKNOWN_NODE_ID, undefined, 0),
    ).resolves.toBe(false);
    await expect(
      result.current.actions.handleMoveNode(category.id, grouping.id, 0),
    ).resolves.toBe(false);

    expectCategoryMoveRefusal(tree, toastShow);
  },
  makeUnderCategoryNote =
    function makeUnderCategoryNote(): DomainTypes.ShowcaseNode {
      return makeShowcaseNode({
        id: 8,
        node_type: "note",
        note: note31,
        note_id: 31,
      });
    },
  makeCategoryMoveOut = function makeCategoryMoveOut(
    underCategory: DomainTypes.ShowcaseNode,
  ): DomainTypes.ShowcaseNode {
    return makeShowcaseNode({
      children: [underCategory],
      id: 5,
      name: "Romania",
      node_type: "category",
    });
  },
  makeGroupingMoveOut =
    function makeGroupingMoveOut(): DomainTypes.ShowcaseNode {
      return makeShowcaseNode({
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
    },
  makeRootMoveOutNote =
    function makeRootMoveOutNote(): DomainTypes.ShowcaseNode {
      return makeShowcaseNode({
        id: 4,
        node_type: "note",
        note: note31,
        note_id: 31,
      });
    },
  exerciseGroupingMoveOut = function exerciseGroupingMoveOut(): void {
    const underCategory = makeUnderCategoryNote(),
      category = makeCategoryMoveOut(underCategory),
      grouping = makeGroupingMoveOut(),
      rootNote = makeRootMoveOutNote(),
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
  runFailedNoteAdd = async function runFailedNoteAdd(
    result: ShowcaseActionTypes["ShowcaseActionResult"],
    tree: ShowcaseActionTypes["ShowcaseTreeHarness"],
  ): Promise<void> {
    api.createShowcaseNode.mockRejectedValueOnce(new Error("add failed"));

    await expect(
      result.current.actions.handleAddNotes([note30.id], notes),
    ).rejects.toThrow("add failed");
    expect(tree.reportActionError).toHaveBeenCalledWith(
      expect.any(Error),
      "Could not add the notes.",
    );
  },
  runFailedShellAdd = async function runFailedShellAdd(
    result: ShowcaseActionTypes["ShowcaseActionResult"],
    tree: ShowcaseActionTypes["ShowcaseTreeHarness"],
  ): Promise<void> {
    api.createCatalogEntry.mockRejectedValueOnce(new Error("shell failed"));

    await expect(
      result.current.actions.handleAddShells([makeCatalogEntry()]),
    ).rejects.toThrow("shell failed");
    expect(tree.reportActionError).toHaveBeenCalledWith(
      expect.any(Error),
      "Could not add the placeholders.",
    );
  },
  assertFailedAddReports = async function assertFailedAddReports(
    result: ShowcaseActionTypes["ShowcaseActionResult"],
    tree: ShowcaseActionTypes["ShowcaseTreeHarness"],
  ): Promise<void> {
    await act(async () => {
      await result.current.actions.handleAddNotes([UNKNOWN_NOTE_ID], notes);
    });

    expect(api.createShowcaseNode).not.toHaveBeenCalled();

    await runFailedNoteAdd(result, tree);
    await runFailedShellAdd(result, tree);
  },
  isConfirmDeclined = async function isConfirmDeclined(): Promise<boolean> {
    await Promise.resolve();
    return false;
  },
  removeNode = async function removeNode(
    result: ShowcaseActionTypes["ShowcaseActionResult"],
    node: DomainTypes.ShowcaseNode,
  ): Promise<void> {
    await act(async () => {
      await result.current.actions.handleRemove(node);
    });
  },
  runEmptyRemoveAndDecline = async function runEmptyRemoveAndDecline(
    result: ShowcaseActionTypes["ShowcaseActionResult"],
    node: DomainTypes.ShowcaseNode,
  ): Promise<void> {
    await act(async () => {
      await result.current.actions.handleRemove();
    });
    const declined = setup({ confirm: isConfirmDeclined });
    await removeNode(declined.result, node);

    expect(api.deleteNode).not.toHaveBeenCalled();

    declined.unmount();
  },
  runSuccessfulDrilledRemove = async function runSuccessfulDrilledRemove(
    result: ShowcaseActionTypes["ShowcaseActionResult"],
    dialogs: ShowcaseActionTypes["ShowcaseActionsDialogs"],
    node: DomainTypes.ShowcaseNode,
  ): Promise<void> {
    api.deleteNode.mockResolvedValueOnce({ node });
    await removeNode(result, node);

    expect(result.current.location.search).toBe("");

    Reflect.set(dialogs, "nameDialog", undefined);
    const drilled = setup({
      nodes: buildNodes(),
      urlDrillIds: [node.id],
    });
    api.deleteNode.mockResolvedValueOnce({ node });
    await removeNode(drilled.result, node);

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
  expectCoverFailure = async function expectCoverFailure(
    result: ShowcaseActionTypes["ShowcaseActionResult"],
    tree: ShowcaseActionTypes["ShowcaseTreeHarness"],
  ): Promise<void> {
    api.updateNode.mockRejectedValueOnce(new Error("cover failed"));
    await act(async () => {
      await result.current.actions.handleSetCover(buildNodes()[2]);
    });

    expect(tree.reportActionError).toHaveBeenLastCalledWith(
      expect.any(Error),
      "Could not set the cover.",
    );
  },
  expectClearFailure = async function expectClearFailure(
    result: ShowcaseActionTypes["ShowcaseActionResult"],
    tree: ShowcaseActionTypes["ShowcaseTreeHarness"],
  ): Promise<void> {
    api.updateNode.mockRejectedValueOnce(new Error("clear failed"));
    await act(async () => {
      await result.current.actions.handleClearCover(buildNodes()[1]);
    });

    expect(tree.reportActionError).toHaveBeenLastCalledWith(
      expect.any(Error),
      "Could not clear the cover.",
    );
  },
  assertCoverAndClearFailures = async function assertCoverAndClearFailures(
    result: ShowcaseActionTypes["ShowcaseActionResult"],
    tree: ShowcaseActionTypes["ShowcaseTreeHarness"],
  ): Promise<void> {
    await expectCoverFailure(result, tree);
    await expectClearFailure(result, tree);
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
  showcaseActionsExercisesModule = {
    assertAddRequiresTarget,
    assertCategoryMoveRefused,
    assertCoverAndClearFailures,
    assertFailedAddReports,
    assertFailedShellEdit,
    exerciseGroupingMoveOut,
    runCoverWithoutDisplayNode,
    runEmptyRemoveAndDecline,
    runSuccessfulDrilledRemove,
  };

export default showcaseActionsExercisesModule;
