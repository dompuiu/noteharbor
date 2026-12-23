import type { Dispatch, SetStateAction } from "react";
import type DomainTypes from "../../types/domain";
import type { ImageSlot } from "../../lib/note-form";

export default interface ReadonlyNoteImages {
  readonly activePasteSlot: string | undefined;
  readonly clearScrapedImage: (slotKey: string) => void;
  readonly clearSlotFile: (slot: ImageSlot) => void;
  readonly currentImages: readonly DomainTypes.ImageRecord[];
  readonly deletedSlots: Readonly<Record<string, boolean | undefined>>;
  readonly generatedThumbnails: Readonly<Record<ImageSlot["type"], boolean>>;
  readonly imagePreviews: Readonly<Record<string, string>>;
  readonly markSlotDeleted: (slot: ImageSlot) => void;
  readonly openImagePreview: (
    slot: ImageSlot,
    trigger: LockedHTMLButtonElement,
  ) => void;
  readonly pendingImages: Readonly<Record<string, LockedFile | undefined>>;
  readonly pendingScrapedImages: Readonly<Record<string, string | undefined>>;
  readonly setActivePasteSlot: Dispatch<SetStateAction<string | undefined>>;
  readonly setGeneratedThumbnail: (
    type: ImageSlot["type"],
    isChecked: boolean,
  ) => void;
  readonly setSlotFile: (slot: ImageSlot, file: LockedFile | undefined) => void;
  readonly slotPreviewSrc: (slot: ImageSlot | undefined) => string;
  readonly undoSlotDelete: (slot: ImageSlot) => void;
}
