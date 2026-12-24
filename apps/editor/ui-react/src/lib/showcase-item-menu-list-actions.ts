import type ShowcaseItemMenuActionTypes from "./showcase-item-menu-action-types";

type ShowcaseItemMenuActionsInput =
  ShowcaseItemMenuActionTypes["showcaseItemMenuActionsInput"];
type ShowcaseMenuItemAction =
  ShowcaseItemMenuActionTypes["showcaseMenuItemAction"];

const presentActions = function presentActions(
    actions: readonly (ShowcaseMenuItemAction | undefined)[],
  ): ShowcaseMenuItemAction[] {
    return actions.filter(
      (action): action is ShowcaseMenuItemAction => action !== undefined,
    );
  },
  addNoteAction = function addNoteAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (!input.onAddNote) {
      return undefined;
    }
    return {
      icon: "note-add",
      key: "note",
      label: "Add note after",
      run: input.onAddNote,
    };
  },
  addShellAction = function addShellAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (!input.onAddCatalogShell) {
      return undefined;
    }
    return {
      icon: "shell-add",
      key: "shell",
      label: "Add placeholder after",
      run: input.onAddCatalogShell,
    };
  },
  addGroupingAction = function addGroupingAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (!input.onAddGrouping) {
      return undefined;
    }
    return {
      icon: "group-add",
      key: "grouping",
      label: "Add grouping after",
      run: input.onAddGrouping,
    };
  },
  addActions = function addActions(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction[] {
    return presentActions([
      addNoteAction(input),
      addShellAction(input),
      addGroupingAction(input),
    ]);
  },
  moveUpAction = function moveUpAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (!input.onMoveUp) {
      return undefined;
    }
    return {
      disabled: input.canMoveUp !== true,
      icon: "arrow-up",
      key: "move-up",
      label: "Move up",
      run: input.onMoveUp,
    };
  },
  moveDownAction = function moveDownAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (!input.onMoveDown) {
      return undefined;
    }
    return {
      disabled: input.canMoveDown !== true,
      icon: "arrow-down",
      key: "move-down",
      label: "Move down",
      run: input.onMoveDown,
    };
  },
  moveOutAction = function moveOutAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (!input.onMoveOut) {
      return undefined;
    }
    return {
      icon: "source",
      key: "move-out",
      label: "Move out one level",
      run: input.onMoveOut,
    };
  },
  moveIntoAction = function moveIntoAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (!input.onMoveInto) {
      return undefined;
    }
    return {
      icon: "move",
      key: "move-into",
      label: "Move into…",
      run: input.onMoveInto,
    };
  },
  // The sibling order and the one-level step out.
  moveActions = function moveActions(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction[] {
    return presentActions([
      moveUpAction(input),
      moveDownAction(input),
      moveOutAction(input),
      moveIntoAction(input),
    ]);
  },
  coverSetAction = function coverSetAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (
      input.showCoverActions !== true ||
      input.canSetCover !== true ||
      !input.onSetCover
    ) {
      return undefined;
    }
    return {
      icon: "cover",
      key: "cover",
      label: "Make this the cover",
      run: input.onSetCover,
    };
  },
  coverClearAction = function coverClearAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (input.canClearCover !== true || !input.onClearCover) {
      return undefined;
    }
    return {
      icon: "clear-cover",
      key: "clear-cover",
      label: "Clear the cover",
      run: input.onClearCover,
    };
  },
  coverActions = function coverActions(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction[] {
    return presentActions([coverSetAction(input), coverClearAction(input)]);
  },
  removeLabel = function removeLabel(
    input: ShowcaseItemMenuActionsInput,
  ): string {
    if (input.isGrouping === true) {
      return "Remove grouping…";
    }
    if (input.isCategory === true) {
      return "Remove category…";
    }
    return "Remove from showcase…";
  },
  removeAction = function removeAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction[] {
    if (!input.onRemove) {
      return [];
    }
    return [
      {
        danger: true,
        icon: "delete",
        key: "remove",
        label: removeLabel(input),
        run: input.onRemove,
      },
    ];
  },
  showcaseItemMenuListActionsModule = {
    addActions,
    coverActions,
    moveActions,
    removeAction,
  };

export default showcaseItemMenuListActionsModule;
