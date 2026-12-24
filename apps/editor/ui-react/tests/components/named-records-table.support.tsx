import { type Mock, expect, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import namedRecordsHarnessModule from "./named-records-table.harness";

const { Harness, baseRecords } = namedRecordsHarnessModule,
  COUNT_PER_RECORD = 10,
  DRAG_HANDLE_DOT_COUNT = 6,
  THIRD_RECORD_ID = 3,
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
  confirmDeleteDialog = async function confirmDeleteDialog(
    user: UserEvent,
    name: string,
  ): Promise<void> {
    const dialog = await screen.findByRole("dialog");

    expect(
      within(dialog).getByRole("heading", { name: `Delete "${name}"?` }),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  },
  confirmDeleteRow = async function confirmDeleteRow(
    user: UserEvent,
    name: string,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: `Delete ${name}` }));
    await confirmDeleteDialog(user, name);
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
    confirmDeleteDialog,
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
