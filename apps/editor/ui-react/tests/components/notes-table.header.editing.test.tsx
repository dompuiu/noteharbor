import { describe, expect, test, vi } from "vitest";
import filterBarModule from "../support/filter-bar";
import headerSupportModule from "./notes-table.header.support";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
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
    await import("./notes-table.header.virtualizer");

  return virtualizerModule;
});

const { chooseFilterField } = filterBarModule,
  { buttonLabelsIn, renderTable, setupTest, sortButtonLabels } =
    headerSupportModule,
  addNoteOutRail = async function addNoteOutRail(): Promise<void> {
    renderTable({ collectionEditName: "Test", isCollectionEditing: true });

    await screen.findByRole("button", { name: "Delete collection" });

    expect(document.querySelector(".table-rail")).not.toBeNull();
    expect(
      screen.queryByRole("button", { name: "Add note" }),
    ).not.toBeInTheDocument();
  },
  expectOneSaveAndCancel = function expectOneSaveAndCancel(): void {
    expect(screen.getAllByRole("button", { name: "Save" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Cancel" })).toHaveLength(1);
  },
  expectCollectionFormLabels = function expectCollectionFormLabels(): void {
    // Cancel/Save sit right after the field; Delete stays in the rail.
    expect(
      buttonLabelsIn(
        screen
          .getByRole("textbox", { name: "Collection name" })
          .closest("form"),
        "collection form",
      ),
    ).toStrictEqual(["Save", "Cancel"]);
  },
  expectDeleteActionLabel = function expectDeleteActionLabel(
    deleteButton: LockedHTMLElement,
  ): void {
    expect(
      buttonLabelsIn(
        deleteButton.closest(".inline-actions"),
        "collection actions",
      ),
    ).toStrictEqual(["Delete collection"]);
  },
  offersOneCommitPair = async function offersOneCommitPair(): Promise<void> {
    renderTable({ collectionEditName: "Test", isCollectionEditing: true });

    const deleteButton = await screen.findByRole("button", {
      name: "Delete collection",
    });
    expectOneSaveAndCancel();
    expectCollectionFormLabels();
    expectDeleteActionLabel(deleteButton);
  },
  inlineCancelCollectionEdit =
    async function inlineCancelCollectionEdit(): Promise<void> {
      const user = userEvent.setup(),
        onCancelCollectionEdit = vi.fn<() => void>();
      renderTable({
        collectionEditName: "Changed",
        isCollectionEditing: true,
        onCancelCollectionEdit,
      });

      await user.click(await screen.findByRole("button", { name: "Cancel" }));

      expect(onCancelCollectionEdit).toHaveBeenCalledTimes(1);
    },
  commitPairDisablesShows =
    async function commitPairDisablesShows(): Promise<void> {
      renderTable({
        canSaveCollectionEdit: true,
        collectionEditName: "Changed",
        isCollectionEditing: true,
        savingCollectionEdit: true,
      });

      await expect(
        screen.findByRole("button", { name: "Saving…" }),
      ).resolves.toBeDisabled();
      expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    },
  sortButtonLabelsKeep = async function sortButtonLabelsKeep(): Promise<void> {
    const { container } = renderTable();

    await screen.findByLabelText("Reorder AAAA");

    {
      const labels = sortButtonLabels(container);

      expect(labels.length).toBeGreaterThan(0);
      expect(labels).toContain("Denomination");
      expect(labels).toContain("Catalog #");
      expect(labels).not.toContain("DENOMINATION");
      expect(labels).not.toContain("CATALOG #");
    }
  },
  onlySortedColumnCarries =
    async function onlySortedColumnCarries(): Promise<void> {
      renderTable();
      const user = userEvent.setup(),
        idButton = await screen.findByRole("button", { name: /^#/ }),
        denominationButton = screen.getByRole("button", {
          name: /Denomination/,
        });

      expect(idButton.classList.contains("sort-button--active")).toBe(true);
      expect(denominationButton.classList.contains("sort-button--active")).toBe(
        false,
      );

      await user.click(denominationButton);

      expect(idButton.classList.contains("sort-button--active")).toBe(false);
      expect(denominationButton.classList.contains("sort-button--active")).toBe(
        true,
      );
    },
  expectNoDenominationChip = function expectNoDenominationChip(): void {
    expect(
      screen.queryByRole("button", { name: /^Edit Denomination filter/ }),
    ).toBeNull();
  },
  addDenominationChip = async function addDenominationChip(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await chooseFilterField(user, "Denomination");
    await user.type(
      screen.getByRole("searchbox", { name: "Filter Denomination" }),
      "AA{Enter}",
    );

    await expect(
      screen.findByRole("button", {
        name: "Edit Denomination filter AA",
      }),
    ).resolves.toBeInTheDocument();
  },
  committedChipCarriesActive =
    async function committedChipCarriesActive(): Promise<void> {
      renderTable();
      const user = userEvent.setup();

      await screen.findByText("AAAA");
      expectNoDenominationChip();
      await addDenominationChip(user);
      await user.click(
        screen.getByRole("button", { name: "Remove Denomination AA" }),
      );
      expectNoDenominationChip();
    },
  registerNotesTableHeaderA = function registerNotesTableHeaderA(): void {
    test("keeps Add note out of the rail while the collection is edited", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, addNoteOutRail);
    });

    test("offers one commit pair beside the name field while the collection is edited", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, offersOneCommitPair);
    });

    test("the inline Cancel leaves collection edit without saving", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, inlineCancelCollectionEdit);
    });
  },
  registerNotesTableHeaderB = function registerNotesTableHeaderB(): void {
    test("the commit pair disables and shows progress while the edit saves", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, commitPairDisablesShows);
    });
  },
  registerNotesTableHeaderAMore =
    function registerNotesTableHeaderAMore(): void {
      // Uppercasing is the stylesheet's job. Doing it in markup would make a
      // Screen reader shout "CATALOG #" for a column named "Catalog #".
      test("sort button labels keep sentence case for assistive tech", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, sortButtonLabelsKeep);
      });

      test("only the sorted column carries the active sort class", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, onlySortedColumnCarries);
      });
    },
  registerNotesTableHeaderBMore =
    function registerNotesTableHeaderBMore(): void {
      test("a committed chip carries the active state", async () => {
        expect.hasAssertions();

        await runWithSetupModule(setupTest, committedChipCarriesActive);
      });
    };

describe("notes table header collection editing", () => {
  registerNotesTableHeaderA();
  registerNotesTableHeaderB();
});

describe("notes table header emphasis", () => {
  registerNotesTableHeaderAMore();
  registerNotesTableHeaderBMore();
});
