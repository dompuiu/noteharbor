import { describe, expect, test, vi } from "vitest";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import chromeAssertionsModule from "./notes-table.chrome.assertions";
import chromeSupportModule from "./notes-table.chrome.support";
import filterBarModule from "../support/filter-bar";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";

const { chooseFilterField } = filterBarModule,
  { filterTableBy, renderTable, resetViewButton, setupTest } =
    chromeSupportModule,
  {
    assertResetViewKeepsColumns,
    assertResetViewPlacement,
    assertResetViewResult,
    chooseResetViewState,
  } = chromeAssertionsModule;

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
    await import("./notes-table.chrome.virtualizer");
  return virtualizerModule;
});

describe("notes table chrome reset view", () => {
  test("reset view stays hidden on a default view", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");

      expect(resetViewButton()).not.toBeInTheDocument();
    });
  });

  test.each([
    [
      "a committed chip",
      async (user: UserEvent): Promise<void> => {
        await chooseFilterField(user, "Denomination");
        await user.type(
          screen.getByRole("searchbox", { name: "Filter Denomination" }),
          "AAAA{Enter}",
        );
      },
    ],
    [
      "two chips",
      async (user: UserEvent): Promise<void> => {
        await chooseFilterField(user, "Company");
        await user.type(
          screen.getByRole("searchbox", { name: "Filter Company" }),
          "PMG{Enter}",
        );
        await chooseFilterField(user, "Serial");
        await user.type(
          screen.getByRole("searchbox", { name: "Filter Serial" }),
          "SER-1{Enter}",
        );
      },
    ],
    [
      "a non-default sort",
      async (user: UserEvent): Promise<void> => {
        await user.click(screen.getByRole("button", { name: "Denomination" }));
      },
    ],
    [
      "a selection",
      async (user: UserEvent): Promise<void> => {
        await user.click(screen.getByRole("checkbox", { name: "Select AAAA" }));
      },
    ],
  ])("reset view appears after %s", async (_label, change) => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const user = userEvent.setup();

      expect(resetViewButton()).not.toBeInTheDocument();

      await change(user);

      await expect(
        screen.findByRole("button", { name: "Reset view" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("reset view clears the query, filters, sort and selection but keeps the columns", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const user = userEvent.setup();

      await chooseResetViewState(user);

      expect(
        screen.queryByRole("columnheader", { name: "Serial" }),
      ).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Reset view" }));

      assertResetViewResult();
      assertResetViewKeepsColumns();
    });
  });

  // Reset sits to the left of Columns so the pair grows leftwards: Columns
  // Keeps the card's right edge, and no empty slot has to hold a space for a
  // Control that may not exist.
  test("reset view sits before Columns in the rail", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();

      await screen.findByText("AAAA");
      const user = userEvent.setup();

      await filterTableBy(user, "Denomination", "AAAA");

      {
        const reset = await screen.findByRole("button", { name: "Reset view" }),
          columns = screen.getByRole("button", { name: "Columns" });

        assertResetViewPlacement(reset, columns);
      }
    });
  });
});
