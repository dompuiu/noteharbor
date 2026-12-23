import { type JSX, useRef, useState } from "react";
import { type Mock, describe, expect, test, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import NamedRecordsTable from "../../src/components/named-records-table";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

interface NamedRecord {
  readonly id: number;
  readonly name: string;
  readonly isDefault: boolean;
}

interface HarnessProperties {
  readonly initialRecords?: readonly NamedRecord[];
  readonly onCreate?: (name: string) => void | Promise<void>;
  readonly onDelete?: (id: number) => void | Promise<void>;
  readonly onReorder?: (ids: readonly number[]) => void | Promise<void>;
  readonly onSetDefault?: (id: number) => void | Promise<void>;
  readonly onUpdate?: (id: number, name: string) => void | Promise<void>;
}

const INITIAL_CREATED_RECORD_ID = 100,
  COUNT_PER_RECORD = 10,
  DRAG_HANDLE_DOT_COUNT = 6,
  THIRD_RECORD_ID = 3,
  baseRecords: NamedRecord[] = [
    { id: 1, isDefault: true, name: "Alpha" },
    { id: 2, isDefault: false, name: "Beta" },
    { id: 3, isDefault: false, name: "Gamma" },
  ],
  // A controlled parent: the table is stateless, so CRUD tests need a host that
  // Applies each callback to the record list and feeds it back in.
  Harness = function Harness({
    initialRecords = baseRecords,
    onCreate = vi.fn(),
    onDelete = vi.fn(),
    onReorder,
    onSetDefault = vi.fn(),
    onUpdate = vi.fn(),
  }: HarnessProperties): JSX.Element {
    const [records, setRecords] = useState(initialRecords),
      nextId = useRef(INITIAL_CREATED_RECORD_ID);

    let resolvedOnReorder = onReorder;
    if (onReorder) {
      resolvedOnReorder = async (ids: readonly number[]): Promise<void> => {
        await onReorder(ids);
        setRecords((current) => {
          const returnValue = ids
            .map((id) => current.find((record) => record.id === id))
            .filter((record): record is NamedRecord => record !== undefined);
          return returnValue;
        });
      };
    }
    return (
      <NamedRecordsTable
        ariaLabel="Collections"
        emptyText="No collections yet."
        itemLabel="collection"
        records={records}
        onCreate={async (name) => {
          const created = { id: (nextId.current += 1), isDefault: false, name };
          await onCreate(name);
          setRecords((current) => [...current, created]);
          return created;
        }}
        onDelete={async (id) => {
          await onDelete(id);
          setRecords((current) => current.filter((record) => record.id !== id));
        }}
        onReorder={resolvedOnReorder}
        onSetDefault={async (id) => {
          await onSetDefault(id);
          setRecords((current) => {
            const returnValue = current.map((record) => {
              const returnValue = {
                ...record,
                isDefault: record.id === id,
              };
              return returnValue;
            });
            return returnValue;
          });
        }}
        onUpdate={async (id, name) => {
          await onUpdate(id, name);
          setRecords((current) => {
            const returnValue = current.map((record) => {
              if (record.id === id) {
                return { ...record, name };
              }
              return record;
            });
            return returnValue;
          });
        }}
      />
    );
  },
  requireElement = function requireElement(value: unknown): HTMLElement {
    if (!(value instanceof HTMLElement)) {
      throw new TypeError("Expected element to exist");
    }
    return value;
  },
  rowFor = function rowFor(name: string): HTMLElement {
    return requireElement(screen.getByText(name).closest("tr"));
  },
  isFilledStar = function isFilledStar(star: LockedHTMLElement): boolean {
    return (
      star.textContent === "★" || star.getAttribute("aria-pressed") === "true"
    );
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(<Harness />);
  },
  dragEvent = function dragEvent(
    type: string,
    properties: Readonly<Record<string, unknown>>,
  ): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, properties);
    return event;
  },
  makeDataTransfer = function makeDataTransfer(): {
    effectAllowed: string;
    getData: Mock<() => string>;
    setData: Mock;
    setDragImage: Mock;
  } {
    return {
      effectAllowed: "",
      getData: vi.fn(() => ""),
      setData: vi.fn(),
      setDragImage: vi.fn(),
    };
  },
  addNamedRecord = async function addNamedRecord(
    user: ReturnType<typeof userEvent.setup>,
    name: string,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Add collection" }));
    {
      const input = screen.getByRole("textbox", {
        name: "New collection name",
      });

      expect(input).toHaveFocus();

      await user.type(input, String.raw`${name}{Enter}`);
    }
  },
  renameRowWithEnter = async function renameRowWithEnter(
    user: ReturnType<typeof userEvent.setup>,
    fromName: string,
    toName: string,
  ): Promise<void> {
    const row = rowFor(fromName);
    row.focus();
    await user.keyboard("{Enter}");
    {
      const input = screen.getByRole("textbox", {
        name: `Rename ${fromName}`,
      });

      expect(input).toHaveFocus();

      await user.clear(input);
      await user.type(input, String.raw`${toName}{Enter}`);
    }
  },
  abandonRenameWithEscape = async function abandonRenameWithEscape(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Rename Beta" }));
    {
      const input = screen.getByRole("textbox", { name: "Rename Beta" });
      await user.clear(input);
      await user.type(input, "Discarded{Escape}");
    }
  },
  confirmDeleteRow = async function confirmDeleteRow(
    user: ReturnType<typeof userEvent.setup>,
    name: string,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: `Delete ${name}` }));
    {
      const dialog = await screen.findByRole("dialog");
      await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    }
  },
  pressRowWithMouse = function pressRowWithMouse(name: string): HTMLElement {
    const row = rowFor(name);
    act(() => {
      fireEvent.mouseDown(row);
      row.focus();
      fireEvent.mouseUp(row);
    });
    return row;
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
  };

