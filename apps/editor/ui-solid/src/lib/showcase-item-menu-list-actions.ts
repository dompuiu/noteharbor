import type ShowcaseItemMenuActionTypes from "./showcase-item-menu-action-types";

type ShowcaseItemMenuActionsInput =
  ShowcaseItemMenuActionTypes["showcaseItemMenuActionsInput"];
type ShowcaseMenuItemAction =
  ShowcaseItemMenuActionTypes["showcaseMenuItemAction"];

const presentActionsSolid = function presentActionsSolid(
    actionsSolid: readonly (ShowcaseMenuItemAction | undefined)[],
  ): ShowcaseMenuItemAction[] {
    return actionsSolid.filter(
      (actionSolid): actionSolid is ShowcaseMenuItemAction =>
        actionSolid !== undefined,
    );
  },
  addNoteActionSolid = function addNoteActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (!inputSolid.onAddNote) {
      return undefined;
    }
    return {
      icon: "note-add",
      key: "note",
      label: "Add note after",
      run: inputSolid.onAddNote,
    };
  },
  addShellActionSolid = function addShellActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (!inputSolid.onAddCatalogShell) {
      return undefined;
    }
    return {
      icon: "shell-add",
      key: "shell",
      label: "Add placeholder after",
      run: inputSolid.onAddCatalogShell,
    };
  },
  addGroupingActionSolid = function addGroupingActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (!inputSolid.onAddGrouping) {
      return undefined;
    }
    return {
      icon: "group-add",
      key: "grouping",
      label: "Add grouping after",
      run: inputSolid.onAddGrouping,
    };
  },
  addActionsSolid = function addActionsSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction[] {
    return presentActionsSolid([
      addNoteActionSolid(inputSolid),
      addShellActionSolid(inputSolid),
      addGroupingActionSolid(inputSolid),
    ]);
  },
  moveUpActionSolid = function moveUpActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (!inputSolid.onMoveUp) {
      return undefined;
    }
    return {
      disabled: inputSolid.canMoveUp !== true,
      icon: "arrow-up",
      key: "move-up",
      label: "Move up",
      run: inputSolid.onMoveUp,
    };
  },
  moveDownActionSolid = function moveDownActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (!inputSolid.onMoveDown) {
      return undefined;
    }
    return {
      disabled: inputSolid.canMoveDown !== true,
      icon: "arrow-down",
      key: "move-down",
      label: "Move down",
      run: inputSolid.onMoveDown,
    };
  },
  moveOutActionSolid = function moveOutActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (!inputSolid.onMoveOut) {
      return undefined;
    }
    return {
      icon: "source",
      key: "move-out",
      label: "Move out one level",
      run: inputSolid.onMoveOut,
    };
  },
  moveIntoActionSolid = function moveIntoActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (!inputSolid.onMoveInto) {
      return undefined;
    }
    return {
      icon: "move",
      key: "move-into",
      label: "Move into…",
      run: inputSolid.onMoveInto,
    };
  },
  // The sibling order and the one-level step out.
  moveActionsSolid = function moveActionsSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction[] {
    return presentActionsSolid([
      moveUpActionSolid(inputSolid),
      moveDownActionSolid(inputSolid),
      moveOutActionSolid(inputSolid),
      moveIntoActionSolid(inputSolid),
    ]);
  },
  coverSetActionSolid = function coverSetActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (
      inputSolid.showCoverActions !== true ||
      inputSolid.canSetCover !== true ||
      !inputSolid.onSetCover
    ) {
      return undefined;
    }
    return {
      icon: "cover",
      key: "cover",
      label: "Make this the cover",
      run: inputSolid.onSetCover,
    };
  },
  coverClearActionSolid = function coverClearActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (inputSolid.canClearCover !== true || !inputSolid.onClearCover) {
      return undefined;
    }
    return {
      icon: "clear-cover",
      key: "clear-cover",
      label: "Clear the cover",
      run: inputSolid.onClearCover,
    };
  },
  coverActionsSolid = function coverActionsSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction[] {
    return presentActionsSolid([
      coverSetActionSolid(inputSolid),
      coverClearActionSolid(inputSolid),
    ]);
  },
  removeLabelSolid = function removeLabelSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): string {
    if (inputSolid.isGrouping === true) {
      return "Remove grouping…";
    }
    if (inputSolid.isCategory === true) {
      return "Remove category…";
    }
    return "Remove from showcase…";
  },
  removeActionSolid = function removeActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction[] {
    if (!inputSolid.onRemove) {
      return [];
    }
    return [
      {
        danger: true,
        icon: "delete",
        key: "remove",
        label: removeLabelSolid(inputSolid),
        run: inputSolid.onRemove,
      },
    ];
  },
  showcaseItemMenuListActionsModuleSolid = {
    addActions: addActionsSolid,
    coverActions: coverActionsSolid,
    moveActions: moveActionsSolid,
    removeAction: removeActionSolid,
  };

export default showcaseItemMenuListActionsModuleSolid;
