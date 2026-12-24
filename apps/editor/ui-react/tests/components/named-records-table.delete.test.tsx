import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import namedRecordsTableSupportModule from "./named-records-table.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
    Harness,
    baseRecords,
    confirmDeleteDialog,
    confirmDeleteRow,
    renderTable,
    requireElement,
    setupTest,
  } = namedRecordsTableSupportModule,
  runDeleteRecord = async function runDeleteRecord(): Promise<void> {
    const user = userEvent.setup(),
      onDelete = vi.fn();
    render(<Harness onDelete={onDelete} />);

    await user.click(screen.getByRole("button", { name: "Delete Beta" }));
    await confirmDeleteDialog(user, "Beta");

    expect(onDelete).toHaveBeenCalledWith(2);

    await waitFor(() => {
      expect(screen.queryByText("Beta")).not.toBeInTheDocument();
    });
  },
  runCancelDelete = async function runCancelDelete(): Promise<void> {
    const user = userEvent.setup(),
      onDelete = vi.fn();
    render(<Harness onDelete={onDelete} />);

    await user.click(screen.getByRole("button", { name: "Delete Beta" }));

    {
      const dialog = await screen.findByRole("dialog");
      await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    }

    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.getByText("Beta")).toBeInTheDocument();
  },
  runDeleteFocusReplacement =
    async function runDeleteFocusReplacement(): Promise<void> {
      const user = userEvent.setup();
      renderTable();
      await confirmDeleteRow(user, "Beta");

      {
        const replacement = await screen.findByText("Gamma");
        await waitFor(() => {
          expect(replacement.closest("tr")).toHaveFocus();
        });

        expect(replacement.closest("tr")).toHaveClass(
          "named-record-row--focused",
        );
      }
    },
  runDeleteLastRow = async function runDeleteLastRow(): Promise<void> {
    const user = userEvent.setup(),
      { container } = render(<Harness initialRecords={[baseRecords[0]]} />);

    await user.click(screen.getByRole("button", { name: "Delete Alpha" }));

    {
      const dialog = await screen.findByRole("dialog");
      await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    }

    {
      const anchor = requireElement(
        container.querySelector(".table-focus-anchor"),
      );
      await waitFor(() => {
        expect(anchor).toHaveFocus();
      });
    }
  };

describe("named records delete confirmation", () => {
  test("deletes a record after confirmation", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDeleteRecord);
  });
});

describe("named records delete cancel", () => {
  test("cancelling the confirmation keeps the record", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCancelDelete);
  });
});

describe("named records delete focus", () => {
  test("focus lands on the row that replaces the deleted one", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDeleteFocusReplacement);
  });
});

describe("named records delete last row", () => {
  test("deleting the last row keeps the cursor on the table anchor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDeleteLastRow);
  });
});
