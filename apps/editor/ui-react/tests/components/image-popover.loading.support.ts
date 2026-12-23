import { fireEvent, type render } from "@testing-library/react";
import { expect } from "vitest";
import imagePopoverSupport from "./image-popover.support";
import testWindow from "../support/window";

const {
    BACK_1,
    BACK_THUMB_1,
    FRONT_1,
    FRONT_2,
    FRONT_3,
    THUMB_1,
    THUMB_2,
    finishDecode,
    fullImage,
    imageWrap,
    optionalFullImage,
    popover,
    thumbImage,
  } = imagePopoverSupport,
  expectWarmingThumbOnly = function expectWarmingThumbOnly(): void {
    expect(thumbImage()).toHaveAttribute("src", THUMB_1);
    expect(imageWrap()).toHaveClass("image-popover-image-wrap--warming");
    expect(optionalFullImage()).toBeNull();
    expect(document.querySelector(".image-loading-spinner")).not.toBeNull();
  },
  exerciseHeldFullPlate = function exerciseHeldFullPlate(
    rerender: ReturnType<typeof render>["rerender"],
    element: LockedHTMLImageElement,
  ): void {
    rerender(popover({ alt: "5 lei front", src: FRONT_2, thumb: THUMB_2 }));

    expect(fullImage()).toBe(element);
    expect(element).toHaveAttribute("src", FRONT_1);
    expect(thumbImage()).toHaveAttribute("src", THUMB_2);
    expect(imageWrap()).toHaveClass("image-popover-image-wrap--warming");
  },
  finishHeldFullPlate = async function finishHeldFullPlate(
    element: LockedHTMLImageElement,
  ): Promise<void> {
    await finishDecode(FRONT_2);

    expect(fullImage()).toBe(element);
    expect(element).toHaveAttribute("src", FRONT_2);
  },
  exerciseArrowRelease = async function exerciseArrowRelease(
    rerender: ReturnType<typeof render>["rerender"],
  ): Promise<void> {
    fireEvent.keyDown(testWindow, { key: "ArrowRight" });
    rerender(popover({ src: FRONT_2 }));
    rerender(popover({ src: FRONT_3 }));
    fireEvent.keyUp(testWindow, { key: "ArrowRight" });
    await finishDecode(FRONT_2);

    expect(fullImage()).toHaveAttribute("src", FRONT_1);

    await finishDecode(FRONT_3);

    expect(fullImage()).toHaveAttribute("src", FRONT_3);
  },
  exerciseHeldKeyRepeat = async function exerciseHeldKeyRepeat(
    rerender: ReturnType<typeof render>["rerender"],
    onNext: () => void,
  ): Promise<void> {
    fireEvent.keyDown(testWindow, { key: "ArrowRight" });

    expect(onNext).toHaveBeenCalledTimes(1);

    rerender(popover({ onNext, src: FRONT_2 }));
    fireEvent.keyDown(testWindow, { key: "ArrowRight", repeat: true });

    expect(onNext).toHaveBeenCalledTimes(1);

    await finishDecode(FRONT_2);
    fireEvent.keyDown(testWindow, { key: "ArrowRight", repeat: true });

    expect(onNext).toHaveBeenCalledTimes(2);
  },
  exerciseLateImageError = function exerciseLateImageError(
    rerender: ReturnType<typeof render>["rerender"],
  ): void {
    const element = fullImage();

    expect(element).toHaveAttribute("src", FRONT_1);

    rerender(popover({ src: BACK_1, thumb: BACK_THUMB_1 }));
    fireEvent.error(element);
  },
  imagePopoverLoadingSupport = {
    exerciseArrowRelease,
    exerciseHeldFullPlate,
    exerciseHeldKeyRepeat,
    exerciseLateImageError,
    expectWarmingThumbOnly,
    finishHeldFullPlate,
  };

export default imagePopoverLoadingSupport;
