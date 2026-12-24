import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import findExercisesModule from "./notes-table.find.exercises";
import findSupportModule from "./notes-table.find.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";
import virtualizerModule from "./notes-table.find.virtualizer";

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: findVirtualizerModule } =
    await import("./notes-table.find.virtualizer");
  return { default: findVirtualizerModule.default };
});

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

const {
    EXPECTED_MATCH_MARK_COUNT,
    OFFSCREEN_MATCH_INDEX,
    currentFindRow,
    expectFindCount,
    expectFindPosition,
    findBar,
    findInput,
    getNotes,
    note,
    openFind,
    renderFindTable,
    renderTable,
    setupTest,
  } = findSupportModule,
  {
    exerciseEnterStepping,
    exerciseF3Stepping,
    exerciseF3WrapAround,
    exerciseFloatingFindOverlay,
  } = findExercisesModule,
  { virtualizerCalls } = virtualizerModule,
  runFloatingOverlayTest =
    async function runFloatingOverlayTest(): Promise<void> {
      const user = userEvent.setup();
      await exerciseFloatingFindOverlay(user);
    },
  runFindOpenTest = async function runFindOpenTest(): Promise<void> {
    const user = userEvent.setup();
    {
      const { container } = renderTable();

      await screen.findByText("Fr. 2,300 Alpha");
      await openFind(user);

      expect(findInput()).toHaveValue("");
      expect(within(findBar()).getByText("Type to find")).toBeInTheDocument();
      // An empty query is idle: no marks and no cursor over the rows.
      expect(container.querySelectorAll(":scope tbody mark")).toHaveLength(0);
      expect(currentFindRow(container)).toBeNull();
    }
  },
  runFindButtonTest = async function runFindButtonTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();

    await screen.findByText("Fr. 2,300 Alpha");
    await user.click(screen.getByRole("button", { name: "Find in this view" }));

    await waitFor(() => {
      expect(findInput()).toHaveFocus();
    });
  },
  expectMatchDetails = function expectMatchDetails(
    container: LockedHTMLElement,
  ): void {
    expect(
      container.querySelector(".table-footer-summary")?.textContent,
    ).toContain("Find 1 of 3");
    // Three matching rows, each marking the term in both the catalog number
    // (literally) and the denomination (as its normalised `2,300` spelling).
    expect(
      container.querySelectorAll(":scope tbody tr.table-row-link mark"),
    ).toHaveLength(EXPECTED_MATCH_MARK_COUNT);
    expect(currentFindRow(container)?.textContent).toContain("Fr. 2,300 Alpha");
    expect(currentFindRow(container)).toHaveAttribute("aria-current", "true");
    // A mounted match is revealed in place, not by asking the virtualizer.
    expect(virtualizerCalls.scrollToIndex).not.toHaveBeenCalled();
  },
  runCountsTest = async function runCountsTest(): Promise<void> {
    const user = userEvent.setup(),
      container = await renderFindTable();
    await openFind(user);
    await user.type(findInput(), "2300");

    await expectFindCount("1 of 3");
    expectMatchDetails(container);
  },
  runEnterStepTest = async function runEnterStepTest(): Promise<void> {
    const user = userEvent.setup(),
      container = await renderFindTable();
    await openFind(user);
    await exerciseEnterStepping(user, container);
    expectFindPosition("3 of 3", "Fr. 2,300 Omega", container);
  },
  runF3StepTest = async function runF3StepTest(): Promise<void> {
    const user = userEvent.setup(),
      container = await renderFindTable();
    await exerciseF3Stepping(user, container);
    await exerciseF3WrapAround(user, container);
  },
  runOneMatchTest = async function runOneMatchTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();

    await screen.findByText("Fr. 2,300 Alpha");
    await openFind(user);
    await user.type(findInput(), "Omega");

    await expectFindCount("1 of 1");

    expect(
      screen.getByRole("button", { name: "Previous match" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next match" })).toBeDisabled();
  },
  stubWindowedNotes = function stubWindowedNotes(): void {
    virtualizerCalls.windowed = Array.from({ length: 10 }, (_, index) => index);
    vi.mocked(getNotes).mockResolvedValue({
      notes: Array.from({ length: 120 }, (_, index) =>
        note(index + 1, { serial: `SER-${index + 1}` }),
      ),
    });
  },
  runCenterOffscreenTest =
    async function runCenterOffscreenTest(): Promise<void> {
      stubWindowedNotes();
      const user = userEvent.setup();
      renderTable();

      await screen.findByText("NOTE-1");
      await openFind(user);
      await user.type(findInput(), "SER-100");

      await expectFindCount("1 of 1");

      expect(virtualizerCalls.scrollToIndex).toHaveBeenCalledWith(
        OFFSCREEN_MATCH_INDEX,
        {
          align: "center",
        },
      );
    },
  registerFindTestsOne = function registerFindTestsOne(): void {
    test("find floats over the view and leaves the field in place", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFloatingOverlayTest);
    });

    test("ctrl/cmd+F opens an empty find bar and focuses its input", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFindOpenTest);
    });

    test("the rail's Find button opens the bar too", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFindButtonTest);
    });
  },
  registerFindTestsTwo = function registerFindTestsTwo(): void {
    test("counts notes, marks every match and tints the current one", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCountsTest);
    });

    test("the Enter and shift+Enter keys step and wrap the current match", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runEnterStepTest);
    });

    test("the F3 and shift+F3 keys step matches while the input keeps focus", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runF3StepTest);
    });
  },
  registerFindTestsThree = function registerFindTestsThree(): void {
    test("one match keeps the arrows disabled", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runOneMatchTest);
    });

    test("centers a match that is outside the virtualized window", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCenterOffscreenTest);
    });
  };

describe("notes table find", () => {
  registerFindTestsOne();
  registerFindTestsTwo();
  registerFindTestsThree();
});
