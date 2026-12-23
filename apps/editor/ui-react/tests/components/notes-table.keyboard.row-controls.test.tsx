import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import coreSupportModule from "./notes-table.keyboard.support";
import runWithSetupModule from "../support/run-with-setup";
import selectionSupportModule from "./notes-table.keyboard.selection.support";
import tableSupportModule from "./notes-table.keyboard.table.support";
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
    await import("./notes-table.keyboard.virtualizer");
  return virtualizerModule;
});

const { actionsButtonFor, focusRowCheckbox, rowCheckbox } = coreSupportModule,
  {
    currentHash,
    findRow,
    renderTable,
    setupTableView,
    setupTest,
    setupThreeNotes,
  } = tableSupportModule,
  { openRowActionsMenu } = selectionSupportModule;

describe("notes table keyboard focus inside a row", () => {
  test("escape on the row checkbox drops the row cursor to the table anchor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { user, view } = setupTableView(),
        row = await findRow(),
        checkbox = rowCheckbox();

      checkbox.focus();

      expect(checkbox).toHaveFocus();

      await waitFor(() => {
        expect(row).toHaveClass("table-row-link--active");
      });

      await user.keyboard("{Escape}");

      expect(view.container.querySelector(".table-focus-anchor")).toHaveFocus();

      await waitFor(() => {
        expect(row).not.toHaveClass("table-row-link--active");
      });
    });
  });

  test("escape on the denomination link drops the row cursor to the table anchor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { user, view } = setupTableView(),
        row = await findRow(),
        link = screen.getByRole("link", { name: "ZZTEST" });

      link.focus();

      expect(link).toHaveFocus();

      await waitFor(() => {
        expect(row).toHaveClass("table-row-link--active");
      });

      await user.keyboard("{Escape}");

      expect(view.container.querySelector(".table-focus-anchor")).toHaveFocus();

      await waitFor(() => {
        expect(row).not.toHaveClass("table-row-link--active");
      });
    });
  });

  test("escape on the actions button drops the row cursor to the table anchor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { user, view } = setupTableView(),
        row = await findRow(),
        actionsButton = actionsButtonFor("ZZTEST");

      actionsButton.focus();

      expect(actionsButton).toHaveFocus();

      await waitFor(() => {
        expect(row).toHaveClass("table-row-link--active");
      });

      await user.keyboard("{Escape}");

      expect(view.container.querySelector(".table-focus-anchor")).toHaveFocus();

      await waitFor(() => {
        expect(row).not.toHaveClass("table-row-link--active");
      });

      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });
  });
});

describe("notes table keyboard actions menu escape", () => {
  test("escape closes an open actions menu before dropping the row cursor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { user, view } = setupTableView(),
        row = await findRow(),
        actionsButton = actionsButtonFor("ZZTEST");

      await openRowActionsMenu(user, actionsButton, "Actions for ZZTEST");
      await user.keyboard("{Escape}");

      expect(actionsButton).toHaveFocus();
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();

      await waitFor(() => {
        expect(row).toHaveClass("table-row-link--active");
      });

      await user.keyboard("{Escape}");

      expect(view.container.querySelector(".table-focus-anchor")).toHaveFocus();

      await waitFor(() => {
        expect(row).not.toHaveClass("table-row-link--active");
      });
    });
  });
});

describe("table shortcuts while a row checkbox has focus", () => {
  test("/ focuses the search field", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupThreeNotes, async () => {
      const user = userEvent.setup();
      renderTable();
      await focusRowCheckbox();

      await user.keyboard("/");

      expect(
        screen.getByRole("searchbox", { name: "Filter Catalog" }),
      ).toHaveFocus();
    });
  });

  test("o opens the focused row's actions menu", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupThreeNotes, async () => {
      const user = userEvent.setup();
      renderTable();
      await focusRowCheckbox();

      await user.keyboard("o");

      await expect(
        screen.findByRole("menu", { name: "Actions for BBBB" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("? opens the keyboard shortcut help", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupThreeNotes, async () => {
      const user = userEvent.setup();
      renderTable();
      await focusRowCheckbox();

      await user.keyboard("?");

      await expect(
        screen.findByRole("dialog", { name: "Keyboard shortcuts" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("enter opens the focused note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupThreeNotes, async () => {
      const user = userEvent.setup();
      renderTable();
      await focusRowCheckbox();

      await user.keyboard("{Enter}");

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/2");
      });
    });
  });
});
