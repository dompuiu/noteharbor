import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, waitFor } from "@testing-library/react";
import Slideshow from "../../src/components/slideshow";
import fixturesModule from "../support/fixtures";
import slideshowPopoverSupport from "./slideshow.popover.support";
import slideshowSupport from "./slideshow.support";

const { makeImage } = fixturesModule,
  { note } = slideshowSupport,
  {
    expectMissingSideBackInert,
    expectMissingSideFront,
    expectZoomKeptAcrossFaces,
    requirePopover,
    setupMissingSidePreview,
    zoomPreviewNotes,
  } = slideshowPopoverSupport;

describe("image popover over the slideshow", () => {
  test("keeps the zoom across a note's faces and resets on the next note", async () => {
    expect.hasAssertions();

    const decode = vi.fn(async () => {});
    HTMLImageElement.prototype.decode = decode;

    try {
      await expectZoomKeptAcrossFaces(zoomPreviewNotes());
    } finally {
      Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
    }
  });

  test("the side toggle pages to the note's other face", async () => {
    expect.hasAssertions();

    const onMovePreview = vi.fn((): void => {}),
      entries = [
        note({
          id: 1,
          images: [
            makeImage({
              localPath: "/front-full.jpg",
              type: "front",
              variant: "full",
            }),
            makeImage({
              localPath: "/back-full.jpg",
              type: "back",
              variant: "full",
            }),
          ],
        }),
      ],
      { rerender } = render(
        <Slideshow
          currentIndex={0}
          notes={entries}
          onChangeIndex={() => {}}
          onClose={() => {}}
          onMovePreview={onMovePreview}
          previewKind="front"
        />,
      );

    fireEvent.click(requirePopover().getByRole("button", { name: "Back" }));

    expect(onMovePreview).toHaveBeenCalledWith(1);

    rerender(
      <Slideshow
        currentIndex={0}
        notes={entries}
        onChangeIndex={() => {}}
        onClose={() => {}}
        onMovePreview={onMovePreview}
        previewKind="back"
      />,
    );

    fireEvent.click(requirePopover().getByRole("button", { name: "Front" }));

    // A second move inside the pacing interval lands on the trailing edge.
    await waitFor(() => {
      expect(onMovePreview).toHaveBeenLastCalledWith(-1);
    });
  });

  test("a missing side shows the empty state and an inert side toggle", () => {
    expect.hasAssertions();

    const controller = setupMissingSidePreview();

    // The slideshow keeps both flat slots even though the note has one image,
    // So the missing back is still a page the counter and arrows reach.
    expectMissingSideFront(controller);
    expectMissingSideBackInert(controller);
  });
});
