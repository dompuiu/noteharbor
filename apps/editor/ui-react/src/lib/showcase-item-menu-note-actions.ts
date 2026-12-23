import type ShowcaseItemMenuActionTypes from "./showcase-item-menu-action-types";

type ShowcaseItemMenuActionsInput =
  ShowcaseItemMenuActionTypes["showcaseItemMenuActionsInput"];
type ShowcaseMenuItemAction =
  ShowcaseItemMenuActionTypes["showcaseMenuItemAction"];

// The per-item actions menu, in display order: the card's own note actions,
// The add entries, container and shell actions, movement, cover and removal.
const compactActions = function compactActions(
    ...actions: readonly (ShowcaseMenuItemAction | undefined)[]
  ): readonly ShowcaseMenuItemAction[] {
    return actions.filter(
      (action): action is ShowcaseMenuItemAction => action !== undefined,
    );
  },
  ownershipAction = function ownershipAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (input.owned === undefined || !input.onToggleOwned) {
      return undefined;
    }
    let label = "Mark this note owned",
      icon = "circle";
    if (input.owned) {
      label = "Mark this note as not owned";
      icon = "check-circle";
    }
    return {
      icon,
      key: "ownership",
      label,
      run: input.onToggleOwned,
    };
  },
  editNoteAction = function editNoteAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (!input.onEditNote) {
      return undefined;
    }
    return {
      icon: "edit",
      key: "edit-note",
      label: "Edit note…",
      run: input.onEditNote,
    };
  },
  siblingsAction = function siblingsAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if ((input.siblingCount ?? 0) <= 0 || !input.onOpenSiblings) {
      return undefined;
    }
    return {
      icon: "siblings",
      key: "siblings",
      label: `Siblings (${input.siblingCount})…`,
      run: input.onOpenSiblings,
    };
  },
  replaceNoteAction = function replaceNoteAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (input.isNote !== true || !input.onReplaceNote) {
      return undefined;
    }
    return {
      icon: "replace",
      key: "replace-note",
      label: "Replace with a note…",
      run: input.onReplaceNote,
    };
  },
  openContainerAction = function openContainerAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (input.isGrouping !== true || !input.onOpen) {
      return undefined;
    }
    return {
      icon: "open",
      key: "open",
      label: "Open grouping",
      run: input.onOpen,
    };
  },
  renameContainerAction = function renameContainerAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (
      (input.isGrouping !== true && input.isCategory !== true) ||
      !input.onRename
    ) {
      return undefined;
    }
    let label = "Rename category…";
    if (input.isGrouping === true) {
      label = "Rename grouping…";
    }
    return {
      icon: "edit",
      key: "rename",
      label,
      run: input.onRename,
    };
  },
  replaceShellAction = function replaceShellAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (input.isShell !== true || !input.onReplaceShell) {
      return undefined;
    }
    return {
      icon: "replace",
      key: "replace",
      label: "Replace with a note…",
      run: input.onReplaceShell,
    };
  },
  editDetailsAction = function editDetailsAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (input.isShell !== true || !input.onEditDetails) {
      return undefined;
    }
    return {
      icon: "details",
      key: "details",
      label: "Edit details…",
      run: input.onEditDetails,
    };
  },
  duplicateAction = function duplicateAction(
    input: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (
      (input.isCategory !== true && input.isGrouping !== true) ||
      !input.onDuplicate
    ) {
      return undefined;
    }
    return {
      disabled: input.canDuplicate !== true,
      icon: "copy",
      key: "duplicate",
      label: "Duplicate to showcase…",
      run: input.onDuplicate,
    };
  },
  // The card's own actions: ownership, editing the note, its siblings and a
  // Replacement note. Each line is one capability; a missing callback means the
  // Action does not exist.
  noteActions = function noteActions(
    input: ShowcaseItemMenuActionsInput,
  ): readonly ShowcaseMenuItemAction[] {
    return compactActions(
      ownershipAction(input),
      editNoteAction(input),
      siblingsAction(input),
      replaceNoteAction(input),
    );
  },
  // Opening, renaming, replacing a shell and duplicating a container.
  containerActions = function containerActions(
    input: ShowcaseItemMenuActionsInput,
  ): readonly ShowcaseMenuItemAction[] {
    return compactActions(
      openContainerAction(input),
      renameContainerAction(input),
      replaceShellAction(input),
      editDetailsAction(input),
      duplicateAction(input),
    );
  },
  showcaseItemMenuNoteActionsModule = {
    containerActions,
    noteActions,
  };

export default showcaseItemMenuNoteActionsModule;
