import noteFormModule, { type ImageSlot } from "../../lib/note-form";
import type ReadonlyNoteImages from "./note-image-slot-types";

interface SlotActionItem {
  readonly danger?: boolean;
  readonly disabled?: boolean;
  readonly icon: string;
  readonly key: string;
  readonly label: string;
  readonly onSelect: () => void;
  readonly separated?: boolean;
}

interface BuildSlotActionsOptions {
  readonly hasExistingImage: boolean;
  readonly hasPendingFile: boolean;
  readonly hasPendingImage: boolean;
  readonly images: ReadonlyNoteImages;
  readonly isDeleted: boolean;
  readonly scrapedImageUrl: string | undefined;
  readonly slot: ImageSlot;
  readonly slotName: string;
}

interface SlotMetaOptions {
  readonly hasExistingImage: boolean;
  readonly hasPendingImage: boolean;
  readonly isDeleted: boolean;
  readonly origin: string | undefined;
}

const { slotOriginLabel } = noteFormModule,
  slotMetaText = function slotMetaText(options: SlotMetaOptions): string {
    if (options.isDeleted) {
      return "Will delete";
    }
    if (options.hasPendingImage) {
      return "New image ready";
    }
    if (options.hasExistingImage) {
      return slotOriginLabel(options.origin);
    }
    return "";
  },
  createClearAction = function createClearAction(
    options: BuildSlotActionsOptions,
  ): SlotActionItem {
    return {
      disabled: !options.hasPendingFile,
      icon: "",
      key: "clear",
      label: `Clear new file for ${options.slotName}`,
      onSelect: (): void => {
        options.images.clearSlotFile(options.slot);
      },
    };
  },
  createDiscardScrapedAction = function createDiscardScrapedAction(
    options: BuildSlotActionsOptions,
  ): SlotActionItem {
    return {
      icon: "",
      key: "discard-scraped",
      label: `Discard scraped file for ${options.slotName}`,
      onSelect: (): void => {
        options.images.clearScrapedImage(options.slot.key);
      },
    };
  },
  buildScrapedActions = function buildScrapedActions(
    options: BuildSlotActionsOptions,
  ): readonly SlotActionItem[] {
    if (
      options.scrapedImageUrl === undefined ||
      options.scrapedImageUrl === "" ||
      options.hasPendingFile
    ) {
      return [];
    }
    return [createDiscardScrapedAction(options)];
  },
  createDeleteAction = function createDeleteAction(
    options: BuildSlotActionsOptions,
  ): SlotActionItem {
    return {
      danger: true,
      disabled: !options.hasExistingImage && !options.hasPendingImage,
      icon: "",
      key: "delete",
      label: `Delete ${options.slotName}`,
      onSelect: (): void => {
        options.images.markSlotDeleted(options.slot);
      },
      separated: true,
    };
  },
  createUndoAction = function createUndoAction(
    options: BuildSlotActionsOptions,
  ): SlotActionItem {
    return {
      disabled: !options.isDeleted,
      icon: "",
      key: "undo",
      label: `Undo delete of ${options.slotName}`,
      onSelect: (): void => {
        options.images.undoSlotDelete(options.slot);
      },
    };
  },
  buildSlotActions = function buildSlotActions(
    options: BuildSlotActionsOptions,
  ): readonly SlotActionItem[] {
    return [
      createClearAction(options),
      ...buildScrapedActions(options),
      createDeleteAction(options),
      createUndoAction(options),
    ];
  },
  noteImageSlotActionsModule = {
    buildSlotActions,
    slotMetaText,
  };

export default noteImageSlotActionsModule;
