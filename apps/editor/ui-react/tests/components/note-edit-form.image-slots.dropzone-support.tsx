import { type Mock, expect, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import domTypeGuards from "../../src/lib/dom-guards";

interface ClickRecorder {
  readonly mockClear: () => void;
}

const mockImageClick = function mockImageClick(): Mock<() => void> {
    return vi
      .spyOn(HTMLInputElement.prototype, "click")
      .mockImplementation(() => {});
  },
  expectSinglePickerClick = function expectSinglePickerClick(
    click: ClickRecorder,
  ): void {
    expect(click).toHaveBeenCalledTimes(1);

    click.mockClear();
  },
  assertEnterAndSpaceOpenPicker = async function assertEnterAndSpaceOpenPicker(
    user: UserEvent,
    click: ClickRecorder,
  ): Promise<void> {
    const dropzone = screen.getByRole("button", {
      name: "Choose or drop Back thumbnail image",
    });
    dropzone.focus();
    await user.keyboard("{Enter}");
    expectSinglePickerClick(click);

    await user.keyboard(" ");
    expectSinglePickerClick(click);

    await user.click(dropzone);

    expect(click).toHaveBeenCalledTimes(1);
  },
  expectDropzoneArmedForPaste = function expectDropzoneArmedForPaste(
    dropzone: LockedHTMLElement,
    click: ClickRecorder,
  ): void {
    expect(click).not.toHaveBeenCalled();
    expect(dropzone).toHaveFocus();
    expect(dropzone).toHaveClass("image-dropzone--active");
    expect(
      screen.getByText(
        "Press Ctrl/Cmd+V to paste, or click again to choose a file",
      ),
    ).toBeInTheDocument();
  },
  expectNewImageReady = async function expectNewImageReady(): Promise<void> {
    await expect(
      screen.findByText("New image ready"),
    ).resolves.toBeInTheDocument();
  },
  pasteFrontImage = function pasteFrontImage(
    dropzone: LockedHTMLElement,
  ): void {
    fireEvent.paste(domTypeGuards.requireElement(dropzone), {
      clipboardData: {
        items: [
          {
            getAsFile: (): File =>
              new File(["bytes"], "front.jpg", { type: "image/jpeg" }),
            type: "image/jpeg",
          },
        ],
      },
    });
  },
  assertDropzoneSelectionAndPaste =
    async function assertDropzoneSelectionAndPaste(
      user: UserEvent,
      click: ClickRecorder,
    ): Promise<void> {
      const dropzone = screen.getByRole("button", {
        name: "Choose or drop Front full image",
      });
      await user.click(dropzone);

      expectDropzoneArmedForPaste(dropzone, click);

      pasteFrontImage(dropzone);
      await expectNewImageReady();

      await user.click(dropzone);

      expect(click).toHaveBeenCalledTimes(1);
    },
  assertSecondSlotSelectsWithoutPicker =
    async function assertSecondSlotSelectsWithoutPicker(
      user: UserEvent,
      click: ClickRecorder,
    ): Promise<void> {
      const front = screen.getByRole("button", {
          name: "Choose or drop Front full image",
        }),
        back = screen.getByRole("button", {
          name: "Choose or drop Back full image",
        });
      await user.click(front);
      await user.click(back);

      expect(front).not.toHaveClass("image-dropzone--active");
      expect(back).toHaveClass("image-dropzone--active");
      expect(click).not.toHaveBeenCalled();
    },
  assertDragOverDoesNotArmClick = async function assertDragOverDoesNotArmClick(
    user: UserEvent,
    click: ClickRecorder,
  ): Promise<void> {
    const dropzone = screen.getByRole("button", {
      name: "Choose or drop Front full image",
    });
    fireEvent.dragOver(dropzone);

    expect(dropzone).toHaveClass("image-dropzone--active");

    await user.click(dropzone);

    expect(click).not.toHaveBeenCalled();
    expect(dropzone).toHaveClass("image-dropzone--active");
  },
  assertLeavingDropzoneDropsSelection =
    async function assertLeavingDropzoneDropsSelection(
      user: UserEvent,
      click: ClickRecorder,
    ): Promise<void> {
      const dropzone = screen.getByRole("button", {
        name: "Choose or drop Front full image",
      });
      await user.click(dropzone);
      await user.click(screen.getByLabelText("Denomination"));

      expect(dropzone).not.toHaveClass("image-dropzone--active");
      expect(
        within(dropzone).getByText("Choose, drop, or paste an image"),
      ).toBeInTheDocument();

      await user.click(dropzone);

      expect(click).not.toHaveBeenCalled();
      expect(dropzone).toHaveClass("image-dropzone--active");
    },
  dropzoneSupport = {
    assertDragOverDoesNotArmClick,
    assertDropzoneSelectionAndPaste,
    assertEnterAndSpaceOpenPicker,
    assertLeavingDropzoneDropsSelection,
    assertSecondSlotSelectsWithoutPicker,
    expectDropzoneArmedForPaste,
    expectNewImageReady,
    mockImageClick,
    pasteFrontImage,
  };

export default dropzoneSupport;
