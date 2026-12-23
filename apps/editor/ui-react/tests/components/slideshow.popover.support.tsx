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

const { makeImage } = fixturesModule,
  { naturalSize, note, plate, required } = slideshowSupport,
  NATURAL_WIDTH = 2000,
  NATURAL_HEIGHT = 1000,
  PLATE_WIDTH = 500,
  PLATE_HEIGHT = 250,
  WRAP_WIDTH = 800,
  WRAP_HEIGHT = 600,
  zoomPreviewNotes = function zoomPreviewNotes(): readonly DomainTypes.Note[] {
    return [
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
      note({
        id: 2,
        images: [
          makeImage({
            localPath: "/second-full.jpg",
            type: "front",
            variant: "full",
          }),
        ],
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
        onChangeIndex={() => {}}
        onClose={() => {}}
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
  expectZoomKeptAcrossFaces = async function expectZoomKeptAcrossFaces(
    notes: readonly DomainTypes.Note[],
  ): Promise<void> {
    const { rerender } = render(zoomPreviewAt(notes, 0, "front")),
      image = required(
        await waitFor(() => {
          const full = document.querySelector<HTMLImageElement>(
            ".image-popover-full",
          );

          expect(full).not.toBeNull();

          return full;
        }),
      );

    configureZoomPlate(image);
    fireEvent.load(image);
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));

    expect(image.style.width).toBe("625px");

    // The same note's back face keeps the scale.
    rerender(zoomPreviewAt(notes, 0, "back"));

    expect(image.style.width).toBe("625px");

    // The next note starts again at Fit.
    rerender(zoomPreviewAt(notes, 1, "front"));

    expect(image.style.width).toBe("");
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
  missingSideSlideshow = function missingSideSlideshow({
    entries,
    onClosePreview,
    onEdit,
    onMovePreview,
    previewKind,
  }: {
    readonly entries: readonly DomainTypes.Note[];
    readonly onClosePreview: ComponentProps<typeof Slideshow>["onClosePreview"];
    readonly onEdit: ComponentProps<typeof Slideshow>["onEdit"];
    readonly onMovePreview: ComponentProps<typeof Slideshow>["onMovePreview"];
    readonly previewKind: ComponentProps<typeof Slideshow>["previewKind"];
  }): JSX.Element {
    return (
      <Slideshow
        currentIndex={0}
        notes={entries}
        onChangeIndex={() => {}}
        onClose={() => {}}
        onClosePreview={onClosePreview}
        onEdit={onEdit}
        onMovePreview={onMovePreview}
        previewKind={previewKind}
      />
    );
  },
  setupMissingSidePreview =
    function setupMissingSidePreview(): MissingSideController {
      const onClosePreview = vi.fn((_id: number): void => {}),
        onEdit = vi.fn((_id: number): void => {}),
        onMovePreview = vi.fn((_offset: number): void => {}),
        entries = missingSideEntries(),
        rendered = render(
          missingSideSlideshow({
            entries,
            onClosePreview,
            onEdit,
            onMovePreview,
            previewKind: "front",
          }),
        );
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
