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
    return [
      input.owned != null && input.onToggleOwned
        ? {
            key: "ownership",
            label: input.owned
              ? "Mark this note as not owned"
              : "Mark this note owned",
            icon: input.owned ? "check-circle" : "circle",
            run: input.onToggleOwned,
          }
        : null,
      input.onEditNote
        ? {
            key: "edit-note",
            label: "Edit note…",
            icon: "edit",
            run: input.onEditNote,
          }
        : null,
      (input.siblingCount ?? 0) > 0 && input.onOpenSiblings
        ? {
            key: "siblings",
            label: `Siblings (${input.siblingCount})…`,
            icon: "siblings",
            run: input.onOpenSiblings,
          }
        : null,
      input.isNote && input.onReplaceNote
        ? {
            key: "replace-note",
            label: "Replace with a note…",
            icon: "replace",
            run: input.onReplaceNote,
          }
        : null,
    ];
  },
  // The three "add after" entries, shared by every card.
  addActions = function addActions(input: ShowcaseItemMenuActionsInput) {
    return [
      input.onAddNote
        ? {
            key: "note",
            label: "Add note after",
            icon: "note-add",
            run: input.onAddNote,
          }
        : null,
      input.onAddCatalogShell
        ? {
            key: "shell",
            label: "Add placeholder after",
            icon: "shell-add",
            run: input.onAddCatalogShell,
          }
        : null,
      input.onAddGrouping
        ? {
            key: "grouping",
            label: "Add grouping after",
            icon: "group-add",
            run: input.onAddGrouping,
          }
        : null,
    ];
  },
  // Opening, renaming, replacing a shell and duplicating a container.
  containerActions = function containerActions(
    input: ShowcaseItemMenuActionsInput,
  ) {
    return [
      input.isGrouping && input.onOpen
        ? {
            key: "open",
            label: "Open grouping",
            icon: "open",
            run: input.onOpen,
          }
        : null,
      input.isGrouping && input.onRename
        ? {
            key: "rename",
            label: "Rename grouping…",
            icon: "edit",
            run: input.onRename,
          }
        : input.isCategory && input.onRename
          ? {
              key: "rename",
              label: "Rename category…",
              icon: "edit",
              run: input.onRename,
            }
          : null,
      input.isShell && input.onReplaceShell
        ? {
            key: "replace",
            label: "Replace with a note…",
            icon: "replace",
            run: input.onReplaceShell,
          }
        : null,
      input.isShell && input.onEditDetails
        ? {
            key: "details",
            label: "Edit details…",
            icon: "details",
            run: input.onEditDetails,
          }
        : null,
      (input.isCategory || input.isGrouping) && input.onDuplicate
        ? {
            key: "duplicate",
            label: "Duplicate to showcase…",
            icon: "copy",
            run: input.onDuplicate,
            disabled: !input.canDuplicate,
          }
        : null,
    ];
  },
  // The sibling order and the one-level step out.
  moveActions = function moveActions(input: ShowcaseItemMenuActionsInput) {
    return [
      input.onMoveUp
        ? {
            key: "move-up",
            label: "Move up",
            icon: "arrow-up",
            run: input.onMoveUp,
            disabled: !input.canMoveUp,
          }
        : null,
      input.onMoveDown
        ? {
            key: "move-down",
            label: "Move down",
            icon: "arrow-down",
            run: input.onMoveDown,
            disabled: !input.canMoveDown,
          }
        : null,
      input.onMoveOut
        ? {
            key: "move-out",
            label: "Move out one level",
            icon: "source",
            run: input.onMoveOut,
          }
        : null,
      input.onMoveInto
        ? {
            key: "move-into",
            label: "Move into…",
            icon: "move",
            run: input.onMoveInto,
          }
        : null,
    ];
  },
  coverActions = function coverActions(input: ShowcaseItemMenuActionsInput) {
    return [
      input.showCoverActions && input.canSetCover && input.onSetCover
        ? {
            key: "cover",
            label: "Make this the cover",
            icon: "cover",
            run: input.onSetCover,
          }
        : null,
      input.canClearCover && input.onClearCover
        ? {
            key: "clear-cover",
            label: "Clear the cover",
            icon: "clear-cover",
            run: input.onClearCover,
          }
        : null,
    ];
  },
  removeAction = function removeAction(input: ShowcaseItemMenuActionsInput) {
    if (!input.onRemove) {
      return [];
    }

    return [
      {
        key: "remove",
        label: input.isGrouping
          ? "Remove grouping…"
          : input.isCategory
            ? "Remove category…"
            : "Remove from showcase…",
        icon: "delete",
        run: input.onRemove,
        danger: true,
      },
    ];
  };

// The per-item actions menu, in display order: the card's own note actions,
// The add entries, container and shell actions, movement, cover and removal.
export const buildShowcaseItemActions = function buildShowcaseItemActions(
  props: ShowcaseItemMenuActionsInput,
): ShowcaseMenuItemAction[] {
  const candidates: (ShowcaseMenuItemAction | null)[] = [
    ...noteActions(props),
    ...addActions(props),
    ...containerActions(props),
    ...moveActions(props),
    ...coverActions(props),
    ...removeAction(props),
  ];

  return candidates.filter(
    (action): action is ShowcaseMenuItemAction => action != null,
  );
};
