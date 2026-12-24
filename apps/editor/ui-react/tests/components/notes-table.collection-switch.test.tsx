import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import collectionSwitchSupport from "./notes-table.collection-switch.support";
import runWithSetupModule from "../support/run-with-setup";

var {
  collectionTable,
  expectScrollReset,
  panTableScroller,
  scrollToOffsetMock,
  setupTest,
  switchCollectionsWithFindOpen,
} = collectionSwitchSupport;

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
    await import("./notes-table.collection-switch.virtualizer");
  return virtualizerModule;
});

const expectCollectionsSwitched = async function expectCollectionsSwitched(
    container: LockedHTMLElement,
    rerender: ReturnType<typeof render>["rerender"],
    expectedText: string,
  ): Promise<void> {
    rerender(collectionTable(2));

    await screen.findByText(expectedText);

    await waitFor(() => {
      expectScrollReset(container);
    });

    // The virtualized rows render through the table scroller, so its offset
    // Has to reset too — otherwise the new collection opens part-way down its
    // Rows.
    expect(scrollToOffsetMock).toHaveBeenCalledWith(0);
  },
  runScrollResetTest = async function runScrollResetTest(): Promise<void> {
    const { container, rerender } = render(collectionTable(1));

    await screen.findByText("C1-N101");
    panTableScroller(container);

    scrollToOffsetMock.mockClear();
    await expectCollectionsSwitched(container, rerender, "C2-N201");
  },
  runFindClearsOnSwitchTest =
    async function runFindClearsOnSwitchTest(): Promise<void> {
      const { container, rerender } = render(collectionTable(1));

      await screen.findByText("C1-N101");
      await switchCollectionsWithFindOpen({ container, rerender });

      await expect(
        screen.findByRole("searchbox", { name: "Find notes in this view" }),
      ).resolves.toHaveValue("");
    };

describe("notes table collection switch scroll reset", () => {
  test("switching collections resets horizontal and vertical scroll to the start", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runScrollResetTest);
  });

  test("switching collections closes and clears the find bar", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runFindClearsOnSwitchTest);
  });
});
