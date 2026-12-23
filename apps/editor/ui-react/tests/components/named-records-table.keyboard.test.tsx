import { describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import namedRecordsTableSupportModule from "./named-records-table.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const {
  Harness,
  pressRowWithMouse,
  renderTable,
  requireElement,
  rowFor,
  setupTest,
} = namedRecordsTableSupportModule;

describe("named records table keyboard navigation", () => {
  test("down and up arrows move the row cursor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      rowFor("Alpha").focus();

      await user.keyboard("{ArrowDown}");

      expect(rowFor("Beta")).toHaveFocus();
      expect(rowFor("Beta")).toHaveClass("named-record-row--focused");

      await user.keyboard("{ArrowUp}");

      expect(rowFor("Alpha")).toHaveFocus();
    });
  });

  test("j / k alias the arrow keys", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      rowFor("Alpha").focus();

      await user.keyboard("j");

      expect(rowFor("Beta")).toHaveFocus();

      await user.keyboard("k");

      expect(rowFor("Alpha")).toHaveFocus();
    });
  });

  test("the cursor clamps at the ends of the list", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      rowFor("Alpha").focus();
      await user.keyboard("{ArrowUp}");

      expect(rowFor("Alpha")).toHaveFocus();

      rowFor("Gamma").focus();
      await user.keyboard("{ArrowDown}");

      expect(rowFor("Gamma")).toHaveFocus();
    });
  });

  test("the Home and End keys jump to the first and last row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      rowFor("Beta").focus();

      await user.keyboard("{End}");

      expect(rowFor("Gamma")).toHaveFocus();

      await user.keyboard("{Home}");

      expect(rowFor("Alpha")).toHaveFocus();
    });
  });

  test("page down and page up move a page and clamp", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      rowFor("Alpha").focus();

      await user.keyboard("{PageDown}");

      expect(rowFor("Gamma")).toHaveFocus();

      await user.keyboard("{PageUp}");

      expect(rowFor("Alpha")).toHaveFocus();
    });
  });

  test("shift+Arrow does not pull the row focus", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      rowFor("Alpha").focus();

      await user.keyboard("{Shift>}{ArrowDown}{/Shift}");
      await user.keyboard("{Shift>}{ArrowUp}{/Shift}");

      expect(rowFor("Alpha")).toHaveFocus();
    });
  });

  test("escape on a focused row drops the cursor to the table anchor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = renderTable();

      rowFor("Alpha").focus();
      await user.keyboard("{Escape}");

      {
        const anchor = requireElement(
          container.querySelector(".table-focus-anchor"),
        );

        expect(anchor).toHaveFocus();
      }

      expect(rowFor("Alpha")).not.toHaveClass("named-record-row--focused");
    });
  });

  test("down arrow from an unfocused screen starts on the first row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      document.body.focus();
      await user.keyboard("{ArrowDown}");

      expect(rowFor("Alpha")).toHaveFocus();
    });
  });

  test("a mouse press focuses a row without painting the cursor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      {
        const beta = pressRowWithMouse("Beta");

        expect(beta).toHaveFocus();
        expect(beta).not.toHaveClass("named-record-row--focused");
      }

      await user.keyboard("{ArrowDown}");

      expect(rowFor("Gamma")).toHaveFocus();
      expect(rowFor("Gamma")).toHaveClass("named-record-row--focused");
    });
  });
});

describe("named records table shortcuts", () => {
  test("`a` opens the add row and focuses its input", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      await user.keyboard("a");

      expect(
        screen.getByRole("textbox", { name: "New collection name" }),
      ).toHaveFocus();
    });
  });

  test("`e` begins editing the focused row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();

      rowFor("Beta").focus();
      await user.keyboard("e");

      expect(
        screen.getByRole("textbox", { name: "Rename Beta" }),
      ).toHaveFocus();
    });
  });

  test("`d` deletes the focused row after confirmation", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        onDelete = vi.fn();
      render(<Harness onDelete={onDelete} />);

      rowFor("Beta").focus();
      await user.keyboard("d");

      {
        const dialog = await screen.findByRole("dialog");

        expect(
          within(dialog).getByRole("heading", { name: 'Delete "Beta"?' }),
        ).toBeInTheDocument();

        await user.click(
          within(dialog).getByRole("button", { name: "Delete" }),
        );
      }

      expect(onDelete).toHaveBeenCalledWith(2);
    });
  });

  test("`a`/`e`/`d` do nothing while typing in a field", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        onDelete = vi.fn();
      render(<Harness onDelete={onDelete} />);

      await user.click(screen.getByRole("button", { name: "Rename Beta" }));
      {
        const input = screen.getByRole("textbox", { name: "Rename Beta" });
        await user.type(input, "aead");

        expect(input).toHaveValue("Betaaead");
      }

      expect(onDelete).not.toHaveBeenCalled();
    });
  });
});
