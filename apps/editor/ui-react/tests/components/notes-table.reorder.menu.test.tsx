import { describe, expect, test, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import keyboardSupportModule from "./notes-table.reorder.keyboard-support";
import menuSupportModule from "./notes-table.reorder.menu-support";
import reorderSupportModule from "./notes-table.reorder.support";
import runWithSetupModule from "../support/run-with-setup";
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
    await import("./notes-table.reorder.virtualizer");

  return virtualizerModule;
});

const {
    FIFTH_NOTE_ID,
    FOURTH_NOTE_ID,
    THIRD_NOTE_ID,
    renderTable,
    renderTableWithNotes,
    reorderNotes,
    rowDenominations,
    sampleFiveNotes,
    setupTest,
  } = reorderSupportModule,
  { waitForReorderCall } = keyboardSupportModule,
  {
    expectBulkBarMovesDisabled,
    expectFirstRowMenuEdgeState,
    moveRowThroughMenu,
    moveRowViaMenu,
    openRowMenuAndRefocusTrigger,
  } = menuSupportModule;

describe("notes table reorder row menu", () => {
  test("the row menu hides the move items when the view cannot reorder", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      await screen.findByText("AAAA");
      await user.click(screen.getByRole("button", { name: "Company" }));
      await user.click(
        screen.getByRole("button", { name: "Actions for AAAA" }),
      );

      {
        const menu = await screen.findByRole("menu", {
          name: "Actions for AAAA",
        });

        expect(
          within(menu).queryByRole("menuitem", { name: "Move up" }),
        ).not.toBeInTheDocument();
        expect(
          within(menu).queryByRole("menuitem", { name: "Move down" }),
        ).not.toBeInTheDocument();
      }
    });
  });

  test("the row menu disables the edge moves and moves only its row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = renderTableWithNotes({ notes: sampleFiveNotes() });

      await screen.findByText("AAAA");
      await expectFirstRowMenuEdgeState(user);
      await moveRowViaMenu(container, user);

      expect(screen.getByLabelText("Select BBBB")).toBeChecked();
      expect(screen.getByLabelText("Select CCCC")).toBeChecked();

      expectBulkBarMovesDisabled();

      await waitForReorderCall([
        1,
        2,
        FOURTH_NOTE_ID,
        THIRD_NOTE_ID,
        FIFTH_NOTE_ID,
      ]);

      expect(reorderNotes).toHaveBeenCalledTimes(1);
    });
  });

  test("the menu on a row outside the selection moves that row alone", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = renderTableWithNotes({ notes: sampleFiveNotes() });

      await screen.findByText("AAAA");
      await user.click(screen.getByLabelText("Select BBBB"));
      await user.click(screen.getByLabelText("Select CCCC"));
      await moveRowThroughMenu(user, "EEEE", "Move up");

      expect(rowDenominations(container)).toStrictEqual([
        "AAAA",
        "BBBB",
        "CCCC",
        "EEEE",
        "DDDD",
      ]);

      await waitForReorderCall([
        1,
        2,
        THIRD_NOTE_ID,
        FIFTH_NOTE_ID,
        FOURTH_NOTE_ID,
      ]);

      expect(reorderNotes).toHaveBeenCalledTimes(1);
    });
  });

  test("an open row menu keeps its keys instead of reordering the row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = renderTable();

      await screen.findByText("AAAA");
      await openRowMenuAndRefocusTrigger(user);
      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");

      expect(reorderNotes).not.toHaveBeenCalled();
      expect(rowDenominations(container)).toStrictEqual([
        "AAAA",
        "BBBB",
        "CCCC",
      ]);
    });
  });
});
