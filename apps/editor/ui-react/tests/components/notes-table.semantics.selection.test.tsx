import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import semanticsSupport from "./notes-table.semantics.support";
import userEvent from "@testing-library/user-event";

const { currentHash, renderTable, requireElement, rowFor, setupTest } =
  semanticsSupport;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      deleteNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/collections", () => {
  const returnValue = {
    default: {
      useCollections: (): {
        collections: { id: number; is_default: number; name: string }[];
      } => {
        const returnValue = {
          collections: [{ id: 1, is_default: 1, name: "Test" }],
        };
        return returnValue;
      },
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.semantics.virtualizer");
  return virtualizerModule;
});

describe("notes table semantics", () => {
  test("focus returns to the replacement row after a delete", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("BBBB");

      await user.click(
        screen.getByRole("button", { name: "Actions for BBBB" }),
      );
      await user.click(screen.getByRole("menuitem", { name: "Delete" }));
      await user.click(
        within(await screen.findByRole("dialog")).getByRole("button", {
          name: "Delete",
        }),
      );

      await waitFor(() => {
        expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
      });
      await waitFor(() => {
        expect(rowFor("CCCC")).toHaveFocus();
      });

      expect(rowFor("CCCC")).toHaveClass("table-row-link--active");
    });
  });

  test("a click on the selection cell toggles the checkbox", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      {
        const checkbox = within(rowFor("AAAA")).getByRole("checkbox"),
          cell = requireElement(checkbox.closest("td"));

        await user.click(cell);

        expect(checkbox).toBeChecked();
      }

      // The cell's own click still stops at the selection: it must not open
      // The note the way the rest of the row does.
      expect(currentHash()).not.toContain("slideshow");
    });
  });

  test("a click on the selection header cell selects every visible row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      {
        const selectAll = screen.getByRole("checkbox", {
            name: "Select all visible rows",
          }),
          cell = requireElement(selectAll.closest("th"));

        await user.click(cell);
      }

      for (const denomination of ["AAAA", "BBBB", "CCCC"]) {
        expect(
          within(rowFor(denomination)).getByRole("checkbox"),
        ).toBeChecked();
      }
    });
  });
});
