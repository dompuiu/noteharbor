import { describe, expect, test, vi } from "vitest";
import columnPanAssertions from "./notes-table.column-pan.assertions";
import columnPanSupport from "./notes-table.column-pan.support";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const {
    OVERFLOW_WINDOW_WIDTH,
    renderTable,
    requireElement,
    setupTest,
    stubWindowWidth,
  } = columnPanSupport,
  {
    assertRightPinShadow,
    assertStickyBodyCell,
    assertStickyHeaderCell,
    verifyNarrowViewMenu,
  } = columnPanAssertions;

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

describe("notes table column panning", () => {
  test("pins the row actions to the right edge, header and body", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable();

      await screen.findByText("ZZTEST");

      assertStickyHeaderCell(container);
      assertStickyBodyCell(container);
    });
  });

  test("shows the right pin's shadow only while content is panned under it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable();

      await screen.findByText("ZZTEST");

      assertRightPinShadow(container);
    });
  });

  test("reserves the bulk pill's height in the scroll range", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = renderTable();

      await screen.findByText("ZZTEST");

      {
        const content = requireElement(
          container.querySelector(".table-scroll-content"),
          "scroll content",
        );

        expect(content.classList.contains("has-bulk-bar")).toBe(false);
      }

      await user.click(screen.getByRole("checkbox", { name: "Select ZZTEST" }));

      expect(
        container
          .querySelector(".table-scroll-content")
          ?.classList.contains("has-bulk-bar"),
      ).toBe(true);
    });
  });

  test("folds the view controls into one menu on a narrow card", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      stubWindowWidth(OVERFLOW_WINDOW_WIDTH);
      const user = userEvent.setup(),
        { container } = renderTable();

      await screen.findByText("ZZTEST");

      await verifyNarrowViewMenu(container, user);
    });
  });
});