describe("named records table rendering", () => {
  test("renders one row per record with its name", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      renderTable();

      expect(rowFor("Alpha")).toBeInTheDocument();
      expect(rowFor("Beta")).toBeInTheDocument();
      expect(rowFor("Gamma")).toBeInTheDocument();
    });
  });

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

  test("an empty record list shows the empty text", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      render(<Harness initialRecords={[]} />);

      expect(screen.getByText("No collections yet.")).toBeInTheDocument();
    });
  });

  test("renders caller-provided extra columns", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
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
    });
  });
});

describe("named records table default flag", () => {
  test("clicking a row's star makes that row the default", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        onSetDefault = vi.fn();
      render(<Harness onSetDefault={onSetDefault} />);

      await user.click(
        screen.getByRole("button", { name: "Mark Beta as default" }),
      );

      expect(onSetDefault).toHaveBeenCalledWith(2);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Beta is the default" }),
        ).toBeInTheDocument();
      });

      expect(
        screen.getByRole("button", { name: "Mark Alpha as default" }),
      ).toBeInTheDocument();
    });
  });
});

describe("named records table create", () => {
  test("adds a named row through the add action", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        onCreate = vi.fn();
      render(<Harness onCreate={onCreate} />);
      await addNamedRecord(user, "Delta");

      expect(onCreate).toHaveBeenCalledWith("Delta");

      {
        const createdRow = await screen.findByText("Delta");
        await waitFor(() => {
          expect(createdRow.closest("tr")).toHaveFocus();
        });

        expect(createdRow.closest("tr")).toHaveClass(
          "named-record-row--focused",
        );
      }
    });
  });

  test("escape cancels the in-progress add", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });
});

describe("named records table rename", () => {
  test("enter on the focused row begins editing and saves a new name", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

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

describe("named records table delete", () => {
  test("deletes a record after confirmation", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        onDelete = vi.fn();
      render(<Harness onDelete={onDelete} />);

      await user.click(screen.getByRole("button", { name: "Delete Beta" }));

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

      await waitFor(() => {
        expect(screen.queryByText("Beta")).not.toBeInTheDocument();
      });
    });
  });

  test("cancelling the confirmation keeps the record", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        onDelete = vi.fn();
      render(<Harness onDelete={onDelete} />);

      await user.click(screen.getByRole("button", { name: "Delete Beta" }));
      {
        const dialog = await screen.findByRole("dialog");
        await user.click(
          within(dialog).getByRole("button", { name: "Cancel" }),
        );
      }

      expect(onDelete).not.toHaveBeenCalled();
      expect(screen.getByText("Beta")).toBeInTheDocument();
    });
  });

  test("focus lands on the row that replaces the deleted one", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
    });
  });

  test("deleting the last row keeps the cursor on the table anchor", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        { container } = render(<Harness initialRecords={[baseRecords[0]]} />);

      await user.click(screen.getByRole("button", { name: "Delete Alpha" }));
      {
        const dialog = await screen.findByRole("dialog");
        await user.click(
          within(dialog).getByRole("button", { name: "Delete" }),
        );
      }

      {
        const anchor = requireElement(
          container.querySelector(".table-focus-anchor"),
        );
        await waitFor(() => {
          expect(anchor).toHaveFocus();
        });
      }
    });
  });
});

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

