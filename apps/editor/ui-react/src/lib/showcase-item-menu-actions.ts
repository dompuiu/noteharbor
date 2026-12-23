interface ShowcaseMenuItemAction {
  readonly key: string;
  readonly label: string;
  readonly icon: string;
  readonly run: () => void;
  readonly disabled?: boolean;
  readonly danger?: boolean;
}

interface ShowcaseItemMenuActionsInput {
  readonly onAddNote?: () => void;
  readonly onAddGrouping?: () => void;
  readonly onAddCatalogShell?: () => void;
  readonly onOpen?: () => void;
  readonly onRename?: () => void;
  readonly onSetCover?: () => void;
  readonly onClearCover?: () => void;
  readonly onReplaceShell?: () => void;
  readonly onReplaceNote?: () => void;
  readonly onOpenSiblings?: () => void;
  readonly siblingCount?: number;
  readonly onEditDetails?: () => void;
  readonly onEditNote?: () => void;
  readonly onDuplicate?: () => void;
  readonly canDuplicate?: boolean;
  readonly onMoveUp?: () => void;
  readonly onMoveDown?: () => void;
  readonly onMoveOut?: () => void;
  readonly onMoveInto?: () => void;
  readonly canMoveUp?: boolean;
  readonly canMoveDown?: boolean;
  readonly onRemove?: () => void;
  readonly showCoverActions?: boolean;
  readonly canSetCover?: boolean;
  readonly canClearCover?: boolean;
  readonly isGrouping?: boolean;
  readonly isShell?: boolean;
  readonly isNote?: boolean;
  readonly isCategory?: boolean;
  readonly owned?: boolean;
  readonly onToggleOwned?: () => void;
}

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
  // The three "add after" entries, shared by every card.
  addActions = function addActions(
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
  buildShowcaseItemActions = function buildShowcaseItemActions(
    properties: ShowcaseItemMenuActionsInput,
  ): readonly ShowcaseMenuItemAction[] {
    return [
      ...noteActions(properties),
      ...addActions(properties),
      ...containerActions(properties),
      ...moveActions(properties),
      ...coverActions(properties),
      ...removeAction(properties),
    ];
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { ShowcaseItemMenuActionsInput };

export default buildShowcaseItemActions;
