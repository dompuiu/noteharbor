import type { ActionMenuItem } from "../lib/showcase-screen";
import type DomainTypes from "../types/domain";

interface ShowcaseActionItemsOptions {
  readonly deleting: boolean;
  readonly onDelete: () => void;
  readonly onRename: () => void;
  readonly showcase: DomainTypes.Showcase | undefined;
}

const renameActionItemSolid = function renameActionItemSolid(
    onRenameSolid: () => void,
  ): ActionMenuItem {
    return {
      icon: "edit",
      key: "rename",
      label: "Rename",
      onSelect: onRenameSolid,
    };
  },
  deleteActionItemSolid = function deleteActionItemSolid(
    isDeletingSolid: boolean,
    onDeleteSolid: () => void,
  ): ActionMenuItem {
    return {
      danger: true,
      disabled: isDeletingSolid,
      icon: "delete",
      key: "delete",
      label: "Delete showcase…",
      onSelect: onDeleteSolid,
      separated: true,
    };
  },
  showcaseActionItemsForSolid = function showcaseActionItemsForSolid({
    deleting: deletingSolid,
    onDelete: onDeleteSolid,
    onRename: onRenameSolid,
    showcase: showcaseSolid,
  }: ShowcaseActionItemsOptions): readonly ActionMenuItem[] {
    if (!showcaseSolid) {
      return [];
    }
    return [
      renameActionItemSolid(onRenameSolid),
      deleteActionItemSolid(deletingSolid, onDeleteSolid),
    ];
  },
  slideshowTitleForSolid = function slideshowTitleForSolid(
    isSlideshowReadySolid: boolean,
  ): string {
    if (isSlideshowReadySolid) {
      return "Show the notes you own as a slideshow";
    }
    return "Add an owned note to start a slideshow";
  },
  showcaseScreenHelpersModuleSolid = {
    showcaseActionItemsFor: showcaseActionItemsForSolid,
    slideshowTitleFor: slideshowTitleForSolid,
  };

export default showcaseScreenHelpersModuleSolid;