describe("named records table reordering", () => {
  test("no drag handles appear when the caller does not accept reorders", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      renderTable();

      expect(screen.queryByLabelText("Reorder Alpha")).not.toBeInTheDocument();
    });
  });

  test("the drag handle shows the banknote table's six dots", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      render(<Harness onReorder={vi.fn()} />);

      const handle = screen.getByLabelText("Reorder Alpha");

      expect(
        handle.querySelectorAll(":scope .drag-handle-dots span"),
      ).toHaveLength(DRAG_HANDLE_DOT_COUNT);
    });
  });

  test("tabbing from a row skips the pointer-only drag handle", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      render(<Harness onReorder={vi.fn()} />);

      {
        const row = rowFor("Alpha");
        act(() => {
          row.focus();
        });
      }
      await user.tab();

      // Alpha is already the default, so its star is disabled and the rename
      // Button is the row's first stop after the handle.
      expect(
        screen.getByRole("button", { name: "Rename Alpha" }),
      ).toHaveFocus();
    });
  });

  test("dropping a row hands the caller the new id order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const onReorder = vi.fn(async () => {}),
        { container } = render(<Harness onReorder={onReorder} />),
        handle = screen.getByLabelText("Reorder Alpha"),
        targetRow = rowFor("Gamma"),
        dataTransfer = makeDataTransfer();

      act(() => {
        handle.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });

      act(() => {
        targetRow.dispatchEvent(
          dragEvent("dragover", { clientY: 400, dataTransfer }),
        );
      });

      expect(
        container.querySelector(".table-drop-placeholder-row"),
      ).not.toBeNull();

      act(() => {
        targetRow.dispatchEvent(
          dragEvent("drop", { clientY: 400, dataTransfer }),
        );
      });

      await waitFor(() => {
        expect(onReorder).toHaveBeenCalledWith([2, THIRD_RECORD_ID, 1]);
      });

      await waitFor(() => {
        const names = Array.from(
          container.querySelectorAll(
            ":scope tbody tr.named-record-row .named-records-name-cell",
          ),
          (cell: LockedElement) => cell.textContent,
        );

        expect(names).toStrictEqual(["Beta", "Gamma", "Alpha"]);
      });
    });
  });

  test("dropping a row back where it started does not persist a no-op order", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const onReorder = vi.fn(async () => {});
      render(<Harness onReorder={onReorder} />);

      {
        const handle = screen.getByLabelText("Reorder Beta"),
          targetRow = rowFor("Gamma"),
          dataTransfer = makeDataTransfer();

        act(() => {
          handle.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
        });
        act(() => {
          // A negative clientY is above the row's (all-zero) rect midpoint, so
          // The computed placement is "before" — which leaves the order unchanged.
          targetRow.dispatchEvent(
            dragEvent("dragover", { clientY: -5, dataTransfer }),
          );
        });
        act(() => {
          targetRow.dispatchEvent(
            dragEvent("drop", { clientY: -5, dataTransfer }),
          );
        });
      }

      expect(onReorder).not.toHaveBeenCalled();
    });
  });

  test("hovering the placeholder keeps the drop target steady", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, () => {
      const onReorder = vi.fn(async () => {}),
        { container } = render(<Harness onReorder={onReorder} />),
        handle = screen.getByLabelText("Reorder Alpha"),
        targetRow = rowFor("Gamma"),
        dataTransfer = makeDataTransfer();

      act(() => {
        handle.dispatchEvent(dragEvent("dragstart", { dataTransfer }));
      });
      act(() => {
        targetRow.dispatchEvent(
          dragEvent("dragover", { clientY: 400, dataTransfer }),
        );
      });

      {
        const placeholder = container.querySelector(
          ".table-drop-placeholder-row",
        );

        expect(placeholder).not.toBeNull();

        act(() => {
          targetRow.dispatchEvent(
            dragEvent("dragleave", {
              clientY: 400,
              dataTransfer,
              relatedTarget: placeholder,
            }),
          );
        });
      }

      expect(
        container.querySelector(".table-drop-placeholder-row"),
      ).not.toBeNull();
    });
  });
});
