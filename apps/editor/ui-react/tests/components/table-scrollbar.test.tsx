import { act, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import FakeResizeObserver from "../support/fake-resize-observer";
import runWithSetupModule from "../support/run-with-setup";
import scrollbarSupport from "./table-scrollbar.support";

const {
  expectReloadedShortOverflowHidden,
  expectShortTrackHidden,
  makeScroller,
  renderScrollbar,
  setupTest,
} = scrollbarSupport;

describe("table scrollbar visibility", () => {
  test("reports visibility, observes the header, and cleans up", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { scroller, header } = makeScroller(),
        { onVisibleChange, unmount } = renderScrollbar({ scroller }),
        thumb = screen.getByRole("scrollbar", {
          name: "Scroll notes table vertically",
        });

      expect(thumb).toHaveAttribute("aria-valuenow", "0");
      expect(thumb).toHaveAttribute("aria-controls", "notes-table");
      expect(onVisibleChange).toHaveBeenLastCalledWith(true);
      expect(FakeResizeObserver.instances[0].observed).toStrictEqual([
        scroller,
        header,
      ]);

      unmount();

      expect(FakeResizeObserver.instances[0].disconnected).toBe(true);
    });
  });

  test("stays hidden with no scroller, no overflow, or a short track", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const noScroller = renderScrollbar();

      expect(noScroller.container.firstChild).toBeNull();

      {
        const unmountShort = expectShortTrackHidden();

        expectReloadedShortOverflowHidden();
        unmountShort();
      }
    });
  });

  test("updates on scroll, resize, and observer events", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const { scroller } = makeScroller(),
        { onVisibleChange } = renderScrollbar({ scroller }),
        thumb = screen.getByRole("scrollbar");

      scroller.scrollTop = 600;
      scroller.dispatchEvent(new Event("scroll"));
      act(() => {
        dispatchEvent(new Event("resize"));
      });
      act(() => {
        FakeResizeObserver.instances[0].notify();
      });

      expect(thumb).toHaveAttribute("aria-valuenow", "100");
      expect(onVisibleChange).toHaveBeenLastCalledWith(true);
    });
  });
});
