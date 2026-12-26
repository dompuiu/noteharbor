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
  } = slideshowPopoverSupport,
  faceNote = function faceNote(): ReturnType<typeof note> {
    return note({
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
    });
  },
  renderPreview = function renderPreview(
    entries: readonly ReturnType<typeof note>[],
    onMovePreview: (offset: number) => void,
    previewKind: "back" | "front",
  ): ReturnType<typeof Slideshow> {
    return (
      <Slideshow
        currentIndex={0}
        notes={entries}
        onChangeIndex={vi.fn<() => void>()}
        onClose={vi.fn<() => void>()}
        onMovePreview={onMovePreview}
        previewKind={previewKind}
      />
    );
  },
  zoomFacesScenario = async function zoomFacesScenario(): Promise<void> {
    const decode = vi.fn<() => Promise<void>>().mockResolvedValue();
    HTMLImageElement.prototype.decode = decode;

    try {
      await expectZoomKeptAcrossFaces(zoomPreviewNotes());
    } finally {
      Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
    }
  },
  sideToggleScenario = async function sideToggleScenario(): Promise<void> {
    const onMovePreview = vi.fn<() => void>(),
      entries = [faceNote()],
      { rerender } = render(renderPreview(entries, onMovePreview, "front"));

    fireEvent.click(requirePopover().getByRole("button", { name: "Back" }));

    expect(onMovePreview).toHaveBeenCalledWith(1);

    rerender(renderPreview(entries, onMovePreview, "back"));

    fireEvent.click(requirePopover().getByRole("button", { name: "Front" }));

    // A second move inside the pacing interval lands on the trailing edge.
    await waitFor(() => {
      expect(onMovePreview).toHaveBeenLastCalledWith(-1);
    });
  },
  missingSideScenario = function missingSideScenario(): void {
    const controller = setupMissingSidePreview();

    // The slideshow keeps both flat slots even though the note has one image,
    // So the missing back is still a page the counter and arrows reach.
    expectMissingSideFront(controller);
    expectMissingSideBackInert(controller);
  };

describe("image popover over the slideshow", () => {
  test("keeps the zoom across a note's faces and resets on the next note", async () => {
    expect.hasAssertions();

    await zoomFacesScenario();
  });

  test("the side toggle pages to the note's other face", async () => {
    expect.hasAssertions();

    await sideToggleScenario();
  });

  test("a missing side shows the empty state and an inert side toggle", () => {
    expect.hasAssertions();

    missingSideScenario();
  });
});
