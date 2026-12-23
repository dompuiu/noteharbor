import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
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

const { commitChip, renderTable, setupTest } = setupModule,
  { filterHint, filterModeButton, requireElement } = supportModule,
  replaceHint = "New values replace every filter",
  addHint =
    "Pick a field, type, press ⏎. Same field ORs, different fields AND.";

describe("notes table filter hint", () => {
  test("the idle rail states the Replace default beside the field", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      await screen.findByText("AAAA");

      const hint = requireElement(filterHint(), "filter hint"),
        rail = document.querySelector(".table-rail");

      expect(hint).toHaveTextContent(replaceHint);
      expect(rail).toContainElement(hint);
      expect(hint).toHaveClass("table-filter-hint");
      // The Replace sentence names no key: the field's own hint carries ⏎.
      expect(hint.querySelector("kbd")).toBeNull();
      expect(
        screen.queryByRole("button", { name: "How filters combine" }),
      ).toBeNull();
    });
  });

  test("add mode restores the OR/AND sentence", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      const user = userEvent.setup();

      await screen.findByText("AAAA");
      await user.click(filterModeButton("Add"));

      expect(filterHint()).toHaveTextContent(addHint);
      expect(
        requireElement(filterHint(), "filter hint").querySelector("kbd"),
      ).toHaveTextContent("⏎");
    });
  });

  test("the first chip takes the hint's slot, and Clear all puts it back", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      const user = userEvent.setup();

      await screen.findByText("AAAA");
      await commitChip(user, "Company", "PMG");

      expect(filterHint()).toBeNull();
      expect(
        screen.getByRole("button", { name: "Edit Company filter PMG" }),
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Clear all" }));

      await waitFor(() => {
        expect(filterHint()).toHaveTextContent(replaceHint);
      });

      expect(document.querySelector(".table-filter-chips")).toBeNull();
    });
  });
});
