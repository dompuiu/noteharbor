import { type JSX, useRef, useState } from "react";
import { type Mock, expect, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import NamedRecordsTable from "../../src/components/named-records-table";
import type { UserEvent } from "@testing-library/user-event";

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
    user: UserEvent,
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
    user: UserEvent,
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
    user: UserEvent,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Rename Beta" }));
    {
      const input = screen.getByRole("textbox", { name: "Rename Beta" });
      await user.clear(input);
      await user.type(input, "Discarded{Escape}");
    }
  },
  confirmDeleteRow = async function confirmDeleteRow(
    user: UserEvent,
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
  },
  namedRecordsTableSupport = {
    COUNT_PER_RECORD,
    DRAG_HANDLE_DOT_COUNT,
    Harness,
    THIRD_RECORD_ID,
    abandonRenameWithEscape,
    addNamedRecord,
    baseRecords,
    confirmDeleteRow,
    dragEvent,
    isFilledStar,
    makeDataTransfer,
    pressRowWithMouse,
    renameRowWithEnter,
    renderTable,
    requireElement,
    rowFor,
    setupTest,
  };

export default namedRecordsTableSupport;
