import { describe, expect, test, vi } from "vitest";
import assertionsModule from "./notes-table.filters.assertions";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
import setupModule from "./notes-table.filters.setup";
import supportModule from "./notes-table.filters.support";
import userEvent from "@testing-library/user-event";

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
    renderTable,
    setupFiltersTable,
    setupTest,
    tagNotes,
    typeFilterDraft,
  } = setupModule,
  {
    expectModeControlAndInputFocus,
    expectModeFlipKeepsCatalogDraft,
    expectRefusedRangeKeepsCatalog22,
    pickTagSuggestionAfterTyping,
    replaceFilterDraft,
    selectTagSuggestion,
    tabToModeControl,
  } = assertionsModule,
  {
    THIRD_NOTE_ID,
    filterInput,
    filterModeButton,
    latchAdd,
    requireElement,
    expectTypingCommitHint,
    expectTypingCommitHintKeycapsAndButton,
  } = supportModule,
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
  ];

describe("notes table filter commit mode", () => {
  test("clicking the mode control flips, keeps the draft and returns focus", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({ notes: numberedNotes });
      const user = await setupFiltersTable();
      await typeFilterDraft(user, "Catalog", "23");

      await user.click(filterModeButton("Add"));

      expectModeFlipKeepsCatalogDraft();
      await user.keyboard("{Enter}");

      expect(
        screen.getByRole("button", { name: "Edit Catalog filter 23" }),
      ).toBeInTheDocument();
    });
  });

  test("a tag suggestion pick follows Replace", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({ notes: tagNotes });
      const user = await setupFiltersTable();
      await selectTagSuggestion(user, "2 digits");

      expect(
        screen.getByRole("button", { name: "Edit Tags filter 2 digits" }),
      ).toBeInTheDocument();

      await pickTagSuggestionAfterTyping(user, "BNR", "BNR: 298b");

      expect(
        screen.queryByRole("button", {
          name: "Edit Tags filter 2 digits",
        }),
      ).toBeNull();
      expect(
        screen.getByRole("button", {
          name: "Edit Tags filter BNR: 298b",
        }),
      ).toBeInTheDocument();
    });
  });

  test("a refused range keeps the draft, the chips and the latched mode", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNotes).mockResolvedValue({ notes: numberedNotes });
      const user = await setupFiltersTable();
      await commitChip(user, "Catalog", "22");
      await latchAdd(user);
      await user.type(filterInput("Catalog"), "1-500{Enter}");

      expectRefusedRangeKeepsCatalog22();

      // Add survived the refusal: the next commit keeps the first chip.
      await replaceFilterDraft(user, "23{Enter}");

      expect(
        screen.getByRole("button", { name: "Edit Catalog filter 22" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Edit Catalog filter 23" }),
      ).toBeInTheDocument();
    });
  });

  test("hiding a filtered column drops its chips and keeps the mode", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await user.click(filterInput("Catalog"));
      await latchAdd(user);
      await commitChip(user, "Company", "PMG");

      await user.click(screen.getByRole("button", { name: /Columns/ }));
      await user.click(screen.getByRole("checkbox", { name: "Company" }));

      expect(
        screen.queryByRole("button", { name: /^Edit Company/ }),
      ).toBeNull();
      expect(filterModeButton("Replace")).toBeInTheDocument();
    });
  });

  test("the latched mode survives a remount", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { unmount } = renderTable(),
        user = userEvent.setup();

      await screen.findByText("AAAA");
      await user.click(filterModeButton("Add"));

      expect(filterModeButton("Replace")).toBeInTheDocument();

      unmount();
      renderTable();
      await screen.findByText("AAAA");

      expect(filterModeButton("Replace")).toBeInTheDocument();
    });
  });

  test("the mode control flips from the keyboard and returns focus", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await user.click(filterInput("Catalog"));
      await user.tab();

      expect(filterModeButton("Add")).toHaveFocus();

      await user.keyboard("{Enter}");

      expectModeControlAndInputFocus("Replace");
      await tabToModeControl(user, "Replace");
      await user.keyboard(" ");

      expectModeControlAndInputFocus("Add");
    });
  });

  test("at rest the mode control leads the / keycap", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      await screen.findByText("AAAA");

      const field = requireElement(
          document.querySelector<HTMLElement>(".table-search--scoped"),
          "filter field",
        ),
        button = filterModeButton("Add"),
        keycap = requireElement(
          field.querySelector<HTMLElement>(".table-search-hint"),
          "filter keycap",
        );

      expect(button).toHaveTextContent("replace");
      expect(button).toHaveAttribute(
        "title",
        "Click or Shift+Enter to switch to Add",
      );
      expect(keycap).toHaveTextContent("/");
      expect([...field.children].indexOf(button)).toBeLessThan(
        [...field.children].indexOf(keycap),
      );
    });
  });

  test("typing names the commit and the flip key beside it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = await setupFiltersTable();
      await user.type(filterInput("Catalog"), "22");

      {
        const hint = requireElement(
          document.querySelector<HTMLElement>(".table-filter-enter"),
          "commit hint",
        );

        expect(hint).toHaveTextContent("⏎");

        expectTypingCommitHint(hint);
        expectTypingCommitHintKeycapsAndButton(hint);
      }
    });
  });
});
