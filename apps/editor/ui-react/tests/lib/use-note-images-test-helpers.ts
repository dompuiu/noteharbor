import { act, renderHook } from "@testing-library/react";
import { expect, vi } from "vitest";
import noteFormModule, { type ImageSlot } from "../../src/lib/note-form";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import useNoteImages from "../../src/lib/use-note-images";

interface NoteImagesViewController {
  readonly activePasteSlot: string | undefined;
  readonly clearScrapedImage: (slotKey: string) => void;
  readonly deletedSlots: Readonly<Record<string, boolean | undefined>>;
  readonly generatedThumbnails: {
    readonly back: boolean;
    readonly front: boolean;
  };
  readonly imagePreviewKey: string | undefined;
  readonly loadNote: (note: DomainTypes.Note) => void;
  readonly markSlotDeleted: (slot: ImageSlot) => void;
  readonly moveImagePreview: (offset: number) => void;
  readonly openImagePreview: (
    slot: ImageSlot,
    trigger: LockedHTMLButtonElement,
  ) => void;
  readonly pendingImages: Readonly<Record<string, LockedFile | undefined>>;
  readonly pendingScrapedImages: Readonly<Record<string, string | undefined>>;
  readonly reset: () => void;
  readonly selectImagePreviewSide: (type: string) => void;
  readonly setActivePasteSlot: (slotKey: string | undefined) => void;
  readonly setGeneratedThumbnail: (
    type: "front" | "back",
    isChecked: boolean,
  ) => void;
  readonly setPendingScrapedImages: (
    images: Readonly<Record<string, string | undefined>>,
  ) => void;
  readonly setSlotFile: (slot: ImageSlot, file: LockedFile | undefined) => void;
  readonly showImagePreview: (itemPosition: number) => boolean;
  readonly undoSlotDelete: (slot: ImageSlot) => void;
}

interface NoteImagesHandle {
  readonly current: NoteImagesViewController;
}

