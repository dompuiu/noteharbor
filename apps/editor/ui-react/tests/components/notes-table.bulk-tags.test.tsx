import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import apiModule from "../../src/lib/api";
import bulkTagsPanelSupport from "./notes-table.bulk-tags.panel.support";
import bulkTagsSupport from "./notes-table.bulk-tags.support";
import domTypeGuards from "../../src/lib/dom-guards";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { updateNotesTags } = apiModule;

const { THIRD_NOTE_ID, openTagsPanel, renderTable, selectRows, setupTest } =
    bulkTagsSupport,
  {
    expectBulkTagsApplied,
    expectCoverageCountsForAllNotesSelection,
    expectFailedApplyKeepsStagedState,
    expectForSaleCoverage,
    expectTagSuggestionsOpenWithCoverage,
    selectNotesAndExpectTagsBar,
    stageFailedApply,
    stageHoardAndSwitchToRemoval,
    stageRemovalAndGold,
  } = bulkTagsPanelSupport,
  stubSelectionBarRect = function stubSelectionBarRect(): void {
    const bar = screen.getByRole("region", { name: "Selection actions" });
    vi.spyOn(bar, "getBoundingClientRect").mockReturnValue({
      bottom: 540,
      height: 40,
      left: 100,
      right: 700,
      toJSON: () => ({}),
      top: 500,
      width: 600,
      x: 100,
      y: 500,
    });
  },
  runTagsVisibleTest = async function runTagsVisibleTest(): Promise<void> {
    const user = userEvent.setup(),
      { unmount } = renderTable();

    await screen.findByText("AAAA");

    expect(
      screen.queryByRole("button", { name: "Tags…" }),
    ).not.toBeInTheDocument();

    await selectNotesAndExpectTagsBar(user);
    unmount();
  },
  runPanelPositionTest = async function runPanelPositionTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await selectRows(user, ["AAAA"]);
    stubSelectionBarRect();

    {
      const panel = await openTagsPanel(user);

      // A 600px bar at x=100 has its centre at 400; the 440px panel starts at
      // 180. Centring on the 1000px-wide Tags button would put it at 280.
      expect(panel).toHaveStyle({ left: "180px" });
    }
  },
  runCoverageTest = async function runCoverageTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();
    await selectRows(user, ["AAAA", "BBBB", "CCCC"]);

    {
      const panel = await openTagsPanel(user);

      expectCoverageCountsForAllNotesSelection(panel);
      expectForSaleCoverage(panel);
      await expectTagSuggestionsOpenWithCoverage(user, panel);
    }
  },
  expectBrandNewChip = function expectBrandNewChip(
    panel: LockedHTMLElement,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(panel)).getByText("Brand New", {
        selector: ".table-filter-chip-value",
      }),
    ).toBeInTheDocument();
  },
  stageBrandNewTag = async function stageBrandNewTag(
    user: ReturnType<typeof userEvent.setup>,
    panel: LockedHTMLElement,
  ): Promise<void> {
    const content = within(domTypeGuards.requireHTMLElement(panel)),
      apply = content.getByRole("button", { name: "Apply to 1 note" }),
      input = content.getByRole("combobox", { name: "Add a tag" });

    expect(apply).toBeDisabled();

    await stageHoardAndSwitchToRemoval(user, panel, input);
    await user.click(
      await screen.findByRole("option", { name: /\+ Create “Brand New”/ }),
    );
  },
  runStageMutualExclusiveTest =
    async function runStageMutualExclusiveTest(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await selectRows(user, ["AAAA"]);

      {
        const panel = await openTagsPanel(user);

        await stageBrandNewTag(user, panel);
        expectBrandNewChip(panel);
      }
    },
  applyRemovalAndGold = async function applyRemovalAndGold(
    user: ReturnType<typeof userEvent.setup>,
    panel: LockedHTMLElement,
  ): Promise<void> {
    await stageRemovalAndGold(user, panel);
    await user.click(
      within(domTypeGuards.requireHTMLElement(panel)).getByRole("button", {
        name: "Apply to 2 notes",
      }),
    );

    await waitFor(() => {
      expect(updateNotesTags).toHaveBeenCalledTimes(1);
    });
  },
  runApplyTest = async function runApplyTest(): Promise<void> {
    const user = userEvent.setup(),
      { container } = renderTable();
    await selectRows(user, ["AAAA", "CCCC"]);

    {
      const panel = await openTagsPanel(user);

      await applyRemovalAndGold(user, panel);
    }

    expect(updateNotesTags).toHaveBeenCalledWith({
      add: ["Gold"],
      collectionId: 1,
      noteIds: [1, THIRD_NOTE_ID],
      remove: ["Silver"],
    });

    await expectBulkTagsApplied(container);
  },
  runFailedApplyTest = async function runFailedApplyTest(): Promise<void> {
    const user = userEvent.setup();
    vi.mocked(updateNotesTags).mockRejectedValueOnce(
      new Error("Tags could not be saved."),
    );
    renderTable();
    await selectRows(user, ["AAAA"]);

    {
      const panel = await openTagsPanel(user);

      await stageFailedApply(user, panel);
      expectFailedApplyKeepsStagedState(panel);
    }
  },
  registerBulkTagsTestsOne = function registerBulkTagsTestsOne(): void {
    test("tags… appears only with a selection, between Move to… and Delete", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runTagsVisibleTest);
    });

    test("the panel centres over the selection bar, not its Tags button", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runPanelPositionTest);
    });
  },
  registerBulkTagsTestsTwo = function registerBulkTagsTestsTwo(): void {
    test("shows coverage counts and the all-notes pill", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCoverageTest);
    });

    test("stages adds and removes, keeps them mutually exclusive, and disables Apply until one exists", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runStageMutualExclusiveTest);
    });
  },
  registerBulkTagsTestsThree = function registerBulkTagsTestsThree(): void {
    test("apply sends one request with the selection's ids and both lists, refetches, keeps the selection and toasts", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runApplyTest);
    });

    test("a failed Apply keeps the panel and its staged lists with an inline error", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFailedApplyTest);
    });
  };

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      reorderNotes: vi.fn(),
      updateNotesTags: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.chrome.virtualizer");
  return virtualizerModule;
});

describe("bulk Tag editing from the selection bar", () => {
  registerBulkTagsTestsOne();
  registerBulkTagsTestsTwo();
  registerBulkTagsTestsThree();
});
