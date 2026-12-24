import { describe, expect, test, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import findSupportModule from "./notes-table.find.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: findVirtualizerModule } =
    await import("./notes-table.find.virtualizer");
  return { default: findVirtualizerModule.default };
});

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

const { expectFindCount, findInput, openFind, renderTable, rowFor, setupTest } =
    findSupportModule,
  runRowMenuFindTest = async function runRowMenuFindTest(): Promise<void> {
    const user = userEvent.setup();
    {
      const { container } = renderTable();

      await screen.findByText("Fr. 2,300 Alpha");
      await user.click(
        within(rowFor(container, "Fr. 2,300 Alpha")).getByRole("button", {
          name: "Actions for Fr. 2,300 Alpha",
        }),
      );
    }

    await user.keyboard("{Control>}f{/Control}");

    expect(
      screen.queryByRole("search", { name: "Find in this view" }),
    ).not.toBeInTheDocument();
  },
  runNoSavedFindTest = async function runNoSavedFindTest(): Promise<void> {
    const user = userEvent.setup();
    renderTable();

    await screen.findByText("Fr. 2,300 Alpha");
    await openFind(user);
    await user.type(findInput(), "2300");
    await expectFindCount("1 of 3");

    await user.type(findInput(), "{Escape}");

    expect(localStorage.getItem("noteharbor.notesTableState.1")).toBeNull();
  },
  registerFindKeyTests = function registerFindKeyTests(): void {
    test("a row menu keeps ctrl/cmd+F to the browser", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runRowMenuFindTest);
    });

    test("never writes find state to saved table state", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runNoSavedFindTest);
    });
  };

describe("notes table find", () => {
  registerFindKeyTests();
});
