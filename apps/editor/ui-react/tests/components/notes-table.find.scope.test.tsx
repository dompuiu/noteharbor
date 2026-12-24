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
    commitChip,
    currentFindRow,
    expectFindCount,
    findBar,
    findInput,
    openFind,
    renderFindTable,
    renderTable,
    rowFor,
    setupTest,
  } = findSupportModule,
  {
    exerciseFallbackClearsView,
    exerciseFindKeepsFiltersAndSort,
    exerciseMergedMarks,
  } = findExercisesModule,
  { virtualizerCalls } = virtualizerModule,
  BLANK_QUERY_WIDTH = 3,
  HIDDEN_COLUMN_STATE = JSON.stringify({
    sortDirection: "asc",
    sortKey: "id",
    visibleColumnKeys: [
      "denomination",
      "issue_date",
      "grading_company",
      "grade",
      "tags",
    ],
  }),
  runFiltersUntouchedTest =
    async function runFiltersUntouchedTest(): Promise<void> {
      const user = userEvent.setup(),
        container = await renderFindTable();
      await exerciseFindKeepsFiltersAndSort(user, container);
    },
  runVisibleColumnsTest =
    async function runVisibleColumnsTest(): Promise<void> {
      localStorage.setItem("noteharbor.notesTableState.1", HIDDEN_COLUMN_STATE);
      const user = userEvent.setup();
      renderTable();

      await screen.findByText("Fr. 2,300 Alpha");
      await openFind(user);
      await user.type(findInput(), "HIDDEN-9");

      await expectFindCount("No notes match");
    },
  runCommittedFilterTest =
    async function runCommittedFilterTest(): Promise<void> {
      const user = userEvent.setup();
      {
        const { container } = renderTable();

        await screen.findByText("Fr. 2,300 Alpha");

        // SER-3 keeps only the third note; find opens on the narrowed view.
        await commitChip(user, "Serial", "SER-3");
        await openFind(user);
        await user.type(findInput(), "2300");

        await expectFindCount("1 of 1");

        expect(currentFindRow(container)?.textContent).toContain(
          "Fr. 2,300 Gamma",
        );
      }
    },
  runAndTermsTest = async function runAndTermsTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();

    await screen.findByText("Fr. 2,300 Alpha");
    await openFind(user);
    await user.type(findInput(), "Fr. 2,300 Alpha");

    await expectFindCount("1 of 1");
  },
  runWhitespaceTest = async function runWhitespaceTest(): Promise<void> {
    const user = userEvent.setup();
    {
      const { container } = renderTable();

      await screen.findByText("Fr. 2,300 Alpha");
      await openFind(user);
      await user.type(findInput(), " ".repeat(BLANK_QUERY_WIDTH));

      expect(within(findBar()).getByText("Type to find")).toBeInTheDocument();
      expect(container.querySelectorAll(":scope tbody mark")).toHaveLength(0);
    }

    expect(virtualizerCalls.scrollToIndex).not.toHaveBeenCalled();
  },
  runFallbackClearsTest =
    async function runFallbackClearsTest(): Promise<void> {
      const user = userEvent.setup(),
        container = await renderFindTable();
      await exerciseFallbackClearsView(user, container);
    },
  runNoSearchAllTest = async function runNoSearchAllTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();

    await screen.findByText("Fr. 2,300 Alpha");
    await commitChip(user, "Company", "PMG");
    await openFind(user);
    await user.type(findInput(), "nothing-in-this-collection");

    await expectFindCount("No matches in this view");

    expect(
      screen.queryByRole("button", { name: "Search all notes" }),
    ).not.toBeInTheDocument();
  },
  runMergedMarksTest = async function runMergedMarksTest(): Promise<void> {
    const user = userEvent.setup(),
      container = await renderFindTable();
    await exerciseMergedMarks(user, container);
  },
  runMetaFTest = async function runMetaFTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();

    await screen.findByText("Fr. 2,300 Alpha");
    await user.keyboard("{Meta>}f{/Meta}");

    await waitFor(() => {
      expect(findInput()).toHaveFocus();
    });
  },
  runNoInterceptTest = async function runNoInterceptTest(): Promise<void> {
    const user = userEvent.setup();
    {
      const { container } = renderTable();

      await screen.findByText("Fr. 2,300 Alpha");
      await user.click(rowFor(container, "Fr. 2,300 Alpha"));
    }
    await waitFor(() => {
      expect(screen.getByTestId("hash").textContent).toContain("slideshow/1");
    });

    await user.keyboard("{Control>}f{/Control}");

    expect(
      screen.queryByRole("search", { name: "Find in this view" }),
    ).not.toBeInTheDocument();
  },
  registerScopeTestsOne = function registerScopeTestsOne(): void {
    test("leaves filters, sort, selection and the URL untouched", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFiltersUntouchedTest);
    });

    test("searches only the visible columns", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runVisibleColumnsTest);
    });

    test("narrows to the committed filter and finds again inside it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCommittedFilterTest);
    });
  },
  registerScopeTestsTwo = function registerScopeTestsTwo(): void {
    test("a query ANDs whitespace-split terms like the All-fields filter", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runAndTermsTest);
    });

    test("a whitespace-only query stays idle", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runWhitespaceTest);
    });

    test("the fallback clears the view and lands on the first match", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFallbackClearsTest);
    });
  },
  registerScopeTestsThree = function registerScopeTestsThree(): void {
    test("does not offer Search all notes when no note matches at all", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runNoSearchAllTest);
    });

    test("merges find marks with the marks already painted by filters", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runMergedMarksTest);
    });
  },
  registerScopeTestsFour = function registerScopeTestsFour(): void {
    test("meta+F opens find as well", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runMetaFTest);
    });

    test("does not intercept ctrl/cmd+F in the slideshow or a row menu", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runNoInterceptTest);
    });
  };

describe("notes table find", () => {
  registerScopeTestsOne();
  registerScopeTestsTwo();
  registerScopeTestsThree();
  registerScopeTestsFour();
});
