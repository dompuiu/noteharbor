import type { ComponentProps, JSX } from "react";
import { expect, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import Slideshow from "../../src/components/slideshow";
import fixturesModule from "../support/fixtures";
import noop from "../support/noop";
import slideshowSupport from "./slideshow.support";

interface MissingSideController {
  readonly entries: readonly DomainTypes.Note[];
  readonly onClosePreview: (id: number) => void;
  readonly onEdit: (id: number) => void;
  readonly onMovePreview: (offset: number) => void;
  readonly rerender: (ui: LockedReactNode) => void;
}

interface PopoverQueries {
  readonly getByRole: typeof screen.getByRole;
  readonly queryByRole: typeof screen.queryByRole;
}

interface MissingSideSlideshowProperties {
  readonly entries: readonly DomainTypes.Note[];
  readonly onClosePreview: ComponentProps<typeof Slideshow>["onClosePreview"];
  readonly onEdit: ComponentProps<typeof Slideshow>["onEdit"];
  readonly onMovePreview: ComponentProps<typeof Slideshow>["onMovePreview"];
  readonly previewKind: ComponentProps<typeof Slideshow>["previewKind"];
}

const { makeImage } = fixturesModule,
  { naturalSize, note, plate, required } = slideshowSupport,
  NATURAL_WIDTH = 2000,
  NATURAL_HEIGHT = 1000,
  PLATE_WIDTH = 500,
  PLATE_HEIGHT = 250,
  WRAP_WIDTH = 800,
  WRAP_HEIGHT = 600,
  makeFullImage = function makeFullImage(
    path: string,
    type: "back" | "front",
  ): ReturnType<typeof makeImage> {
    return makeImage({ localPath: path, type, variant: "full" });
  },
  zoomPreviewNotes = function zoomPreviewNotes(): readonly DomainTypes.Note[] {
    return [
      note({
        id: 1,
        images: [
          makeFullImage("/front-full.jpg", "front"),
          makeFullImage("/back-full.jpg", "back"),
        ],
      }),
      note({
        id: 2,
        images: [makeFullImage("/second-full.jpg", "front")],
      }),
    ];
  },
  zoomPreviewAt = function zoomPreviewAt(
    notes: readonly DomainTypes.Note[],
    currentIndex: number,
    previewKind: string,
  ): JSX.Element {
    return (
      <Slideshow
        currentIndex={currentIndex}
        notes={notes}
        onChangeIndex={noop}
        onClose={noop}
        previewKind={previewKind}
      />
    );
  },
  configureZoomPlate = function configureZoomPlate(
    image: LockedHTMLImageElement,
  ): void {
    naturalSize(image, NATURAL_WIDTH, NATURAL_HEIGHT);
    Reflect.set(image, "getBoundingClientRect", () =>
      plate(PLATE_WIDTH, PLATE_HEIGHT),
    );
    required(
      document.querySelector<HTMLElement>(".image-popover-image-wrap"),
    ).getBoundingClientRect = (): DOMRect => plate(WRAP_WIDTH, WRAP_HEIGHT);
  },
  waitForPopoverImage =
    async function waitForPopoverImage(): Promise<HTMLImageElement> {
      const image = await waitFor(() => {
        const full = document.querySelector<HTMLImageElement>(
          ".image-popover-full",
        );

        expect(full).not.toBeNull();

        return full;
      });
      return required(image);
    },
  checkImageWidth = function checkImageWidth(
    image: LockedHTMLImageElement,
    width: string,
  ): void {
    expect(image.style.width).toBe(width);
  },
  expectZoomKeptAcrossFaces = async function expectZoomKeptAcrossFaces(
    notes: readonly DomainTypes.Note[],
  ): Promise<void> {
    const { rerender } = render(zoomPreviewAt(notes, 0, "front")),
      image = await waitForPopoverImage();

    configureZoomPlate(image);
    fireEvent.load(image);
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    checkImageWidth(image, "625px");

    // The same note's back face keeps the scale.
    rerender(zoomPreviewAt(notes, 0, "back"));
    checkImageWidth(image, "625px");

    // The next note starts again at Fit.
    rerender(zoomPreviewAt(notes, 1, "front"));
    checkImageWidth(image, "");
  },
  missingSideEntries =
    function missingSideEntries(): readonly DomainTypes.Note[] {
      return [
        note({
          id: 1,
          images: [
            makeImage({
              localPath: "/front-full.jpg",
              type: "front",
              variant: "full",
            }),
          ],
        }),
      ];
    },
  missingSideSlideshow = function missingSideSlideshow(
    properties: MissingSideSlideshowProperties,
  ): JSX.Element {
    return (
      <Slideshow
        currentIndex={0}
        notes={properties.entries}
        onChangeIndex={noop}
        onClose={noop}
        onClosePreview={properties.onClosePreview}
        onEdit={properties.onEdit}
        onMovePreview={properties.onMovePreview}
        previewKind={properties.previewKind}
      />
    );
  },
  renderMissingSidePreview = function renderMissingSidePreview(
    properties: MissingSideSlideshowProperties,
  ): ReturnType<typeof render> {
    return render(missingSideSlideshow(properties));
  },
  setupMissingSidePreview =
    function setupMissingSidePreview(): MissingSideController {
      const onClosePreview = vi.fn<(id: number) => void>(),
        onEdit = vi.fn<(id: number) => void>(),
        onMovePreview = vi.fn<(offset: number) => void>(),
        entries = missingSideEntries(),
        rendered = renderMissingSidePreview({
          entries,
          onClosePreview,
          onEdit,
          onMovePreview,
          previewKind: "front",
        });
      return {
        entries,
        onClosePreview,
        onEdit,
        onMovePreview,
        rerender: rendered.rerender,
      };
    },
  requirePopover = function requirePopover(): PopoverQueries {
    return within(
      required(document.querySelector<HTMLElement>(".image-popover-overlay")),
    );
  },
  expectMissingSideFront = function expectMissingSideFront(
    controller: MissingSideController,
  ): void {
    expect(document.querySelector(".note-counter-value")).toHaveTextContent(
      "1 / 2",
    );

    fireEvent.click(
      requirePopover().getByRole("button", { name: "Show next image" }),
    );

    expect(controller.onMovePreview).toHaveBeenCalledWith(1);
  },
  expectMissingSideBackControl = function expectMissingSideBackControl(
    popover: ReturnType<typeof requirePopover>,
    controller: MissingSideController,
  ): void {
    const back = popover.getByRole("button", { name: "Back" });

    expect(back).toHaveAttribute("aria-pressed", "true");
    expect(back).toHaveAttribute("aria-disabled", "true");

    fireEvent.click(popover.getByRole("button", { name: "Edit note" }));

    expect(controller.onClosePreview).toHaveBeenCalledWith(1);
    expect(controller.onEdit).toHaveBeenCalledWith(1);
  },
  expectMissingSideBackInert = function expectMissingSideBackInert(
    controller: MissingSideController,
  ): void {
    controller.rerender(
      missingSideSlideshow({
        entries: controller.entries,
        onClosePreview: controller.onClosePreview,
        onEdit: controller.onEdit,
        onMovePreview: controller.onMovePreview,
        previewKind: "back",
      }),
    );

    const popover = requirePopover();

    expect(document.querySelector(".image-popover-empty-state")).not.toBeNull();
    expect(popover.queryByRole("group", { name: "Image zoom" })).toBeNull();

    expectMissingSideBackControl(popover, controller);
  },
  slideshowPopoverSupport = {
    expectMissingSideBackInert,
    expectMissingSideFront,
    expectZoomKeptAcrossFaces,
    requirePopover,
    setupMissingSidePreview,
    zoomPreviewNotes,
  };

export default slideshowPopoverSupport;
