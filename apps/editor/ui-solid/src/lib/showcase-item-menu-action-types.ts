/* oxlint-disable eslint/capitalized-comments, unicorn-js/no-adjacent-block-comments -- The showcase-item-menu-action-types module keeps the ported React structure and co-located handlers. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
/* jscpd:ignore-start */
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

export default interface ShowcaseItemMenuActionTypes {
  readonly showcaseItemMenuActionsInput: ShowcaseItemMenuActionsInput;
  readonly showcaseMenuItemAction: ShowcaseMenuItemAction;
}
/* jscpd:ignore-end */
