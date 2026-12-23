import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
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

const { chooseTagsFieldWithClosedSuggestions, selectTagSuggestion } =
    assertionsModule,
  {
    chooseField,
    commitChip,
    getNotes,
    makeTag,
    note,
    setupFiltersTable,
    setupTest,
  } = setupModule,
  { THIRD_NOTE_ID, filterInput } = supportModule;

describe("notes table filter chips", () => {
  test("the Tags field opens its list only on typing or Down", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({
        notes: [
          note(1, {
            denomination: "AAAA",
            tags: [
              makeTag({ name: "2 digits" }),
              makeTag({ name: "BNR: 298b" }),
            ],
          }),
          note(2, { denomination: "BBBB" }),
          note(THIRD_NOTE_ID, { denomination: "CCCC" }),
        ],
      });
      const user = await setupFiltersTable(),
        list = await chooseTagsFieldWithClosedSuggestions(user);

      expect(
        within(list).getByRole("option", { name: "2 digits" }),
      ).toBeInTheDocument();
      expect(filterInput("Tags")).toHaveFocus();

      await user.type(filterInput("Tags"), "2");

      expect(
        within(list).getByRole("option", { name: "2 digits" }),
      ).toBeInTheDocument();
      expect(
        within(list).getByRole("option", { name: "BNR: 298b" }),
      ).toBeInTheDocument();
      // Creating a tag belongs to the note editor, not the table filter.
      expect(within(list).queryByRole("option", { name: /Create/ })).toBeNull();
    });
  });

  test("picking a tag suggestion commits its chip", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({
        notes: [
          note(1, {
            denomination: "AAAA",
            tags: [makeTag({ name: "2 digits" })],
          }),
          note(2, { denomination: "BBBB" }),
          note(THIRD_NOTE_ID, { denomination: "CCCC" }),
        ],
      });
      const user = await setupFiltersTable();
      await selectTagSuggestion(user, "2 digits");

      await expect(
        screen.findByRole("button", {
          name: "Edit Tags filter 2 digits",
        }),
      ).resolves.toBeInTheDocument();
      expect(filterInput("Tags")).toHaveValue("");
      expect(
        screen.queryByRole("listbox", { name: "Tag suggestions" }),
      ).toBeNull();
    });
  });

  test("a tag pick follows Replace and clears every chip", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({
        notes: [
          note(1, {
            denomination: "AAAA",
            grading_company: "PMG",
            tags: [makeTag({ name: "Rare" })],
          }),
          note(2, {
            denomination: "BBBB",
            grading_company: "PCGS",
            tags: [makeTag({ name: "Rare" })],
          }),
        ],
      });
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG");
      await waitFor(() => {
        expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      });

      await selectTagSuggestion(user, "Rare");

      // The tag pick commits through Replace, so the Company chip goes too.
      expect(
        screen.queryByRole("button", { name: "Edit Company filter PMG" }),
      ).toBeNull();
      await expect(
        screen.findByRole("button", {
          name: "Edit Tags filter Rare",
        }),
      ).resolves.toBeInTheDocument();
      expect(screen.getByText("BBBB")).toBeInTheDocument();
    });
  });

  test("an unknown tag has no create row but still commits on Enter", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({
        notes: [
          note(1, {
            denomination: "AAAA",
            tags: [makeTag({ name: "2 digits" })],
          }),
          note(2, { denomination: "BBBB" }),
          note(THIRD_NOTE_ID, { denomination: "CCCC" }),
        ],
      });
      const user = await setupFiltersTable();
      await chooseField(user, "Tags");
      await user.type(filterInput("Tags"), "never seen");

      expect(
        screen.getByRole("listbox", { name: "Tag suggestions" }),
      ).toBeInTheDocument();
      expect(screen.getByText("No matching tags.")).toBeInTheDocument();
      expect(screen.queryByRole("option", { name: /Create/ })).toBeNull();

      await user.keyboard("{Enter}");

      await expect(
        screen.findByRole("button", {
          name: "Edit Tags filter never seen",
        }),
      ).resolves.toBeInTheDocument();
    });
  });
});
