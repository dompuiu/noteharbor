import { act, fireEvent, render } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "react";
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
  } = slideshowSupport,
  pressArrowKey = (): void => {
    act(() => {
      fireEvent.keyDown(testWindow, { key: "ArrowRight" });
    });
  },
  pressArrowThenHome = (): void => {
    act(() => {
      fireEvent.keyDown(testWindow, { key: "ArrowRight" });
      fireEvent.keyDown(testWindow, { key: "Home" });
    });
  },
  pressRepeatedArrow = (): void => {
    act(() => {
      for (let press = 0; press < PRESS_COUNT; press += 1) {
        fireEvent.keyDown(testWindow, { key: "ArrowRight" });
      }
    });
  },
  advanceTimers = (milliseconds: number): void => {
    act(() => {
      vi.advanceTimersByTime(milliseconds);
    });
  },
  slideshowElement = function slideshowElement(
    currentIndex: number,
    notes: Parameters<typeof Slideshow>[0]["notes"],
    onChangeIndex: Parameters<typeof Slideshow>[0]["onChangeIndex"],
  ): JSX.Element {
    return (
      <Slideshow
        currentIndex={currentIndex}
        notes={notes}
        onChangeIndex={onChangeIndex}
        onClose={vi.fn<() => void>()}
      />
    );
  },
  expectPlateImage = (source: string): void => {
    expect(document.querySelector(".slide-plate-full")).toHaveAttribute(
      "src",
      source,
    );
  },
  heldArrowKeyMovesOnce = (): void => {
    vi.useFakeTimers();

    const onChangeIndex = vi.fn<() => void>(),
      entries = [note({ id: 1 }), note({ id: 2 }), note({ id: 3 })];

    slideshow({ properties: { notes: entries, onChangeIndex } });
    pressRepeatedArrow();

    expect(onChangeIndex).toHaveBeenCalledTimes(1);

    advanceTimers(PACED_MOVE_INTERVAL_MS - 1);

    expect(onChangeIndex).toHaveBeenCalledTimes(1);

    advanceTimers(1);

    // The newest press in the window still runs.
    expect(onChangeIndex).toHaveBeenCalledTimes(2);
  },
  homeKeyCancelsPendingMove = (): void => {
    vi.useFakeTimers();

    const onChangeIndex = vi.fn<() => void>(),
      entries = [note({ id: 1 }), note({ id: 2 }), note({ id: 3 })],
      { rerender } = render(slideshowElement(0, entries, onChangeIndex));

    pressArrowKey();
    rerender(slideshowElement(1, entries, onChangeIndex));
    pressArrowThenHome();

    expect(onChangeIndex).toHaveBeenLastCalledWith(0);

    advanceTimers(PACED_MOVE_INTERVAL_MS);

    // The pending ArrowRight must not undo Home.
    expect(onChangeIndex).toHaveBeenCalledTimes(2);
  },
  fullPlateWaitsForSettle = (): void => {
    const setup = setupWalkPlate();

    expect(document.querySelector(".slide-plate-full")).not.toBeNull();

    pressArrowKey();
    setup.rerender(slideshowElement(1, setup.notes, vi.fn<() => void>()));

    expect(document.querySelector(".slide-plate-full")).toBeNull();
    expect(document.querySelector(".image-loading-spinner")).toBeNull();
    expect(document.querySelector(".slide-plate-thumb")).toHaveAttribute(
      "src",
      "/next-thumb.jpg?v=2026-01-01T00%3A00%3A00Z",
    );

    advanceTimers(DISCRETE_SETTLE_MS);

    expectPlateImage("/next-full.jpg?v=2026-01-01T00%3A00%3A00Z&w=1600");
  };

describe("slideshow walking", () => {
  test("a held arrow key moves at most once per pacing interval", () => {
    expect.hasAssertions();

    heldArrowKeyMovesOnce();
  });

  test("the Home key cancels a pending walk move", () => {
    expect.hasAssertions();

    homeKeyCancelsPendingMove();
  });

  test("a full plate waits for the walk to settle", () => {
    expect.hasAssertions();

    fullPlateWaitsForSettle();
  });
});
