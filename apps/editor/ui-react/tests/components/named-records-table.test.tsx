import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import NamedRecordsTable from "../../src/components/named-records-table";
import namedRecordsTableSupportModule from "./named-records-table.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

interface NamedRecord {
  readonly id: number;
  readonly name: string;
  readonly isDefault: boolean;
}

const {
    COUNT_PER_RECORD,
    Harness,
    abandonRenameWithEscape,
    addNamedRecord,
    baseRecords,
    isFilledStar,
    renameRowWithEnter,
    renderTable,
    rowFor,
    setupTest,
  } = namedRecordsTableSupportModule,
  renderExtraColumnsTable = function renderExtraColumnsTable(): void {
    render(
      <NamedRecordsTable<NamedRecord>
        ariaLabel="Records"
        extraColumns={[
          {
            elementClass: "named-records-count-cell",
            header: "Notes",
            key: "count",
            render: (record): number => record.id * COUNT_PER_RECORD,
          },
        ]}
        onCreate={vi.fn()}
        onDelete={vi.fn()}
        onSetDefault={vi.fn()}
        onUpdate={vi.fn()}
        records={baseRecords}
      />,
    );
  },
  runExtraColumns = function runExtraColumns(): void {
    renderExtraColumnsTable();

    const cells = Array.from(
      screen
        .getByRole("table")
        .querySelectorAll(":scope tbody .named-records-count-cell"),
      (cell: LockedElement) => cell.textContent,
    );

    expect(cells).toStrictEqual(["10", "20", "30"]);
    expect(
      screen.getByRole("columnheader", { name: "Notes" }),
    ).toBeInTheDocument();
  },
  expectDefaultButton = function expectDefaultButton(name: string): void {
    expect(screen.getByRole("button", { name })).toBeInTheDocument();
  },
  runSetDefault = async function runSetDefault(): Promise<void> {
    const user = userEvent.setup(),
      onSetDefault = vi.fn();
    render(<Harness onSetDefault={onSetDefault} />);

    await user.click(
      screen.getByRole("button", { name: "Mark Beta as default" }),
    );

    expect(onSetDefault).toHaveBeenCalledWith(2);

    await waitFor(() => {
      expectDefaultButton("Beta is the default");
    });

    expectDefaultButton("Mark Alpha as default");
  },
  expectFocusedCreatedRow = async function expectFocusedCreatedRow(
    name: string,
  ): Promise<void> {
    const createdRow = await screen.findByText(name);
    await waitFor(() => {
      expect(createdRow.closest("tr")).toHaveFocus();
    });

    expect(createdRow.closest("tr")).toHaveClass("named-record-row--focused");
  },
  runAddRecord = async function runAddRecord(): Promise<void> {
    const user = userEvent.setup(),
      onCreate = vi.fn();
    render(<Harness onCreate={onCreate} />);
    await addNamedRecord(user, "Delta");

    expect(onCreate).toHaveBeenCalledWith("Delta");

    await expectFocusedCreatedRow("Delta");
  },
  runEscapeAdd = async function runEscapeAdd(): Promise<void> {
    const user = userEvent.setup(),
      onCreate = vi.fn();
    render(<Harness onCreate={onCreate} />);

    await user.click(screen.getByRole("button", { name: "Add collection" }));
    await user.type(
      screen.getByRole("textbox", { name: "New collection name" }),
      "Delta{Escape}",
    );

    expect(onCreate).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("textbox", { name: "New collection name" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Add collection" }),
    ).toHaveFocus();
  },
  runRenameEnter = async function runRenameEnter(): Promise<void> {
    const user = userEvent.setup(),
      onUpdate = vi.fn();
    render(<Harness onUpdate={onUpdate} />);
    await renameRowWithEnter(user, "Beta", "Beta Prime");

    expect(onUpdate).toHaveBeenCalledWith(2, "Beta Prime");

    {
      const renamed = await screen.findByText("Beta Prime");
      await waitFor(() => {
        expect(renamed.closest("tr")).toHaveFocus();
      });
    }
  };

describe("records table rendering rows", () => {
  test("renders one row per record with its name", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      renderTable();

      expect(rowFor("Alpha")).toBeInTheDocument();
      expect(rowFor("Beta")).toBeInTheDocument();
      expect(rowFor("Gamma")).toBeInTheDocument();
    });
  });
});

describe("records table rendering star", () => {
  test("exactly one row carries the filled default star", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      renderTable();

      const stars = screen.getAllByRole("button", { name: /default/i }),
        filled = stars.filter((star: LockedHTMLElement) => isFilledStar(star));

      expect(filled).toHaveLength(1);
      expect(filled[0]).toHaveAccessibleName("Alpha is the default");
    });
  });
});

describe("records table rendering empty", () => {
  test("an empty record list shows the empty text", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      render(<Harness initialRecords={[]} />);

      expect(screen.getByText("No collections yet.")).toBeInTheDocument();
    });
  });
});

describe("records table rendering extra columns", () => {
  test("renders caller-provided extra columns", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runExtraColumns);
  });
});

describe("records table default flag", () => {
  test("clicking a row's star makes that row the default", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runSetDefault);
  });
});

describe("records table create add", () => {
  test("adds a named row through the add action", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runAddRecord);
  });
});

describe("records table create escape", () => {
  test("escape cancels the in-progress add", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runEscapeAdd);
  });
});

describe("records table rename enter", () => {
  test("enter on the focused row begins editing and saves a new name", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runRenameEnter);
  });
});

describe("records table rename escape", () => {
  test("escape abandons an edit without saving", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        onUpdate = vi.fn();
      render(<Harness onUpdate={onUpdate} />);
      await abandonRenameWithEscape(user);

      expect(onUpdate).not.toHaveBeenCalled();
      expect(screen.getByText("Beta")).toBeInTheDocument();
      expect(
        screen.queryByRole("textbox", { name: "Rename Beta" }),
      ).not.toBeInTheDocument();
    });
  });
});
