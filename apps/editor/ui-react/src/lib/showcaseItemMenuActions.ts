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
// replacement note. Each line is one capability; a missing callback means the
// action does not exist.
function noteActions(p: ShowcaseItemMenuActionsInput) {
  return [
    p.owned != null && p.onToggleOwned
      ? {
          key: "ownership",
          label: p.owned
            ? "Mark this note as not owned"
            : "Mark this note owned",
          icon: p.owned ? "check-circle" : "circle",
          run: p.onToggleOwned,
        }
      : null,
    p.onEditNote
      ? {
          key: "edit-note",
          label: "Edit note…",
          icon: "edit",
          run: p.onEditNote,
        }
      : null,
    (p.siblingCount ?? 0) > 0 && p.onOpenSiblings
      ? {
          key: "siblings",
          label: `Siblings (${p.siblingCount})…`,
          icon: "siblings",
          run: p.onOpenSiblings,
        }
      : null,
    p.isNote && p.onReplaceNote
      ? {
          key: "replace-note",
          label: "Replace with a note…",
          icon: "replace",
          run: p.onReplaceNote,
        }
      : null,
  ];
}

// The three "add after" entries, shared by every card.
function addActions(p: ShowcaseItemMenuActionsInput) {
  return [
    p.onAddNote
      ? {
          key: "note",
          label: "Add note after",
          icon: "note-add",
          run: p.onAddNote,
        }
      : null,
    p.onAddCatalogShell
      ? {
          key: "shell",
          label: "Add placeholder after",
          icon: "shell-add",
          run: p.onAddCatalogShell,
        }
      : null,
    p.onAddGrouping
      ? {
          key: "grouping",
          label: "Add grouping after",
          icon: "group-add",
          run: p.onAddGrouping,
        }
      : null,
  ];
}

// Opening, renaming, replacing a shell and duplicating a container.
function containerActions(p: ShowcaseItemMenuActionsInput) {
  return [
    p.isGrouping && p.onOpen
      ? { key: "open", label: "Open grouping", icon: "open", run: p.onOpen }
      : null,
    p.isGrouping && p.onRename
      ? {
          key: "rename",
          label: "Rename grouping…",
          icon: "edit",
          run: p.onRename,
        }
      : p.isCategory && p.onRename
        ? {
            key: "rename",
            label: "Rename category…",
            icon: "edit",
            run: p.onRename,
          }
        : null,
    p.isShell && p.onReplaceShell
      ? {
          key: "replace",
          label: "Replace with a note…",
          icon: "replace",
          run: p.onReplaceShell,
        }
      : null,
    p.isShell && p.onEditDetails
      ? {
          key: "details",
          label: "Edit details…",
          icon: "details",
          run: p.onEditDetails,
        }
      : null,
    (p.isCategory || p.isGrouping) && p.onDuplicate
      ? {
          key: "duplicate",
          label: "Duplicate to showcase…",
          icon: "copy",
          run: p.onDuplicate,
          disabled: !p.canDuplicate,
        }
      : null,
  ];
}

// The sibling order and the one-level step out.
function moveActions(p: ShowcaseItemMenuActionsInput) {
  return [
    p.onMoveUp
      ? {
          key: "move-up",
          label: "Move up",
          icon: "arrow-up",
          run: p.onMoveUp,
          disabled: !p.canMoveUp,
        }
      : null,
    p.onMoveDown
      ? {
          key: "move-down",
          label: "Move down",
          icon: "arrow-down",
          run: p.onMoveDown,
          disabled: !p.canMoveDown,
        }
      : null,
    p.onMoveOut
      ? {
          key: "move-out",
          label: "Move out one level",
          icon: "source",
          run: p.onMoveOut,
        }
      : null,
    p.onMoveInto
      ? {
          key: "move-into",
          label: "Move into…",
          icon: "move",
          run: p.onMoveInto,
        }
      : null,
  ];
}

function coverActions(p: ShowcaseItemMenuActionsInput) {
  return [
    p.showCoverActions && p.canSetCover && p.onSetCover
      ? {
          key: "cover",
          label: "Make this the cover",
          icon: "cover",
          run: p.onSetCover,
        }
      : null,
    p.canClearCover && p.onClearCover
      ? {
          key: "clear-cover",
          label: "Clear the cover",
          icon: "clear-cover",
          run: p.onClearCover,
        }
      : null,
  ];
}

function removeAction(p: ShowcaseItemMenuActionsInput) {
  if (!p.onRemove) {
    return [];
  }

  return [
    {
      key: "remove",
      label: p.isGrouping
        ? "Remove grouping…"
        : p.isCategory
          ? "Remove category…"
          : "Remove from showcase…",
      icon: "delete",
      run: p.onRemove,
      danger: true,
    },
  ];
}

// The per-item actions menu, in display order: the card's own note actions,
// the add entries, container and shell actions, movement, cover and removal.
export function buildShowcaseItemActions(
  props: ShowcaseItemMenuActionsInput,
): ShowcaseMenuItemAction[] {
  const candidates: Array<ShowcaseMenuItemAction | null> = [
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
}
