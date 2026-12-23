import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Slideshow from "../../src/components/slideshow";
import fixturesModule from "../support/fixtures";
import slideshowSupport from "./slideshow.support";

const { makeImage } = fixturesModule,
  {
    expectReloadedNextPlate,
    expectUnloadedFullPlate,
    note,
    required,
    slideshow,
  } = slideshowSupport;

describe("slideshow slide card", () => {
  test("a front plate paints its thumbnail before the full scan loads", () => {
    expect.hasAssertions();

    slideshow({
      noteOverrides: {
        images: [
          makeImage({
            localPath: "/front-thumb.jpg",
            type: "front",
            variant: "thumbnail",
          }),
          makeImage({
            localPath: "/front-full.jpg",
            type: "front",
            variant: "full",
          }),
        ],
      },
    });

    expect(
      screen.getByRole("img", { name: "1 Leu - P-1, Front" }),
    ).toHaveAttribute("src", "/front-thumb.jpg?v=2026-01-01T00%3A00%3A00Z");

    const full = required(document.querySelector(".slide-plate-full"));
    expectUnloadedFullPlate(full);

    fireEvent.load(full);

    expect(full).toHaveClass("slide-plate-full--loaded");
    expect(document.querySelector(".image-loading-spinner")).toBeNull();

    expect(document.querySelectorAll(".slide-thumb-btn")).toHaveLength(2);
    expect(document.querySelector(".slide-empty-state")).toBeNull();
  });

  test("switching notes returns to the new thumbnail until its full scan loads", () => {
    expect.hasAssertions();

    const first = note({
        id: 1,
        images: [
          makeImage({
            localPath: "/front-thumb.jpg",
            type: "front",
            variant: "thumbnail",
          }),
          makeImage({
            localPath: "/front-full.jpg",
            type: "front",
            variant: "full",
          }),
        ],
      }),
      second = note({
        denomination: "5 Lei",
        id: 2,
        images: [
          makeImage({
            localPath: "/next-thumb.jpg",
            type: "front",
            variant: "thumbnail",
          }),
          makeImage({
            localPath: "/next-full.jpg",
            type: "front",
            variant: "full",
          }),
        ],
      }),
      { rerender } = render(
        <Slideshow
          currentIndex={0}
          notes={[first, second]}
          onChangeIndex={() => {}}
          onClose={() => {}}
        />,
      ),
      firstFull = required(document.querySelector(".slide-plate-full"));
    fireEvent.load(firstFull);

    rerender(
      <Slideshow
        currentIndex={1}
        notes={[first, second]}
        onChangeIndex={() => {}}
        onClose={() => {}}
      />,
    );

    expectReloadedNextPlate(firstFull);
  });

  test("the popover keeps the full scan while the room paints a preview", async () => {
    expect.hasAssertions();

    const decode = vi.fn(async () => {});
    HTMLImageElement.prototype.decode = decode;

    try {
      slideshow({
        noteOverrides: {
          images: [
            makeImage({
              localPath: "/front-thumb.jpg",
              type: "front",
              variant: "thumbnail",
            }),
            makeImage({
              localPath: "/front-full.jpg",
              type: "front",
              variant: "full",
            }),
          ],
        },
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
  });

  test("an unloaded full plate pauses while the preview covers the room", () => {
    expect.hasAssertions();

    slideshow({
      noteOverrides: {
        images: [
          makeImage({
            localPath: "/front-thumb.jpg",
            type: "front",
            variant: "thumbnail",
          }),
          makeImage({
            localPath: "/front-full.jpg",
            type: "front",
            variant: "full",
          }),
        ],
      },
      properties: { previewKind: "front" },
    });

    expect(document.querySelector(".image-popover-overlay")).not.toBeNull();
    expect(document.querySelector(".slide-plate-thumb")).not.toBeNull();
    expect(document.querySelector(".slide-plate-full")).toBeNull();
  });

  test("enter on the scraped-details summary does not open the preview", () => {
    expect.hasAssertions();

    const onOpenPreview = vi.fn((): void => {});

    slideshow({
      noteOverrides: {
        scraped_data: {
          cert_no: "12345",
          source_url: "https://www.pmgnotes.com/certlookup/12345",
        },
      },
      properties: { onOpenPreview },
    });

    {
      const summary = required(
        document.querySelector<HTMLElement>(".scraped-details-more summary"),
      );
      summary.focus();
      fireEvent.keyDown(summary, { key: "Enter" });
    }

    expect(onOpenPreview).not.toHaveBeenCalled();
  });
});
