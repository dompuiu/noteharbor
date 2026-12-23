import type ShowcaseItemMenuActionTypes from "./showcase-item-menu-action-types";
import showcaseItemMenuListActionsModule from "./showcase-item-menu-list-actions";
import showcaseItemMenuNoteActionsModule from "./showcase-item-menu-note-actions";

type ShowcaseItemMenuActionsInput =
  ShowcaseItemMenuActionTypes["showcaseItemMenuActionsInput"];
type ShowcaseMenuItemAction =
  ShowcaseItemMenuActionTypes["showcaseMenuItemAction"];

// The per-item actions menu, in display order: the card's own note actions,
// The add entries, container and shell actions, movement, cover and removal.
const { containerActions, noteActions } = showcaseItemMenuNoteActionsModule,
  { addActions, coverActions, moveActions, removeAction } =
    showcaseItemMenuListActionsModule,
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
