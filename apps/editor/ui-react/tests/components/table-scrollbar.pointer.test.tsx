import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import scrollbarSupport from "./table-scrollbar.support";

const {
    TRACK_SCROLL_HEIGHT,
    cancelSecondPointerDrag,
    continueDragAndEnd,
    defineScrollerProperty,
    dragThumb,
    makeScroller,
    positionScrollbarTrack,
    pressPageAndEdgeKeys,
    pressVerticalArrowKeys,
    renderScrollbar,
    requireElement,
    setupTest,
    stubPointerCapture,
  } = scrollbarSupport,
  runDrag = function runDrag(): void {
    const { scroller } = makeScroller();

    renderScrollbar({ scroller });

    {
      const thumb = screen.getByRole("scrollbar"),
        setPointerCapture = stubPointerCapture(thumb);

      dragThumb(thumb, setPointerCapture, scroller);
      continueDragAndEnd(thumb, scroller);
      cancelSecondPointerDrag(thumb);
    }
  },
  runIgnored = function runIgnored(): void {
    const { scroller } = makeScroller(),
      { scrollRef } = renderScrollbar({ scroller }),
      thumb = screen.getByRole("scrollbar");

    Reflect.set(scrollRef, "current", undefined);
    {
      const notCancelled = fireEvent.pointerDown(thumb, { clientY: 50 });

      expect(notCancelled).toBe(false);
    }
    fireEvent.pointerMove(thumb, { clientY: 60 });
    fireEvent.keyDown(thumb, { key: "ArrowDown" });
  },
  runKeys = function runKeys(): void {
    const { scroller } = makeScroller(),
      onFirstRow = vi.fn<() => void>(),
      onLastRow = vi.fn<() => void>(),
      onPage = vi.fn<(direction: number) => void>();
    renderScrollbar({
      overrides: { onFirstRow, onLastRow, onPage },
      scroller,
    });
    {
      const thumb = screen.getByRole("scrollbar");
      pressVerticalArrowKeys(thumb, scroller);
      pressPageAndEdgeKeys(thumb);

      expect(onPage.mock.calls).toStrictEqual([[1], [-1]]);
      expect(onFirstRow).toHaveBeenCalledTimes(1);
      expect(onLastRow).toHaveBeenCalledTimes(1);
    }
  },
  runTrack = function runTrack(): void {
    const { scroller } = makeScroller();

    renderScrollbar({ scroller });

    {
      const track = requireElement(
        document.querySelector<HTMLElement>(".table-vtrack"),
      );

      positionScrollbarTrack(track);
      fireEvent.pointerDown(track, { clientY: 250 });

      expect(scroller.scrollTop).toBeGreaterThan(0);

      defineScrollerProperty(scroller, "scrollHeight", TRACK_SCROLL_HEIGHT);
      fireEvent.scroll(scroller);
      fireEvent.pointerDown(track, { clientY: 200 });
    }
  };

describe("table scrollbar pointer and keyboard controls", () => {
  test("drags the thumb and ends the drag", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDrag);
  });

  test("ignores a thumb press or move without a scroller", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runIgnored);
  });
});

describe("table scrollbar keys and track", () => {
  test("moves the thumb with keys and pages the table", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runKeys);
  });

  test("jumps when the track is pressed and ignores child-target presses", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runTrack);
  });
});
