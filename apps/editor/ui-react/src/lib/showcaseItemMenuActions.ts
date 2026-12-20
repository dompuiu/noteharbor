export interface ShowcaseMenuItemAction {
  key: string;
  label: string;
  icon: string;
  run: () => void;
  disabled?: boolean;
  danger?: boolean;
}

export interface ShowcaseItemMenuActionsInput {
  onAddNote?: () => void;
  onAddGrouping?: () => void;
  onAddCatalogShell?: () => void;
  onOpen?: () => void;
  onRename?: () => void;
  onSetCover?: () => void;
  onClearCover?: () => void;
  onReplaceShell?: () => void;
  onReplaceNote?: () => void;
  onOpenSiblings?: () => void;
  siblingCount?: number;
  onEditDetails?: () => void;
  onEditNote?: () => void;
  onDuplicate?: () => void;
  canDuplicate?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onMoveOut?: () => void;
  onMoveInto?: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onRemove?: () => void;
  showCoverActions?: boolean;
  canSetCover?: boolean;
  canClearCover?: boolean;
  isGrouping?: boolean;
  isShell?: boolean;
  isNote?: boolean;
  isCategory?: boolean;
  owned?: boolean | null;
  onToggleOwned?: () => void;
}

// The card's own actions: ownership, editing the note, its siblings and a
// Replacement note. Each line is one capability; a missing callback means the
// Action does not exist.
let noteActions = function noteActions(input: ShowcaseItemMenuActionsInput) {
    const actions: ShowcaseMenuItemAction[] = [];

    if (input.owned != null && input.onToggleOwned) {
      let label = "Mark this note owned",
        icon = "circle";
      if (input.owned) {
        label = "Mark this note as not owned";
        icon = "check-circle";
      }
      actions.push({
        icon,
        key: "ownership",
        label,
        run: input.onToggleOwned,
      });
    }

    if (input.onEditNote) {
      actions.push({
        icon: "edit",
        key: "edit-note",
        label: "Edit note…",
        run: input.onEditNote,
      });
    }

    if ((input.siblingCount ?? 0) > 0 && input.onOpenSiblings) {
      actions.push({
        icon: "siblings",
        key: "siblings",
        label: `Siblings (${input.siblingCount})…`,
        run: input.onOpenSiblings,
      });
    }

    if (input.isNote && input.onReplaceNote) {
      actions.push({
        icon: "replace",
        key: "replace-note",
        label: "Replace with a note…",
        run: input.onReplaceNote,
      });
    }
    return actions;
  },
  // The three "add after" entries, shared by every card.
  addActions = function addActions(input: ShowcaseItemMenuActionsInput) {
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
  ) {
    const actions: ShowcaseMenuItemAction[] = [];

    if (input.isGrouping && input.onOpen) {
      actions.push({
        icon: "open",
        key: "open",
        label: "Open grouping",
        run: input.onOpen,
      });
    }

    if ((input.isGrouping || input.isCategory) && input.onRename) {
      let label = "Rename category…";
      if (input.isGrouping) {
        label = "Rename grouping…";
      }
      actions.push({
        icon: "edit",
        key: "rename",
        label,
        run: input.onRename,
      });
    }

    if (input.isShell && input.onReplaceShell) {
      actions.push({
        icon: "replace",
        key: "replace",
        label: "Replace with a note…",
        run: input.onReplaceShell,
      });
    }

    if (input.isShell && input.onEditDetails) {
      actions.push({
        icon: "details",
        key: "details",
        label: "Edit details…",
        run: input.onEditDetails,
      });
    }

    if ((input.isCategory || input.isGrouping) && input.onDuplicate) {
      actions.push({
        disabled: !input.canDuplicate,
        icon: "copy",
        key: "duplicate",
        label: "Duplicate to showcase…",
        run: input.onDuplicate,
      });
    }
    return actions;
  },
  // The sibling order and the one-level step out.
  moveActions = function moveActions(input: ShowcaseItemMenuActionsInput) {
    const actions: ShowcaseMenuItemAction[] = [];

    if (input.onMoveUp) {
      actions.push({
        disabled: !input.canMoveUp,
        icon: "arrow-up",
        key: "move-up",
        label: "Move up",
        run: input.onMoveUp,
      });
    }

    if (input.onMoveDown) {
      actions.push({
        disabled: !input.canMoveDown,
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
  coverActions = function coverActions(input: ShowcaseItemMenuActionsInput) {
    const actions: ShowcaseMenuItemAction[] = [];

    if (input.showCoverActions && input.canSetCover && input.onSetCover) {
      actions.push({
        icon: "cover",
        key: "cover",
        label: "Make this the cover",
        run: input.onSetCover,
      });
    }

    if (input.canClearCover && input.onClearCover) {
      actions.push({
        icon: "clear-cover",
        key: "clear-cover",
        label: "Clear the cover",
        run: input.onClearCover,
      });
    }
    return actions;
  },
  removeAction = function removeAction(input: ShowcaseItemMenuActionsInput) {
    if (!input.onRemove) {
      return [];
    }

    let label = "Remove from showcase…";
    if (input.isGrouping) {
      label = "Remove grouping…";
    } else if (input.isCategory) {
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
  };

// The per-item actions menu, in display order: the card's own note actions,
// The add entries, container and shell actions, movement, cover and removal.
export const buildShowcaseItemActions = function buildShowcaseItemActions(
  props: ShowcaseItemMenuActionsInput,
): ShowcaseMenuItemAction[] {
  return [
    ...noteActions(props),
    ...addActions(props),
    ...containerActions(props),
    ...moveActions(props),
    ...coverActions(props),
    ...removeAction(props),
  ];
};
