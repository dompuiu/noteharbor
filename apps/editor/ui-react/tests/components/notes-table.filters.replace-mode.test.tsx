import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import assertionsModule from "./notes-table.filters.assertions";
import runWithSetupModule from "../support/run-with-setup";
import setupModule from "./notes-table.filters.setup";
import supportModule from "./notes-table.filters.support";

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
    await import("./notes-table.filters.virtualizer");
  return virtualizerModule;
});

const {
    commitChip,
    getNotes,
    note,
    setupFiltersTable,
    setupTest,
    tagNotes,
    typeFilterDraft,
  } = setupModule,
  { expectCatalogDraftFlippedToAdd, expectTagListFlippedToAdd } =
    assertionsModule,
  { THIRD_NOTE_ID, filterInput, filterModeButton } = supportModule,
  numberedNotes = [
    note(1, {
      catalog_number: "22",
      denomination: "AAAA",
      grading_company: "PMG",
    }),
    note(2, {
      catalog_number: "23",
      denomination: "BBBB",
      grading_company: "PCGS",
    }),
    note(THIRD_NOTE_ID, {
      catalog_number: "24",
      denomination: "CCCC",
      grading_company: "PMG",
    }),
  ],
  expectCatalogChipReplaced = function expectCatalogChipReplaced(
    oldValue: string,
    nextValue: string,
  ): void {
    expect(
      screen.queryByRole("button", {
        name: `Edit Catalog filter ${oldValue}`,
      }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: `Edit Catalog filter ${nextValue}` }),
    ).toBeInTheDocument();
  },
  runReplaceSwapsTest = async function runReplaceSwapsTest(): Promise<void> {
    vi.mocked(getNotes).mockResolvedValue({ notes: numberedNotes });
    const user = await setupFiltersTable();
    await commitChip(user, "Catalog", "22");

    expect(
      screen.getByRole("button", { name: "Edit Catalog filter 22" }),
    ).toBeInTheDocument();

    await commitChip(user, "Catalog", "23");

    expectCatalogChipReplaced("22", "23");

    await waitFor(() => {
      expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
    });

    expect(screen.getByText("BBBB")).toBeInTheDocument();
  },
  runReplaceClearsOtherTest =
    async function runReplaceClearsOtherTest(): Promise<void> {
      vi.mocked(getNotes).mockResolvedValue({ notes: numberedNotes });
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");
      await commitChip(user, "Catalog", "22");
      await commitChip(user, "Catalog", "23");

      expect(
        screen.queryByRole("button", { name: "Edit Company filter PMG" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Edit Catalog filter 22" }),
      ).toBeNull();
      expect(
        screen.getByRole("button", { name: "Edit Catalog filter 23" }),
      ).toBeInTheDocument();
      expect(screen.queryByText("and")).toBeNull();
    },
  runReplaceOrRunTest = async function runReplaceOrRunTest(): Promise<void> {
    vi.mocked(getNotes).mockResolvedValue({ notes: numberedNotes });
    const user = await setupFiltersTable();
    await commitChip(user, "Catalog", "22");
    await commitChip(user, "Catalog", "23,24");

    expect(
      screen.queryByRole("button", { name: "Edit Catalog filter 22" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Edit Catalog filter 23" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Edit Catalog filter 24" }),
    ).toBeInTheDocument();
    expect(screen.getByText("or")).toBeInTheDocument();
  },
  runLaterValueReplacesRangeTest =
    async function runLaterValueReplacesRangeTest(): Promise<void> {
      vi.mocked(getNotes).mockResolvedValue({ notes: numberedNotes });
      const user = await setupFiltersTable();
      await commitChip(user, "Catalog", "22-24");
      await commitChip(user, "Catalog", "23");

      expect(
        screen.getByRole("button", { name: "Edit Catalog filter 23" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Edit Catalog filter 22" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Edit Catalog filter 24" }),
      ).toBeNull();
    },
  runNegatedReplacesTest =
    async function runNegatedReplacesTest(): Promise<void> {
      vi.mocked(getNotes).mockResolvedValue({ notes: numberedNotes });
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");
      await commitChip(user, "Company", "!PCGS");

      expect(
        screen.queryByRole("button", { name: "Edit Company filter PMG" }),
      ).toBeNull();
      expect(
        screen
          .getByRole("button", { name: "Edit Company filter PCGS" })
          .closest(".table-filter-chip"),
      ).toHaveClass("table-filter-chip--negated");
    },
  expectCatalogChipsPresent = function expectCatalogChipsPresent(): void {
    // Add was latched: the first chip survives the second commit.
    expect(
      screen.getByRole("button", { name: "Edit Catalog filter 22" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Edit Catalog filter 23" }),
    ).toBeInTheDocument();
  },
  runShiftEnterFlipsTest =
    async function runShiftEnterFlipsTest(): Promise<void> {
      vi.mocked(getNotes).mockResolvedValue({ notes: numberedNotes });
      const user = await setupFiltersTable();
      await commitChip(user, "Catalog", "22");
      await typeFilterDraft(user, "Catalog", "23");

      await user.keyboard("{Shift>}{Enter}{/Shift}");

      // Nothing committed: the draft is intact and the hint names Add now.
      expectCatalogDraftFlippedToAdd();
      await user.keyboard("{Enter}");
      expectCatalogChipsPresent();
    },
  runShiftEnterTagListTest =
    async function runShiftEnterTagListTest(): Promise<void> {
      vi.mocked(getNotes).mockResolvedValue({ notes: tagNotes });
      const user = await setupFiltersTable();
      await typeFilterDraft(user, "Tags", "2");
      await user.keyboard("{ArrowDown}");

      // A highlighted suggestion is waiting for a plain Enter.
      await user.keyboard("{Shift>}{Enter}{/Shift}");

      expect(filterInput("Tags")).toHaveValue("2");

      expectTagListFlippedToAdd();
    },
  runModeClickKeepsTagListTest =
    async function runModeClickKeepsTagListTest(): Promise<void> {
      vi.mocked(getNotes).mockResolvedValue({ notes: tagNotes });
      const user = await setupFiltersTable();
      await typeFilterDraft(user, "Tags", "2");

      expect(
        screen.getByRole("listbox", { name: "Tag suggestions" }),
      ).toBeInTheDocument();

      await user.click(filterModeButton("Add"));

      expect(
        screen.getByRole("listbox", { name: "Tag suggestions" }),
      ).toBeInTheDocument();
      expect(filterInput("Tags")).toHaveValue("2");
      expect(filterInput("Tags")).toHaveFocus();
      expect(filterModeButton("Replace")).toBeInTheDocument();
    },
  registerReplaceModeTestsOne = function registerReplaceModeTestsOne(): void {
    test("replace swaps the field's earlier chip", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runReplaceSwapsTest);
    });

    test("replace clears another field's chips too", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runReplaceClearsOtherTest);
    });

    test("one Replace commit may still carry an OR run", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runReplaceOrRunTest);
    });
  },
  registerReplaceModeTestsTwo = function registerReplaceModeTestsTwo(): void {
    test("a later value replaces an expanded range", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runLaterValueReplacesRangeTest);
    });

    test("a negated value replaces the earlier chip", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runNegatedReplacesTest);
    });

    test("shift+Enter flips to Add, keeps the draft and does not commit", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runShiftEnterFlipsTest);
    });
  },
  registerReplaceModeTestsThree =
    function registerReplaceModeTestsThree(): void {
      test("shift+Enter with the tag list open flips instead of committing", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runShiftEnterTagListTest);
      });

      test("a click on the mode control keeps the tag list open", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, runModeClickKeepsTagListTest);
      });
    };

describe("notes table filter commit mode", () => {
  registerReplaceModeTestsOne();
  registerReplaceModeTestsTwo();
  registerReplaceModeTestsThree();
});
