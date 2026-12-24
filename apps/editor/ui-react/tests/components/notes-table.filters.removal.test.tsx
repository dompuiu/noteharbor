import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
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

const { expectChipEditorFocus, filterInput, latchAdd, openChipEditor } =
    supportModule,
  { chooseField, commitChip, setupFiltersTable, setupTest } = setupModule,
  expectNegatedFilterChip = async function expectNegatedFilterChip(
    user: Awaited<ReturnType<typeof setupFiltersTable>>,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: "Edit Company filter PCGS" }),
    );

    expect(
      screen
        .getByLabelText("Edit Company filter")
        .closest(".table-filter-chip"),
    ).toHaveClass("table-filter-chip--negated");
  },
  runNegationTest = async function runNegationTest(): Promise<void> {
    const user = await setupFiltersTable();
    await commitChip(user, "Company", "!PCGS");

    expect(
      screen.getByRole("button", { name: "Edit Company filter PCGS" }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
    });

    expect(screen.getByText("AAAA")).toBeInTheDocument();
    expect(screen.getByText("CCCC")).toBeInTheDocument();

    // Editing keeps the negation tint, so the chip still reads as "not" while
    // Its value is being changed.
    await expectNegatedFilterChip(user);
  },
  runDuplicateTest = async function runDuplicateTest(): Promise<void> {
    const user = await setupFiltersTable();
    await commitChip(user, "Company", "PMG");
    // Duplicate suppression is an Add-mode concern: Replace would swap the
    // Chip out and back in even if dedupe were broken.
    await latchAdd(user);
    await commitChip(user, "Company", "PMG");

    expect(
      screen.getAllByRole("button", {
        name: "Edit Company filter PMG",
      }),
    ).toHaveLength(1);
  },
  runRemoveChipTest = async function runRemoveChipTest(): Promise<void> {
    const user = await setupFiltersTable();
    await commitChip(user, "Company", "PMG");
    await waitFor(() => {
      expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
    });

    await user.click(
      screen.getByRole("button", { name: "Remove Company PMG" }),
    );

    await expect(screen.findByText("BBBB")).resolves.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Remove Company PMG" }),
    ).toBeNull();
  },
  runClearAllTest = async function runClearAllTest(): Promise<void> {
    const user = await setupFiltersTable();
    await commitChip(user, "Company", "PMG");
    await latchAdd(user);
    await commitChip(user, "Serial", "SER-3");

    await user.click(screen.getByRole("button", { name: "Clear all" }));

    expect(screen.queryByRole("button", { name: /^Edit / })).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
    await expect(screen.findByText("BBBB")).resolves.toBeInTheDocument();
  },
  editCompanyChipToPcgs = async function editCompanyChipToPcgs(
    user: Awaited<ReturnType<typeof setupFiltersTable>>,
  ): Promise<void> {
    const editor = await openChipEditor(
      user,
      "Edit Company filter PMG",
      "Edit Company filter",
    );

    expectChipEditorFocus(editor, "PMG");

    // The editor stays inside a chip, so the field keeps its frame while the
    // Value is being changed instead of collapsing to a bare input.
    await user.clear(editor);
    await user.type(editor, "PCGS{Enter}");
  },
  runEditInPlaceTest = async function runEditInPlaceTest(): Promise<void> {
    const user = await setupFiltersTable();
    await commitChip(user, "Company", "PMG");
    await editCompanyChipToPcgs(user);

    await expect(
      screen.findByRole("button", {
        name: "Edit Company filter PCGS",
      }),
    ).resolves.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.queryByText("AAAA")).not.toBeInTheDocument();
    });

    expect(screen.getByText("BBBB")).toBeInTheDocument();
  },
  clearChipEditor = async function clearChipEditor(
    user: Awaited<ReturnType<typeof setupFiltersTable>>,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: "Edit Company filter PMG" }),
    );
    {
      const editor = screen.getByLabelText<HTMLInputElement>(
        "Edit Company filter",
      );
      await user.clear(editor);
    }
    await user.keyboard("{Enter}");
  },
  runEditingToEmptyTest =
    async function runEditingToEmptyTest(): Promise<void> {
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");
      await clearChipEditor(user);

      await waitFor(() => {
        expect(
          screen.queryByRole("button", { name: /^Edit Company/ }),
        ).toBeNull();
      });

      await expect(screen.findByText("BBBB")).resolves.toBeInTheDocument();
    },
  runDraftSurvivesRemovalTest =
    async function runDraftSurvivesRemovalTest(): Promise<void> {
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");
      await chooseField(user, "Serial");
      await user.type(filterInput("Serial"), "SER");

      await user.click(
        screen.getByRole("button", { name: "Remove Company PMG" }),
      );

      expect(filterInput("Serial")).toHaveValue("SER");
    },
  runEmptyEnterTest = async function runEmptyEnterTest(): Promise<void> {
    const user = await setupFiltersTable();
    await chooseField(user, "Company");
    await user.keyboard("{Enter}");

    expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
  },
  registerRemovalTestsOne = function registerRemovalTestsOne(): void {
    test("a leading ! negates a chip", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runNegationTest);
    });

    test("a duplicate value is not added twice", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runDuplicateTest);
    });

    test("removing a chip restores the rows", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runRemoveChipTest);
    });
  },
  registerRemovalTestsTwo = function registerRemovalTestsTwo(): void {
    test("clear all removes every chip", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runClearAllTest);
    });

    test("a chip value can be edited in place", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runEditInPlaceTest);
    });

    test("editing a chip to empty removes it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runEditingToEmptyTest);
    });
  },
  registerRemovalTestsThree = function registerRemovalTestsThree(): void {
    test("an uncommitted draft survives a chip removal", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runDraftSurvivesRemovalTest);
    });

    test("enter on an empty field adds nothing", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runEmptyEnterTest);
    });
  };

describe("notes table filter chips", () => {
  registerRemovalTestsOne();
  registerRemovalTestsTwo();
  registerRemovalTestsThree();
});
