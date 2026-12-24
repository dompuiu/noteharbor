import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import findExercisesModule from "./notes-table.find.exercises";
import findSupportModule from "./notes-table.find.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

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
    expectFindCount,
    findInput,
    openFind,
    renderFindTable,
    renderTable,
    rowFor,
    setupTest,
  } = findSupportModule,
  { exerciseFindEscape, filterToNoMatches } = findExercisesModule,
  runFallbackTest = async function runFallbackTest(): Promise<void> {
    const user = userEvent.setup();
    await filterToNoMatches(user);
    await user.click(screen.getByRole("button", { name: "Search all notes" }));

    // The fallback is the only thing find may change: the chip disappears so
    // The kept query can land on the first match.
    await waitFor(() => {
      expect(
        screen.queryByRole("button", {
          name: "Edit Company filter PMG",
        }),
      ).not.toBeInTheDocument();
    });

    expect(findInput()).toHaveValue("Omega");

    await expectFindCount("1 of 1");
  },
  runNoFallbackTest = async function runNoFallbackTest(): Promise<void> {
    const user = userEvent.setup();
    {
      const { container } = renderTable();

      await screen.findByText("Fr. 2,300 Alpha");
      await openFind(user);
      await user.type(findInput(), "nothing-like-this");

      await expectFindCount("No notes match");

      expect(
        container.querySelector(".table-footer-summary")?.textContent,
      ).toContain("Find no matches");
    }

    expect(
      screen.queryByRole("button", { name: "Search all notes" }),
    ).not.toBeInTheDocument();
  },
  runEscapeClearsFindTest =
    async function runEscapeClearsFindTest(): Promise<void> {
      const user = userEvent.setup(),
        container = await renderFindTable();
      await openFind(user);
      await exerciseFindEscape(user);

      expect(
        screen.queryByRole("search", { name: "Find in this view" }),
      ).toBeNull();
      expect(container.querySelectorAll(":scope tbody mark")).toHaveLength(0);
      expect(
        container.querySelector("tr.table-row-link--find-current"),
      ).toBeNull();
      expect(rowFor(container, "Fr. 2,300 Gamma")).toHaveFocus();

      // Reopening starts empty; the closed query is not remembered.
      await openFind(user);

      expect(findInput()).toHaveValue("");
    },
  registerFallbackTestsOne = function registerFallbackTestsOne(): void {
    test("offers to search all notes when filters hide every match", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFallbackTest);
    });

    test("says no notes match without filters and offers no fallback", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runNoFallbackTest);
    });
  },
  registerFallbackTestsTwo = function registerFallbackTestsTwo(): void {
    test("esc clears the query and hands focus to the current match row", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runEscapeClearsFindTest);
    });
  };

describe("notes table find", () => {
  registerFallbackTestsOne();
  registerFallbackTestsTwo();
});
