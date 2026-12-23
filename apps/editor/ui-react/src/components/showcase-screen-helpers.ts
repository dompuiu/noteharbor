import type { ActionMenuItem } from "../lib/showcase-screen";
import type DomainTypes from "../types/domain";

const showcaseActionItemsFor = function showcaseActionItemsFor({
    deleting,
    onDelete,
    onRename,
    showcase,
  }: {
    readonly deleting: boolean;
    readonly onDelete: () => void;
    readonly onRename: () => void;
    readonly showcase: DomainTypes.Showcase | undefined;
  }): readonly ActionMenuItem[] {
    if (!showcase) {
      return [];
    }

    return [
      {
        icon: "edit",
        key: "rename",
        label: "Rename",
        onSelect: onRename,
      },
      {
        danger: true,
        disabled: deleting,
        icon: "delete",
        key: "delete",
        label: "Delete showcase…",
        onSelect: onDelete,
        separated: true,
      },
    ];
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
