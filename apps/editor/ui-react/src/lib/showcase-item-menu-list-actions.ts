import type ShowcaseItemMenuActionTypes from "./showcase-item-menu-action-types";

type ShowcaseItemMenuActionsInput =
  ShowcaseItemMenuActionTypes["showcaseItemMenuActionsInput"];
type ShowcaseMenuItemAction =
  ShowcaseItemMenuActionTypes["showcaseMenuItemAction"];

const addActions = function addActions(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction[] {
    const actions: ShowcaseMenuItemAction[] = [];

    if (input.onAddNote) {
      actions.push({
        icon: "note-add",
        key: "note",
        label: "Add note after",
        run: input.onAddNote,
      });
    }

    if (input.onAddCatalogShell) {
      actions.push({
        icon: "shell-add",
        key: "shell",
        label: "Add placeholder after",
        run: input.onAddCatalogShell,
      });
    }

    if (input.onAddGrouping) {
      actions.push({
        icon: "group-add",
        key: "grouping",
        label: "Add grouping after",
        run: input.onAddGrouping,
      });
    }
    return actions;
  },
  // The sibling order and the one-level step out.
  moveActions = function moveActions(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction[] {
    const actions: ShowcaseMenuItemAction[] = [];

    if (input.onMoveUp) {
      actions.push({
        disabled: input.canMoveUp !== true,
        icon: "arrow-up",
        key: "move-up",
        label: "Move up",
        run: input.onMoveUp,
      });
    }

    if (input.onMoveDown) {
      actions.push({
        disabled: input.canMoveDown !== true,
        icon: "arrow-down",
        key: "move-down",
        label: "Move down",
        run: input.onMoveDown,
      });
    }

    if (input.onMoveOut) {
      actions.push({
        icon: "source",
        key: "move-out",
        label: "Move out one level",
        run: input.onMoveOut,
      });
    }

    if (input.onMoveInto) {
      actions.push({
        icon: "move",
        key: "move-into",
        label: "Move into…",
        run: input.onMoveInto,
      });
    }
    return actions;
  },
  coverActions = function coverActions(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction[] {
    const actions: ShowcaseMenuItemAction[] = [];

    if (
      input.showCoverActions === true &&
      input.canSetCover === true &&
      input.onSetCover
    ) {
      actions.push({
        icon: "cover",
        key: "cover",
        label: "Make this the cover",
        run: input.onSetCover,
      });
    }

    if (input.canClearCover === true && input.onClearCover) {
      actions.push({
        icon: "clear-cover",
        key: "clear-cover",
        label: "Clear the cover",
        run: input.onClearCover,
      });
    }
    return actions;
  },
  removeAction = function removeAction(input: ShowcaseItemMenuActionsInput): {
    danger: boolean;
    icon: string;
    key: string;
    label: string;
    run: () => void;
  }[] {
    if (!input.onRemove) {
      return [];
    }

    let label = "Remove from showcase…";
    if (input.isGrouping === true) {
      label = "Remove grouping…";
    } else if (input.isCategory === true) {
      label = "Remove category…";
    }
    return [
      {
        danger: true,
        icon: "delete",
        key: "remove",
        label,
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
