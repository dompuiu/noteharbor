import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import selectionSupportModule from "./notes-table.selection.support";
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
    await import("./notes-table.selection.virtualizer");

  return virtualizerModule;
});

const { focusRow, renderTable, rowFor, setupTest } = selectionSupportModule;

describe("notes table selection tint", () => {
  test("ticking a row tints it and unticking clears the tint", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        user = userEvent.setup();
      await screen.findByText("AAAA");

      expect(rowFor(container, "AAAA")).not.toHaveClass(
        "table-row-link--selected",
      );

      await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
      await waitFor(() => {
        expect(rowFor(container, "AAAA")).toHaveClass(
          "table-row-link--selected",
        );
      });

      expect(rowFor(container, "BBBB")).not.toHaveClass(
        "table-row-link--selected",
      );

      await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
      await waitFor(() => {
        expect(rowFor(container, "AAAA")).not.toHaveClass(
          "table-row-link--selected",
        );
      });
    });
  });

  test("the keyboard cursor keeps its own highlight on a row that is not selected", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = renderTable(),
        user = userEvent.setup();
      await screen.findByText("AAAA");

      await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
      focusRow(rowFor(container, "BBBB"));

      expect(rowFor(container, "BBBB")).toHaveClass("table-row-link--active");
      expect(rowFor(container, "BBBB")).not.toHaveClass(
        "table-row-link--selected",
      );
      expect(rowFor(container, "AAAA")).toHaveClass("table-row-link--selected");
      expect(rowFor(container, "AAAA")).not.toHaveClass(
        "table-row-link--active",
      );
    });
  });
});
