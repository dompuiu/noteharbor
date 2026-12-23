import { act, fireEvent, render } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import Slideshow from "../../src/components/slideshow";
import slideshowSupport from "./slideshow.support";
import testWindow from "../support/window";

const {
  DISCRETE_SETTLE_MS,
  PACED_MOVE_INTERVAL_MS,
  PRESS_COUNT,
  note,
  setupWalkPlate,
  slideshow,
} = slideshowSupport;

describe("slideshow walking", () => {
  test("a held arrow key moves at most once per pacing interval", () => {
    expect.hasAssertions();

    vi.useFakeTimers();
    const onChangeIndex = vi.fn((): void => {});

    slideshow({
      properties: {
        notes: [note({ id: 1 }), note({ id: 2 }), note({ id: 3 })],
        onChangeIndex,
      },
    });

    act(() => {
      for (let press = 0; press < PRESS_COUNT; press += 1) {
        fireEvent.keyDown(testWindow, { key: "ArrowRight" });
      }
    });

    expect(onChangeIndex).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(PACED_MOVE_INTERVAL_MS - 1);
    });

    expect(onChangeIndex).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(1);
    });

    // The newest press in the window still runs.
    expect(onChangeIndex).toHaveBeenCalledTimes(2);
  });

  test("the Home key cancels a pending walk move", () => {
    expect.hasAssertions();

    vi.useFakeTimers();
    const onChangeIndex = vi.fn((): void => {}),
      entries = [note({ id: 1 }), note({ id: 2 }), note({ id: 3 })],
      { rerender } = render(
        <Slideshow
          currentIndex={0}
          notes={entries}
          onChangeIndex={onChangeIndex}
          onClose={() => {}}
        />,
      );

    act(() => {
      fireEvent.keyDown(testWindow, { key: "ArrowRight" });
    });
    rerender(
      <Slideshow
        currentIndex={1}
        notes={entries}
        onChangeIndex={onChangeIndex}
        onClose={() => {}}
      />,
    );

    act(() => {
      fireEvent.keyDown(testWindow, { key: "ArrowRight" });
      fireEvent.keyDown(testWindow, { key: "Home" });
    });

    expect(onChangeIndex).toHaveBeenLastCalledWith(0);

    act(() => {
      vi.advanceTimersByTime(PACED_MOVE_INTERVAL_MS);
    });

    // The pending ArrowRight must not undo Home.
    expect(onChangeIndex).toHaveBeenCalledTimes(2);
  });

  test("a full plate waits for the walk to settle", () => {
    expect.hasAssertions();

    const setup = setupWalkPlate();

    expect(document.querySelector(".slide-plate-full")).not.toBeNull();

    act(() => {
      fireEvent.keyDown(testWindow, { key: "ArrowRight" });
    });
    setup.rerender(
      <Slideshow
        currentIndex={1}
        notes={setup.notes}
        onChangeIndex={() => {}}
        onClose={() => {}}
      />,
    );

    expect(document.querySelector(".slide-plate-full")).toBeNull();
    expect(document.querySelector(".image-loading-spinner")).toBeNull();
    expect(document.querySelector(".slide-plate-thumb")).toHaveAttribute(
      "src",
      "/next-thumb.jpg?v=2026-01-01T00%3A00%3A00Z",
    );

    act(() => {
      vi.advanceTimersByTime(DISCRETE_SETTLE_MS);
    });

    expect(document.querySelector(".slide-plate-full")).toHaveAttribute(
      "src",
      "/next-full.jpg?v=2026-01-01T00%3A00%3A00Z&w=1600",
    );
  });
});
