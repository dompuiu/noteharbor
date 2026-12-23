import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import columnPanAssertions from "./notes-table.column-pan.assertions";
import columnPanSupport from "./notes-table.column-pan.support";
import runWithSetupModule from "../support/run-with-setup";
import testWindow from "../support/window";
import userEvent from "@testing-library/user-event";

const {
    PAN_STEP,
    armHorizontalOverflow,
    footerKeysElement,
    renderTable,
    setupTest,
    stubCapturingResizeObserver,
    verifyEdgePanKeys,
    verifyLetterPanKeys,
  } = columnPanSupport,
  { verifyPanHintClearsWhenColumnsFit, verifyPanHintShowsOnOverflow } =
    columnPanAssertions;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.column-pan.virtualizer");
  return virtualizerModule;
});

describe("notes table column keyboard panning", () => {
  test("shift/ctrl/cmd + Left/Right jump to the first and last column", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        user = userEvent.setup();
      await screen.findByText("ZZTEST");

      {
        const scroller = armHorizontalOverflow(container);

        scroller.scrollLeft = 400;

        await verifyEdgePanKeys(user, scroller);
      }
    });
  });

  test("keyboard pans use the smooth scroll path when the platform has one", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        user = userEvent.setup();
      await screen.findByText("ZZTEST");
      {
        const scroller = armHorizontalOverflow(container),
          scrollTo = vi.fn();

        Object.defineProperty(scroller, "scrollTo", {
          configurable: true,
          value: scrollTo,
        });

        await user.keyboard("{Control>}{ArrowRight}{/Control}");

        expect(scrollTo).toHaveBeenLastCalledWith({
          behavior: "smooth",
          left: 1600,
        });

        await user.keyboard("{ArrowRight}");

        expect(scrollTo).toHaveBeenLastCalledWith({
          behavior: "smooth",
          left: 200,
        });
      }
    });
  });

  test("h/l pan one step and with a modifier jump to the edge", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        user = userEvent.setup();
      await screen.findByText("ZZTEST");

      {
        const scroller = armHorizontalOverflow(container);

        await verifyLetterPanKeys(user, scroller);

        // Caps Lock spells the alias uppercase without a held Shift; it still pans.
        fireEvent.keyDown(testWindow, { key: "L" });

        expect(scroller.scrollLeft).toBe(PAN_STEP);

        fireEvent.keyDown(testWindow, { key: "H" });

        expect(scroller.scrollLeft).toBe(0);
      }
    });
  });

  test("the footer offers the arrow keys only while the columns overflow", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      stubCapturingResizeObserver();
      // The real observer is replaced by a capturing one so the test can fire the
      // Table's re-measure itself: `jsdom` reports no layout, and the pan hint is
      // Driven by the same measurement the pan gesture reads.
      const { container } = renderTable();

      await screen.findByText("ZZTEST");

      expect(footerKeysElement(container).textContent).not.toContain("to pan");

      {
        const scroller = verifyPanHintShowsOnOverflow(container);

        // Once the columns fit, the hint stops offering a gesture that would do
        // Nothing.
        Object.defineProperty(scroller, "scrollWidth", {
          configurable: true,
          value: 900,
        });

        verifyPanHintClearsWhenColumnsFit(container);
      }
    });
  });

  test("column keys are left for the platform when the columns fit the window", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      await screen.findByText("ZZTEST");

      // The mocked scroller reports no horizontal overflow, so the edge jump
      // And the one-step pan both decline to consume the key.
      expect(
        fireEvent.keyDown(testWindow, { key: "ArrowRight", shiftKey: true }),
      ).toBe(true);
      expect(fireEvent.keyDown(testWindow, { ctrlKey: true, key: "l" })).toBe(
        true,
      );
    });
  });
});
