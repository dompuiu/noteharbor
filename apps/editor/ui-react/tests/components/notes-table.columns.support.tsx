import { expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import FakeResizeObserver from "../support/fake-resize-observer";
import type { JSX } from "react";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";

interface SavedTableState {
  readonly sortKey: string;
  readonly sortDirection: string;
  readonly visibleColumnKeys: readonly string[];
}

const { getNotes } = apiModule,
  { makeCollection, makeNote } = fixturesModule,
  ENTER_KEY = "{Enter}",
  isSavedTableState = function isSavedTableState(
    value: unknown,
  ): value is SavedTableState {
    return (
      value !== null &&
      value !== undefined &&
      typeof value === "object" &&
      "sortDirection" in value &&
      typeof value.sortDirection === "string" &&
      "sortKey" in value &&
      typeof value.sortKey === "string" &&
      "visibleColumnKeys" in value &&
      Array.isArray(value.visibleColumnKeys)
    );
  },
  columnsButton = async function columnsButton(): Promise<HTMLElement> {
    return screen.findByRole("button", { name: "Columns" });
  },
  columnCheckbox = function columnCheckbox(name: string): HTMLElement {
    return screen.getByRole("checkbox", { name });
  },
  requireTableRow = function requireTableRow(
    container: LockedHTMLElement,
    selector: string,
    label: string,
  ): Element {
    const row = container.querySelector(selector);

    expect(row).not.toBeNull();

    if (!row) {
      throw new Error(`missing table ${label} row`);
    }

    return row;
  },
  note = function note(
    id: number,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      denomination: `NOTE-${id}`,
      display_order: id,
      id,
      ...overrides,
    });
  },
  collectionNotes = [
    note(1, {
      catalog_number: "Fr. 2300",
      denomination: "AAAA",
      grade: "65",
      grading_company: "PMG",
      issue_date: "1928",
      serial: "SER-1",
    }),
    note(2, {
      catalog_number: "Fr. 500",
      denomination: "BBBB",
      grade: "64",
      grading_company: "PCGS",
      issue_date: "1934",
      serial: "SER-2",
    }),
  ],
  tableScreen = function tableScreen(collectionId = 1): JSX.Element {
    return (
      <MemoryRouter
        initialEntries={[`/catalog/collections/${collectionId}/view`]}
      >
        <NotesTable
          collection={makeCollection({ id: collectionId, name: "Test" })}
          collectionId={collectionId}
          collections={[
            makeCollection({ id: 1, name: "Test" }),
            makeCollection({ id: 2, name: "Second" }),
          ]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>
    );
  },
  readSavedTableState = function readSavedTableState(
    collectionId: number,
  ): SavedTableState {
    const raw = localStorage.getItem(
      `noteharbor.notesTableState.${collectionId}`,
    );

    if (raw === null) {
      throw new Error("missing saved table state");
    }

    {
      const parsed: unknown = JSON.parse(raw);
      if (!isSavedTableState(parsed)) {
        throw new TypeError("invalid saved table state");
      }
      return parsed;
    }
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(tableScreen());
  },
  openPicker = async function openPicker(): Promise<{
    dialog: HTMLElement;
    user: UserEvent;
  }> {
    const user = userEvent.setup();
    await user.click(await columnsButton());
    {
      const dialog = await screen.findByRole("dialog", {
        name: "Visible columns",
      });
      return { dialog, user };
    }
  },
  hideColumns = async function hideColumns(
    user: UserEvent,
    names: readonly string[],
  ): Promise<void> {
    for (const name of names) {
      // eslint-disable-next-line eslint/no-await-in-loop -- One user-event instance clicks columns in order.
      await user.click(columnCheckbox(name));
    }
  },
  hideColumnsFromPicker = async function hideColumnsFromPicker(
    user: UserEvent,
    names: readonly string[],
  ): Promise<void> {
    await user.click(await columnsButton());
    const dialog = await screen.findByRole("dialog", {
      name: "Visible columns",
    });

    for (const name of names) {
      // eslint-disable-next-line eslint/no-await-in-loop -- One user-event instance clicks columns in order.
      await user.click(within(dialog).getByRole("checkbox", { name }));
    }
  },
  openPickerFromButton = async function openPickerFromButton(
    user: UserEvent,
  ): Promise<{ button: HTMLElement; dialog: HTMLElement }> {
    const button = await columnsButton();

    await user.click(button);

    {
      const dialog = await screen.findByRole("dialog", {
        name: "Visible columns",
      });

      return { button, dialog };
    }
  },
  hideSerialInFirstCollection =
    async function hideSerialInFirstCollection(): Promise<{
      rerender: (ui: LockedReactNode) => void;
      user: UserEvent;
    }> {
      const { rerender } = renderTable();

      await screen.findByText("AAAA");

      {
        const picker = await openPicker(),
          { user } = picker;

        await user.click(columnCheckbox("Serial"));

        return { rerender, user };
      }
    },
  hideSerialAndClosePicker = async function hideSerialAndClosePicker(
    user: UserEvent,
  ): Promise<void> {
    await user.click(columnCheckbox("Serial"));
    await user.keyboard("{Escape}");
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      bottom: 600,
      height: 600,
      left: 0,
      right: 1000,
      toJSON: () => ({}),
      top: 0,
      width: 1000,
      x: 0,
      y: 0,
    });
    vi.mocked(getNotes).mockResolvedValue({ notes: collectionNotes });
  },
  columnsSupport = {
    ENTER_KEY,
    collectionNotes,
    columnCheckbox,
    columnsButton,
    hideColumns,
    hideColumnsFromPicker,
    hideSerialAndClosePicker,
    hideSerialInFirstCollection,
    isSavedTableState,
    note,
    openPicker,
    openPickerFromButton,
    readSavedTableState,
    renderTable,
    requireTableRow,
    setupTest,
    tableScreen,
  };

export default columnsSupport;
