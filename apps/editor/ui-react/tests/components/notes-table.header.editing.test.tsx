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
    headerSupportModule;

describe("notes table header collection editing", () => {
  test("keeps Add note out of the rail while the collection is edited", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable({ collectionEditName: "Test", isCollectionEditing: true });

      await screen.findByRole("button", { name: "Delete collection" });

      expect(document.querySelector(".table-rail")).not.toBeNull();
      expect(
        screen.queryByRole("button", { name: "Add note" }),
      ).not.toBeInTheDocument();
    });
  });

  test("offers one commit pair beside the name field while the collection is edited", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable({ collectionEditName: "Test", isCollectionEditing: true });

      const deleteButton = await screen.findByRole("button", {
        name: "Delete collection",
      });

      // Cancel/Save sit right after the field; Delete stays in the rail.
      expect(screen.getAllByRole("button", { name: "Save" })).toHaveLength(1);
      expect(screen.getAllByRole("button", { name: "Cancel" })).toHaveLength(1);
      expect(
        buttonLabelsIn(
          screen
            .getByRole("textbox", { name: "Collection name" })
            .closest("form"),
          "collection form",
        ),
      ).toStrictEqual(["Save", "Cancel"]);
      expect(
        buttonLabelsIn(
          deleteButton.closest(".inline-actions"),
          "collection actions",
        ),
      ).toStrictEqual(["Delete collection"]);
    });
  });

  test("the inline Cancel leaves collection edit without saving", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        onCancelCollectionEdit = vi.fn<() => void>();
      renderTable({
        collectionEditName: "Changed",
        isCollectionEditing: true,
        onCancelCollectionEdit,
      });

      await user.click(await screen.findByRole("button", { name: "Cancel" }));

      expect(onCancelCollectionEdit).toHaveBeenCalledTimes(1);
    });
  });

  test("the commit pair disables and shows progress while the edit saves", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });
});

describe("notes table header emphasis", () => {
  // Uppercasing is the stylesheet's job. Doing it in markup would make a
  // Screen reader shout "CATALOG #" for a column named "Catalog #".
  test("sort button labels keep sentence case for assistive tech", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("only the sorted column carries the active sort class", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("a committed chip carries the active state", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      const user = userEvent.setup();

      await screen.findByText("AAAA");

      expect(
        screen.queryByRole("button", { name: /^Edit Denomination filter/ }),
      ).toBeNull();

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

      await user.click(
        screen.getByRole("button", { name: "Remove Denomination AA" }),
      );

      expect(
        screen.queryByRole("button", { name: /^Edit Denomination filter/ }),
      ).toBeNull();
    });
  });
});
