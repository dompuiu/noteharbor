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
            icon: input.owned ? "check-circle" : "circle",
            key: "ownership",
            label: input.owned
              ? "Mark this note as not owned"
              : "Mark this note owned",
            run: input.onToggleOwned,
          }
        : null,
      input.onEditNote
        ? {
            icon: "edit",
            key: "edit-note",
            label: "Edit note…",
            run: input.onEditNote,
          }
        : null,
      (input.siblingCount ?? 0) > 0 && input.onOpenSiblings
        ? {
            icon: "siblings",
            key: "siblings",
            label: `Siblings (${input.siblingCount})…`,
            run: input.onOpenSiblings,
          }
        : null,
      input.isNote && input.onReplaceNote
        ? {
            icon: "replace",
            key: "replace-note",
            label: "Replace with a note…",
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
            icon: "note-add",
            key: "note",
            label: "Add note after",
            run: input.onAddNote,
          }
        : null,
      input.onAddCatalogShell
        ? {
            icon: "shell-add",
            key: "shell",
            label: "Add placeholder after",
            run: input.onAddCatalogShell,
          }
        : null,
      input.onAddGrouping
        ? {
            icon: "group-add",
            key: "grouping",
            label: "Add grouping after",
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
            icon: "open",
            key: "open",
            label: "Open grouping",
            run: input.onOpen,
          }
        : null,
      input.isGrouping && input.onRename
        ? {
            icon: "edit",
            key: "rename",
            label: "Rename grouping…",
            run: input.onRename,
          }
        : input.isCategory && input.onRename
          ? {
              icon: "edit",
              key: "rename",
              label: "Rename category…",
              run: input.onRename,
            }
          : null,
      input.isShell && input.onReplaceShell
        ? {
            icon: "replace",
            key: "replace",
            label: "Replace with a note…",
            run: input.onReplaceShell,
          }
        : null,
      input.isShell && input.onEditDetails
        ? {
            icon: "details",
            key: "details",
            label: "Edit details…",
            run: input.onEditDetails,
          }
        : null,
      (input.isCategory || input.isGrouping) && input.onDuplicate
        ? {
            disabled: !input.canDuplicate,
            icon: "copy",
            key: "duplicate",
            label: "Duplicate to showcase…",
            run: input.onDuplicate,
          }
        : null,
    ];
  },
  // The sibling order and the one-level step out.
  moveActions = function moveActions(input: ShowcaseItemMenuActionsInput) {
    return [
      input.onMoveUp
        ? {
            disabled: !input.canMoveUp,
            icon: "arrow-up",
            key: "move-up",
            label: "Move up",
            run: input.onMoveUp,
          }
        : null,
      input.onMoveDown
        ? {
            disabled: !input.canMoveDown,
            icon: "arrow-down",
            key: "move-down",
            label: "Move down",
            run: input.onMoveDown,
          }
        : null,
      input.onMoveOut
        ? {
            icon: "source",
            key: "move-out",
            label: "Move out one level",
            run: input.onMoveOut,
          }
        : null,
      input.onMoveInto
        ? {
            icon: "move",
            key: "move-into",
            label: "Move into…",
            run: input.onMoveInto,
          }
        : null,
    ];
  },
  coverActions = function coverActions(input: ShowcaseItemMenuActionsInput) {
    return [
      input.showCoverActions && input.canSetCover && input.onSetCover
        ? {
            icon: "cover",
            key: "cover",
            label: "Make this the cover",
            run: input.onSetCover,
          }
        : null,
      input.canClearCover && input.onClearCover
        ? {
            icon: "clear-cover",
            key: "clear-cover",
            label: "Clear the cover",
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
        danger: true,
        icon: "delete",
        key: "remove",
        label: input.isGrouping
          ? "Remove grouping…"
          : input.isCategory
            ? "Remove category…"
            : "Remove from showcase…",
        run: input.onRemove,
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
