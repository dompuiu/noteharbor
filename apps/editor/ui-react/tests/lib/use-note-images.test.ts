import { act, renderHook } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import noteFormModule, { type ImageSlot } from "../../src/lib/note-form";
import type DomainTypes from "../../src/types/domain";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import useNoteImages from "../../src/lib/use-note-images";

var { makeImage, makeNote } = fixturesModule,
  { imageSlots } = noteFormModule;

const requireImageSlot = function requireImageSlot(key: string): ImageSlot {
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
  showLoadedNotePreview = function showLoadedNotePreview(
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
  expectThumbnailUploadAndDelete = function expectThumbnailUploadAndDelete(
    result: NoteImagesHandle,
    file: LockedFile,
  ): void {
    act(() => {
      result.current.setGeneratedThumbnail("front", true);
    });
    act(() => {
      result.current.setSlotFile(frontThumb, file);
    });

    expect(result.current.generatedThumbnails.front).toBe(false);
    expect(result.current.pendingImages.image_front_thumbnail).toBe(file);

    act(() => {
      result.current.setGeneratedThumbnail("front", true);
    });
    act(() => {
      result.current.markSlotDeleted(frontThumb);
    });

    expect(result.current.generatedThumbnails.front).toBe(false);
    expect(result.current.deletedSlots.image_front_thumbnail).toBe(true);
  };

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

describe("useNoteImages previews", () => {
  test("clears scraped images only when present", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = renderHook(() =>
        useNoteImages({ denomination: "20 lei" }),
      );

      act(() => {
        result.current.setPendingScrapedImages({
          image_back_full: "/back.jpg",
          image_front_full: "/front.jpg",
        });
      });
      act(() => {
        result.current.clearScrapedImage("image_front_full");
      });

      expect(result.current.pendingScrapedImages).toStrictEqual({
        image_back_full: "/back.jpg",
      });

      act(() => {
        result.current.clearScrapedImage("missing");
      });

      expect(result.current.pendingScrapedImages).toStrictEqual({
        image_back_full: "/back.jpg",
      });
    });
  });

  test("shows, moves, and selects image preview pages", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = renderHook(() =>
        useNoteImages({ denomination: "20 lei" }),
      );

      expectInitialPreviewUnavailable(result);
      showLoadedNotePreview(result);
      act(() => {
        result.current.moveImagePreview(1);
      });

      expect(result.current.imagePreviewKey).toBe("image_back_full");

      act(() => {
        result.current.selectImagePreviewSide("front");
      });

      expect(result.current.imagePreviewKey).toBe("image_front_full");

      act(() => {
        result.current.selectImagePreviewSide("missing");
      });

      expect(result.current.imagePreviewKey).toBe("image_front_full");
    });
  });

  test("removing the previewed image clears the preview key", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result, trigger } = renderTriggeredNoteImages();

      act(() => {
        result.current.loadNote(
          makeNote({
            images: [
              makeImage({
                localPath: "/f.jpg",
                type: "front",
                variant: "full",
              }),
            ],
          }),
        );
      });
      act(() => {
        result.current.openImagePreview(frontFull, trigger);
      });

      expect(result.current.imagePreviewKey).toBe("image_front_full");

      act(() => {
        result.current.markSlotDeleted(frontFull);
      });

      expect(result.current.imagePreviewKey).toBeUndefined();

      trigger.remove();
    });
  });
});

describe("useNoteImages slot edits", () => {
  test("ignores invalid files and tracks thumbnail uploads and deletes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = renderHook(() =>
          useNoteImages({ denomination: "20 lei" }),
        ),
        file = new File(["x"], "front.png", { type: "image/png" });

      expectInvalidImageIgnored(result);
      expectThumbnailUploadAndDelete(result, file);
      act(() => {
        result.current.undoSlotDelete(frontThumb);
      });

      expect(result.current.deletedSlots.image_front_thumbnail).toBe(false);
    });
  });

  test("resets every draft image field", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { result } = renderHook(() =>
        useNoteImages({ denomination: "20 lei" }),
      );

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
    });
  });
});
