import type { ActionMenuItem } from "../lib/showcase-screen";
import type DomainTypes from "../types/domain";

interface ShowcaseActionItemsOptions {
  readonly deleting: boolean;
  readonly onDelete: () => void;
  readonly onRename: () => void;
  readonly showcase: DomainTypes.Showcase | undefined;
}

const renameActionItem = function renameActionItem(
    onRename: () => void,
  ): ActionMenuItem {
    return {
      icon: "edit",
      key: "rename",
      label: "Rename",
      onSelect: onRename,
    };
  },
  deleteActionItem = function deleteActionItem(
    isDeleting: boolean,
    onDelete: () => void,
  ): ActionMenuItem {
    return {
      danger: true,
      disabled: isDeleting,
      icon: "delete",
      key: "delete",
      label: "Delete showcase…",
      onSelect: onDelete,
      separated: true,
    };
  },
  showcaseActionItemsFor = function showcaseActionItemsFor({
    deleting,
    onDelete,
    onRename,
    showcase,
  }: ShowcaseActionItemsOptions): readonly ActionMenuItem[] {
    if (!showcase) {
      return [];
    }
    return [renameActionItem(onRename), deleteActionItem(deleting, onDelete)];
  },
  slideshowTitleFor = function slideshowTitleFor(
    isSlideshowReady: boolean,
  ): string {
    if (isSlideshowReady) {
      return "Show the notes you own as a slideshow";
    }
    return "Add an owned note to start a slideshow";
  },
  showcaseScreenHelpersModule = {
    showcaseActionItemsFor,
    slideshowTitleFor,
  };

export default showcaseScreenHelpersModule;