const { makeImage, makeNote } = fixturesModule,
  { imageSlots } = noteFormModule,
  requireImageSlot = function requireImageSlot(key: string): ImageSlot {
    const slot = imageSlots.find((candidate) => candidate.key === key);

    if (slot === undefined) {
      throw new Error(`Expected image slot ${key} to exist.`);
    }
    return slot;
  },
  frontFull = requireImageSlot("image_front_full"),
  frontThumb = requireImageSlot("image_front_thumbnail"),
  setupTest = function setupTest(): void {
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: vi.fn(() => "blob:preview"),
      revokeObjectURL: vi.fn(),
    });
  },
  expectInitialPreviewUnavailable = function expectInitialPreviewUnavailable(
    result: NoteImagesHandle,
  ): void {
    expect(result.current.showImagePreview(0)).toBe(false);

    act(() => {
      result.current.moveImagePreview(1);
    });
  },
  loadTwoSidedImages = function loadTwoSidedImages(
    result: NoteImagesHandle,
  ): void {
    act(() => {
      result.current.loadNote(
        makeNote({
          images: [
            makeImage({ localPath: "/f.jpg", type: "front", variant: "full" }),
            makeImage({ localPath: "/b.jpg", type: "back", variant: "full" }),
          ],
        }),
      );
    });
  },
  showLoadedNotePreview = function showLoadedNotePreview(
    result: NoteImagesHandle,
  ): void {
    loadTwoSidedImages(result);
    let isShown = false;

    act(() => {
      isShown = result.current.showImagePreview(0);
    });

    expect(isShown).toBe(true);
  },
  renderTriggeredNoteImages = function renderTriggeredNoteImages(): {
    result: NoteImagesHandle;
    trigger: HTMLButtonElement;
  } {
    const trigger = document.createElement("button");

    document.body.append(trigger);
    {
      const { result } = renderHook(() =>
        useNoteImages({ denomination: "20 lei" }),
      );

      return { result, trigger };
    }
  },
  expectInvalidImageIgnored = function expectInvalidImageIgnored(
    result: NoteImagesHandle,
  ): void {
    const invalid = new File(["x"], "front.txt", { type: "text/plain" });

    act(() => {
      result.current.setSlotFile(frontThumb, invalid);
    });

    expect(result.current.pendingImages).toStrictEqual({});
  },
  setFrontThumbnailGenerated = function setFrontThumbnailGenerated(
    result: NoteImagesHandle,
  ): void {
    act(() => {
      result.current.setGeneratedThumbnail("front", true);
    });
  },
  setFrontThumbnailFile = function setFrontThumbnailFile(
    result: NoteImagesHandle,
    file: LockedFile,
  ): void {
    act(() => {
      result.current.setSlotFile(frontThumb, file);
    });
  },
  expectThumbnailUploadAndDelete = function expectThumbnailUploadAndDelete(
    result: NoteImagesHandle,
    file: LockedFile,
  ): void {
    setFrontThumbnailGenerated(result);
    setFrontThumbnailFile(result, file);

    expect(result.current.generatedThumbnails.front).toBe(false);
    expect(result.current.pendingImages.image_front_thumbnail).toBe(file);

    setFrontThumbnailGenerated(result);
    act(() => {
      result.current.markSlotDeleted(frontThumb);
    });

    expect(result.current.generatedThumbnails.front).toBe(false);
    expect(result.current.deletedSlots.image_front_thumbnail).toBe(true);
  },
  renderNoteImages = function renderNoteImages(): {
    readonly result: NoteImagesHandle;
  } {
    return renderHook(() => useNoteImages({ denomination: "20 lei" }));
  },
  BACK_ONLY_SCRAPED_IMAGES = { image_back_full: "/back.jpg" },
  clearScrapedImageAndExpectBack = function clearScrapedImageAndExpectBack(
    result: NoteImagesHandle,
    slotKey: string,
  ): void {
    act(() => {
      result.current.clearScrapedImage(slotKey);
    });

    expect(result.current.pendingScrapedImages).toStrictEqual(
      BACK_ONLY_SCRAPED_IMAGES,
    );
  },
  testClearScrapedImages = function testClearScrapedImages(): void {
    const { result } = renderNoteImages();

    act(() => {
      result.current.setPendingScrapedImages({
        image_back_full: "/back.jpg",
        image_front_full: "/front.jpg",
      });
    });
    clearScrapedImageAndExpectBack(result, "image_front_full");
    clearScrapedImageAndExpectBack(result, "missing");
  },
  selectPreviewAndExpectFront = function selectPreviewAndExpectFront(
    result: NoteImagesHandle,
    side: string,
  ): void {
    act(() => {
      result.current.selectImagePreviewSide(side);
    });

    expect(result.current.imagePreviewKey).toBe("image_front_full");
  },
  testPreviewNavigation = function testPreviewNavigation(): void {
    const { result } = renderNoteImages();

    expectInitialPreviewUnavailable(result);
    showLoadedNotePreview(result);
    act(() => {
      result.current.moveImagePreview(1);
    });

    expect(result.current.imagePreviewKey).toBe("image_back_full");

    selectPreviewAndExpectFront(result, "front");
    selectPreviewAndExpectFront(result, "missing");
  },
  loadSingleFrontImage = function loadSingleFrontImage(
    result: NoteImagesHandle,
  ): void {
    act(() => {
      result.current.loadNote(
        makeNote({
          images: [
            makeImage({ localPath: "/f.jpg", type: "front", variant: "full" }),
          ],
        }),
      );
    });
  },
  testRemovePreviewedImage = function testRemovePreviewedImage(): void {
    const { result, trigger } = renderTriggeredNoteImages();

    loadSingleFrontImage(result);
    act(() => {
      result.current.openImagePreview(frontFull, trigger);
    });

    expect(result.current.imagePreviewKey).toBe("image_front_full");

    act(() => {
      result.current.markSlotDeleted(frontFull);
    });

    expect(result.current.imagePreviewKey).toBeUndefined();

    trigger.remove();
  },
  testSlotEdits = function testSlotEdits(): void {
    const { result } = renderNoteImages(),
      file = new File(["x"], "front.png", { type: "image/png" });

    expectInvalidImageIgnored(result);
    expectThumbnailUploadAndDelete(result, file);
    act(() => {
      result.current.undoSlotDelete(frontThumb);
    });

    expect(result.current.deletedSlots.image_front_thumbnail).toBe(false);
  },
  testResetDraftImages = function testResetDraftImages(): void {
    const { result } = renderNoteImages();

    act(() => {
      result.current.setActivePasteSlot("image_front_full");
      result.current.setGeneratedThumbnail("back", true);
      result.current.reset();
    });

    expect(result.current.activePasteSlot).toBeUndefined();
    expect(result.current.generatedThumbnails).toStrictEqual({
      back: false,
      front: false,
    });
  },
  useNoteImagesTestHelpersModule = {
    setupTest,
    testClearScrapedImages,
    testPreviewNavigation,
    testRemovePreviewedImage,
    testResetDraftImages,
    testSlotEdits,
  };

export default useNoteImagesTestHelpersModule;
