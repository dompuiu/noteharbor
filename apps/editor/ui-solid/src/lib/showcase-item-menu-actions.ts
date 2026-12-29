import type ShowcaseItemMenuActionTypes from "./showcase-item-menu-action-types";
import showcaseItemMenuListActionsModule from "./showcase-item-menu-list-actions";
import showcaseItemMenuNoteActionsModule from "./showcase-item-menu-note-actions";

type ShowcaseItemMenuActionsInput =
  ShowcaseItemMenuActionTypes["showcaseItemMenuActionsInput"];
type ShowcaseMenuItemAction =
  ShowcaseItemMenuActionTypes["showcaseMenuItemAction"];

// The per-item actions menu, in display order: the card's own note actions,
// The add entries, container and shell actions, movement, cover and removal.
const {
    containerActions: containerActionsSolid,
    noteActions: noteActionsSolid,
  } = showcaseItemMenuNoteActionsModule,
  {
    addActions: addActionsSolid,
    coverActions: coverActionsSolid,
    moveActions: moveActionsSolid,
    removeAction: removeActionSolid,
  } = showcaseItemMenuListActionsModule,
  buildShowcaseItemActionsSolid = function buildShowcaseItemActionsSolid(
    propertiesSolid: ShowcaseItemMenuActionsInput,
  ): readonly ShowcaseMenuItemAction[] {
    return [
      ...noteActionsSolid(propertiesSolid),
      ...addActionsSolid(propertiesSolid),
      ...containerActionsSolid(propertiesSolid),
      ...moveActionsSolid(propertiesSolid),
      ...coverActionsSolid(propertiesSolid),
      ...removeActionSolid(propertiesSolid),
    ];
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { ShowcaseItemMenuActionsInput };

export default buildShowcaseItemActionsSolid;
