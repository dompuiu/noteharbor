import type { Dispatch, SetStateAction } from "react";
import { describe, expect, test, vi } from "vitest";
import type { ImageSlot } from "../../src/lib/note-form";
import type ReadonlyNoteImages from "../../src/components/note-form/note-image-slot-types";
import noteImageSlotActionsModule from "../../src/components/note-form/note-image-slot-actions";

interface InvokeOptions {
  readonly hasPendingFile: boolean;
  readonly scrapedImageUrl: string | undefined;
}

type ImageFns = Pick<
  ReadonlyNoteImages,
  | "clearScrapedImage"
  | "clearSlotFile"
  | "markSlotDeleted"
  | "openImagePreview"
  | "setActivePasteSlot"
  | "setGeneratedThumbnail"
  | "setSlotFile"
  | "slotPreviewSrc"
  | "undoSlotDelete"
>;

const { buildSlotActions } = noteImageSlotActionsModule,
  slot: ImageSlot = {
    key: "obverse",
    label: "Obverse",
    type: "front",
    variant: "full",
  },
  makeImageFns = function makeImageFns(): ImageFns {
    return {
      clearScrapedImage: vi.fn<(slotKey: string) => void>(),
      clearSlotFile: vi.fn<(slot: ImageSlot) => void>(),
      markSlotDeleted: vi.fn<(slot: ImageSlot) => void>(),
      openImagePreview: vi.fn<ReadonlyNoteImages["openImagePreview"]>(),
      setActivePasteSlot: vi.fn<Dispatch<SetStateAction<string | undefined>>>(),
      setGeneratedThumbnail:
        vi.fn<ReadonlyNoteImages["setGeneratedThumbnail"]>(),
      setSlotFile: vi.fn<ReadonlyNoteImages["setSlotFile"]>(),
      slotPreviewSrc: vi.fn<ReadonlyNoteImages["slotPreviewSrc"]>(() => ""),
      undoSlotDelete: vi.fn<(slot: ImageSlot) => void>(),
    };
  },
  makeImages = function makeImages(): ReadonlyNoteImages {
    return {
      ...makeImageFns(),
      activePasteSlot: undefined,
      currentImages: [],
      deletedSlots: {},
      generatedThumbnails: { back: false, front: false },
      imagePreviews: {},
      pendingImages: {},
      pendingScrapedImages: {},
    };
  },
  invoke = function invoke(
    images: ReadonlyNoteImages,
    key: string,
    options: Readonly<InvokeOptions>,
  ): void {
    buildSlotActions({
      hasExistingImage: false,
      hasPendingFile: options.hasPendingFile,
      hasPendingImage: options.hasPendingFile,
      images,
      isDeleted: false,
      scrapedImageUrl: options.scrapedImageUrl,
      slot,
      slotName: "Obverse",
    })
      .find((action) => action.key === key)
      ?.onSelect();
  };

describe("note image slot clear action", () => {
  test("invokes clearSlotFile for the slot", () => {
    expect.hasAssertions();

    const images = makeImages();

    invoke(images, "clear", {
      hasPendingFile: true,
      scrapedImageUrl: undefined,
    });

    expect(images.clearSlotFile).toHaveBeenCalledWith(slot);
  });
});

describe("note image slot discard-scraped action", () => {
  test("invokes clearScrapedImage for the slot key", () => {
    expect.hasAssertions();

    const images = makeImages();

    invoke(images, "discard-scraped", {
      hasPendingFile: false,
      scrapedImageUrl: "https://example.com/obverse.jpg",
    });

    expect(images.clearScrapedImage).toHaveBeenCalledWith("obverse");
  });
});
