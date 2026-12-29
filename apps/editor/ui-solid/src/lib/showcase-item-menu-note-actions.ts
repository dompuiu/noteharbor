import type ShowcaseItemMenuActionTypes from "./showcase-item-menu-action-types";

type ShowcaseItemMenuActionsInput =
  ShowcaseItemMenuActionTypes["showcaseItemMenuActionsInput"];
type ShowcaseMenuItemAction =
  ShowcaseItemMenuActionTypes["showcaseMenuItemAction"];

// The per-item actions menu, in display order: the card's own note actions,
// The add entries, container and shell actions, movement, cover and removal.
const compactActionsSolid = function compactActionsSolid(
    ...actionsSolid: readonly (ShowcaseMenuItemAction | undefined)[]
  ): readonly ShowcaseMenuItemAction[] {
    return actionsSolid.filter(
      (actionSolid): actionSolid is ShowcaseMenuItemAction =>
        actionSolid !== undefined,
    );
  },
  ownershipActionSolid = function ownershipActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (inputSolid.owned === undefined || !inputSolid.onToggleOwned) {
      return undefined;
    }
    let labelSolid = "Mark this note owned",
      iconSolid = "circle";
    if (inputSolid.owned) {
      labelSolid = "Mark this note as not owned";
      iconSolid = "check-circle";
    }
    return {
      icon: iconSolid,
      key: "ownership",
      label: labelSolid,
      run: inputSolid.onToggleOwned,
    };
  },
  editNoteActionSolid = function editNoteActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (!inputSolid.onEditNote) {
      return undefined;
    }
    return {
      icon: "edit",
      key: "edit-note",
      label: "Edit note…",
      run: inputSolid.onEditNote,
    };
  },
  siblingsActionSolid = function siblingsActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if ((inputSolid.siblingCount ?? 0) <= 0 || !inputSolid.onOpenSiblings) {
      return undefined;
    }
    return {
      icon: "siblings",
      key: "siblings",
      label: `Siblings (${inputSolid.siblingCount})…`,
      run: inputSolid.onOpenSiblings,
    };
  },
  replaceNoteActionSolid = function replaceNoteActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (inputSolid.isNote !== true || !inputSolid.onReplaceNote) {
      return undefined;
    }
    return {
      icon: "replace",
      key: "replace-note",
      label: "Replace with a note…",
      run: inputSolid.onReplaceNote,
    };
  },
  openContainerActionSolid = function openContainerActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (inputSolid.isGrouping !== true || !inputSolid.onOpen) {
      return undefined;
    }
    return {
      icon: "open",
      key: "open",
      label: "Open grouping",
      run: inputSolid.onOpen,
    };
  },
  renameContainerActionSolid = function renameContainerActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (
      (inputSolid.isGrouping !== true && inputSolid.isCategory !== true) ||
      !inputSolid.onRename
    ) {
      return undefined;
    }
    let labelSolid = "Rename category…";
    if (inputSolid.isGrouping === true) {
      labelSolid = "Rename grouping…";
    }
    return {
      icon: "edit",
      key: "rename",
      label: labelSolid,
      run: inputSolid.onRename,
    };
  },
  replaceShellActionSolid = function replaceShellActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (inputSolid.isShell !== true || !inputSolid.onReplaceShell) {
      return undefined;
    }
    return {
      icon: "replace",
      key: "replace",
      label: "Replace with a note…",
      run: inputSolid.onReplaceShell,
    };
  },
  editDetailsActionSolid = function editDetailsActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (inputSolid.isShell !== true || !inputSolid.onEditDetails) {
      return undefined;
    }
    return {
      icon: "details",
      key: "details",
      label: "Edit details…",
      run: inputSolid.onEditDetails,
    };
  },
  duplicateActionSolid = function duplicateActionSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): ShowcaseMenuItemAction | undefined {
    if (
      (inputSolid.isCategory !== true && inputSolid.isGrouping !== true) ||
      !inputSolid.onDuplicate
    ) {
      return undefined;
    }
    return {
      disabled: inputSolid.canDuplicate !== true,
      icon: "copy",
      key: "duplicate",
      label: "Duplicate to showcase…",
      run: inputSolid.onDuplicate,
    };
  },
  // The card's own actions: ownership, editing the note, its siblings and a
  // Replacement note. Each line is one capability; a missing callback means the
  // Action does not exist.
  noteActionsSolid = function noteActionsSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): readonly ShowcaseMenuItemAction[] {
    return compactActionsSolid(
      ownershipActionSolid(inputSolid),
      editNoteActionSolid(inputSolid),
      siblingsActionSolid(inputSolid),
      replaceNoteActionSolid(inputSolid),
    );
  },
  // Opening, renaming, replacing a shell and duplicating a container.
  containerActionsSolid = function containerActionsSolid(
    inputSolid: ShowcaseItemMenuActionsInput,
  ): readonly ShowcaseMenuItemAction[] {
    return compactActionsSolid(
      openContainerActionSolid(inputSolid),
      renameContainerActionSolid(inputSolid),
      replaceShellActionSolid(inputSolid),
      editDetailsActionSolid(inputSolid),
      duplicateActionSolid(inputSolid),
    );
  },
  showcaseItemMenuNoteActionsModuleSolid = {
    containerActions: containerActionsSolid,
    noteActions: noteActionsSolid,
  };

export default showcaseItemMenuNoteActionsModuleSolid;
