import { fireEvent, type render, screen, within } from "@testing-library/react";
import domTypeGuards from "../../src/lib/dom-guards";
import { expect } from "vitest";
import imagePopoverSupport from "./image-popover.support";

const { BACK_1, BACK_THUMB_1, finishDecode, popover, zoomLevel } =
    imagePopoverSupport,
  expectDialogHeader = function expectDialogHeader(
    dialog: LockedElement,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByRole("heading", {
        level: 2,
        name: "1 leu - 100",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "1 leu - 100, Front" }),
    ).toBeInTheDocument();
    // The note label is the topbar's first line, with no eyebrow above it.
    expect(
      dialog.querySelector(":scope .image-popover-topbar .eyebrow"),
    ).toBeNull();
  },
  expectDialogIdentity = function expectDialogIdentity(): Element | null {
    const dialog = screen.getByRole("dialog", { name: "1 leu - 100" }),
      announcer = dialog.querySelector(
        '.image-popover-announcer[role="status"]',
      );

    expectDialogHeader(dialog);

    expect(announcer).toHaveAttribute("role", "status");
    expect(announcer).toHaveTextContent("1 leu - 100, Front, image 1 of 3");

    return announcer;
  },
  exerciseDialogAnnouncements = async function exerciseDialogAnnouncements(
    rerender: ReturnType<typeof render>["rerender"],
  ): Promise<void> {
    const announcer = expectDialogIdentity();

    rerender(popover({ side: "back", src: BACK_1, thumb: BACK_THUMB_1 }));
    await finishDecode(BACK_1);

    expect(announcer).toHaveTextContent("1 leu - 100, Back, image 1 of 3");
  },
  exerciseSideToggle = function exerciseSideToggle(
    onSelectSide: () => void,
  ): void {
    const front = screen.getByRole("button", { name: "Front" }),
      back = screen.getByRole("button", { name: "Back" });

    expect(front).toHaveAttribute("aria-pressed", "true");
    expect(back).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(back);

    expect(onSelectSide).toHaveBeenCalledWith("back");

    // The open side is not a switch away from itself.
    fireEvent.click(front);
  },
  exerciseMissingSideState = function exerciseMissingSideState(): void {
    const back = screen.getByRole("button", { name: "Back" });

    // `aria-disabled`, not disabled: the pressed state stays readable.
    expect(back).toHaveAttribute("aria-pressed", "true");
    expect(back).toHaveAttribute("aria-disabled", "true");
    expect(document.querySelector(".image-popover-empty-state")).not.toBeNull();
    expect(screen.queryByRole("group", { name: "Image zoom" })).toBeNull();

    fireEvent.click(back);
  },
  expectMissingPlateControls = function expectMissingPlateControls(): void {
    expect(document.querySelector(".image-popover-empty-state")).not.toBeNull();
    expect(screen.getByText("front-full.jpg")).toBeInTheDocument();
    // The note still claims the scan, so the zoom instrument stays on screen,
    // But there are no pixels to step through: the segments stay choices, the
    // 1:1 stop names the missing file, and the readout shows no scale.
    expect(
      screen.getByRole("group", { name: "Image zoom" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zoom in" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "1:1" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  },
  expectMissingPlateStatus = function expectMissingPlateStatus(): void {
    expect(screen.getByRole("button", { name: "1:1" })).toHaveAttribute(
      "title",
      "Image unavailable",
    );
    expect(zoomLevel()).toHaveTextContent("—");
    expect(screen.getByRole("button", { name: "Front" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getByRole("button", { name: "Edit note" }),
    ).toBeInTheDocument();
    expect(
      document.querySelector('.image-popover-announcer[role="status"]'),
    ).toHaveTextContent("image unavailable");
  },
  imagePopoverSideSupport = {
    exerciseDialogAnnouncements,
    exerciseMissingSideState,
    exerciseSideToggle,
    expectDialogIdentity,
    expectMissingPlateControls,
    expectMissingPlateStatus,
  };

export default imagePopoverSideSupport;
