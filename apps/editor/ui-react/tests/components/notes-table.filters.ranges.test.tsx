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
    commitRefusedRange,
    replaceFilterDraft,
    expectStatusAndCatalogInputCleared,
  } = assertionsModule,
  {
    commitChip,
    getNotes,
    note,
    renderTable,
    setupFiltersTable,
    setupTest,
    typeFilterDraft,
  } = setupModule,
  { THIRD_NOTE_ID, filterInput } = supportModule;

describe("notes table filter chips", () => {
  test("commas split one input into ORed chips", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await commitChip(user, "Company", "PMG,PCGS");

      expect(
        screen.getByRole("button", { name: "Edit Company filter PMG" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Edit Company filter PCGS" }),
      ).toBeInTheDocument();
    });
  });

  test("a range commits one chip per value and filters by them", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({
        notes: [
          note(1, { catalog_number: "23", denomination: "AAAA" }),
          note(2, { catalog_number: "30", denomination: "BBBB" }),
          note(THIRD_NOTE_ID, {
            catalog_number: "25a",
            denomination: "CCCC",
          }),
        ],
      });
      const user = await setupFiltersTable();
      await commitChip(user, "Catalog", "22-25");

      // The rail states exactly what is filtered: one chip per value, just as
      // A comma list would have produced.
      for (const value of ["22", "23", "24", "25"]) {
        expect(
          screen.getByRole("button", {
            name: `Edit Catalog filter ${value}`,
          }),
        ).toBeInTheDocument();
      }

      expect(filterInput("Catalog")).toHaveValue("");

      await waitFor(() => {
        expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      });

      expect(screen.getByText("AAAA")).toBeInTheDocument();
      // Matching is unchanged, so the catalog prefix arm still matches 25a.
      expect(screen.getByText("CCCC")).toBeInTheDocument();
    });
  });

  test("a prefixed range commits prefixed chips", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await commitChip(user, "Grade", "M1-M3");

      for (const value of ["M1", "M2", "M3"]) {
        expect(
          screen.getByRole("button", {
            name: `Edit Grade filter ${value}`,
          }),
        ).toBeInTheDocument();
      }
    });
  });

  test("a slideshow link carrying a range opens with expanded chips", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const hash = "#slideshow/1?f_catalog_number=M1-M8";
      location.hash = hash;
      // The cold-open chips come from the real hash; the live route reads the
      // Router's, so the link has to seed both.
      renderTable(hash);

      // The table behind the slideshow states the same filter the link asked
      // For, one chip per value.
      await expect(
        screen.findByRole("button", {
          name: "Edit Catalog filter M1",
        }),
      ).resolves.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Edit Catalog filter M8" }),
      ).toBeInTheDocument();
    });
  });

  test("a range wider than 100 refuses the commit and keeps the draft", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await typeFilterDraft(user, "Catalog", "1-500{Enter}");

      // Nothing was committed and the typed range is still there to shorten.
      expect(filterInput("Catalog")).toHaveValue("1-500");
      expect(
        screen.queryByRole("button", { name: /^Edit Catalog/ }),
      ).toBeNull();
      expect(screen.getByText("AAAA")).toBeInTheDocument();

      // The refusal takes the commit hint's slot rather than opening a line.
      expect(screen.getByRole("status")).toHaveTextContent(
        "Up to 100 values per range",
      );
      expect(document.querySelector(".table-filter-enter")).toBeNull();
    });
  });

  test("typing after a refused range clears its note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await commitRefusedRange(user);

      // The next keystroke clears it; the note is about that one draft.
      await user.type(filterInput("Catalog"), "0");

      expect(screen.queryByRole("status")).toBeNull();
    });
  });

  test("the refusal note clears on a successful commit and on reset", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await commitRefusedRange(user);
      await replaceFilterDraft(user, "1-5{Enter}");

      expect(screen.queryByRole("status")).toBeNull();
      expect(
        screen.getByRole("button", { name: "Edit Catalog filter 5" }),
      ).toBeInTheDocument();
      expect(filterInput("Catalog")).toHaveValue("");

      // Reset view drops the draft and its note together.
      await commitRefusedRange(user);
      await user.click(screen.getByRole("button", { name: "Reset view" }));

      expectStatusAndCatalogInputCleared();
    });
  });
});
