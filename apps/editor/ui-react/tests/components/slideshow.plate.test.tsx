import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Slideshow from "../../src/components/slideshow";
import fixturesModule from "../support/fixtures";
import noop from "../support/noop";
import slideshowSupport from "./slideshow.support";

const { makeImage } = fixturesModule,
  {
    expectReloadedNextPlate,
    expectUnloadedFullPlate,
    note,
    required,
    slideshow,
  } = slideshowSupport,
  thumbFront = function thumbFront(path: string): ReturnType<typeof makeImage> {
    return makeImage({
      localPath: path,
      type: "front",
      variant: "thumbnail",
    });
  },
  fullFront = function fullFront(path: string): ReturnType<typeof makeImage> {
    return makeImage({
      localPath: path,
      type: "front",
      variant: "full",
    });
  },
  frontImageOverrides = function frontImageOverrides(): {
    readonly images: readonly ReturnType<typeof makeImage>[];
  } {
    return {
      images: [thumbFront("/front-thumb.jpg"), fullFront("/front-full.jpg")],
    };
  },
  expectLoadedPlate = function expectLoadedPlate(full: LockedElement): void {
    expect(full).toHaveClass("slide-plate-full--loaded");
    expect(document.querySelector(".image-loading-spinner")).toBeNull();
  },
  switchNote = function switchNote(
    id: number,
    denomination: string,
    prefix: string,
  ): ReturnType<typeof note> {
    return note({
      denomination,
      id,
      images: [
        thumbFront(`/${prefix}-thumb.jpg`),
        fullFront(`/${prefix}-full.jpg`),
      ],
    });
  },
  switchSlideshow = function switchSlideshow(
    notes: readonly ReturnType<typeof note>[],
    currentIndex: number,
  ): ReturnType<typeof Slideshow> {
    return (
      <Slideshow
        currentIndex={currentIndex}
        notes={notes}
        onChangeIndex={noop}
        onClose={noop}
      />
    );
  },
  pressEnterOnSummary = function pressEnterOnSummary(): void {
    const summary = required(
      document.querySelector<HTMLElement>(".scraped-details-more summary"),
    );
    summary.focus();
    fireEvent.keyDown(summary, { key: "Enter" });
  },
  frontPlateScenario = function frontPlateScenario(): void {
    slideshow({ noteOverrides: frontImageOverrides() });

    expect(
      screen.getByRole("img", { name: "1 Leu - P-1, Front" }),
    ).toHaveAttribute("src", "/front-thumb.jpg?v=2026-01-01T00%3A00%3A00Z");

    const full = required(document.querySelector(".slide-plate-full"));
    expectUnloadedFullPlate(full);

    fireEvent.load(full);

    expectLoadedPlate(full);

    expect(document.querySelectorAll(".slide-thumb-btn")).toHaveLength(2);
    expect(document.querySelector(".slide-empty-state")).toBeNull();
  },
  switchNotesScenario = function switchNotesScenario(): void {
    const first = switchNote(1, "1 Leu", "front"),
      second = switchNote(2, "5 Lei", "next"),
      { rerender } = render(switchSlideshow([first, second], 0)),
      firstFull = required(document.querySelector(".slide-plate-full"));
    fireEvent.load(firstFull);

    rerender(switchSlideshow([first, second], 1));

    expectReloadedNextPlate(firstFull);
  },
  popoverScanScenario = async function popoverScanScenario(): Promise<void> {
    const decode = vi.fn<() => Promise<void>>().mockResolvedValue();
    HTMLImageElement.prototype.decode = decode;

    try {
      slideshow({
        noteOverrides: frontImageOverrides(),
        properties: { previewKind: "front" },
      });

      await waitFor(() => {
        expect(document.querySelector(".image-popover-full")).toHaveAttribute(
          "src",
          "/front-full.jpg?v=2026-01-01T00%3A00%3A00Z",
        );
      });
    } finally {
      Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
    }
  },
  pausedPlateScenario = function pausedPlateScenario(): void {
    slideshow({
      noteOverrides: frontImageOverrides(),
      properties: { previewKind: "front" },
    });

    expect(document.querySelector(".image-popover-overlay")).not.toBeNull();
    expect(document.querySelector(".slide-plate-thumb")).not.toBeNull();
    expect(document.querySelector(".slide-plate-full")).toBeNull();
  },
  scrapedSummaryScenario = function scrapedSummaryScenario(): void {
    const onOpenPreview = vi.fn<() => void>();

    slideshow({
      noteOverrides: {
        scraped_data: {
          cert_no: "12345",
          source_url: "https://www.pmgnotes.com/certlookup/12345",
        },
      },
      properties: { onOpenPreview },
    });

    pressEnterOnSummary();

    expect(onOpenPreview).not.toHaveBeenCalled();
  },
  registerPlateTests = function registerPlateTests(): void {
    test("a front plate paints its thumbnail before the full scan loads", () => {
      expect.hasAssertions();

      frontPlateScenario();
    });

    test("switching notes returns to the new thumbnail until its full scan loads", () => {
      expect.hasAssertions();

      switchNotesScenario();
    });

    test("the popover keeps the full scan while the room paints a preview", async () => {
      expect.hasAssertions();

      await popoverScanScenario();
    });
  },
  registerPreviewTests = function registerPreviewTests(): void {
    test("an unloaded full plate pauses while the preview covers the room", () => {
      expect.hasAssertions();

      pausedPlateScenario();
    });

    test("enter on the scraped-details summary does not open the preview", () => {
      expect.hasAssertions();

      scrapedSummaryScenario();
    });
  };

describe("slideshow slide card", () => {
  registerPlateTests();
  registerPreviewTests();
});
