import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import { render } from "@testing-library/react";
import { vi } from "vitest";

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const { makeCollection, makeNote } = fixturesModule,
  { getTags } = apiModule,
  setupTest = function setupTest(): void {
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
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
  },
  THIRD_NOTE_ID = 3,
  FOURTH_NOTE_ID = 4,
  note = function note(
    id: number,
    fields: Readonly<Partial<DomainTypes.Note>>,
  ): DomainTypes.Note {
    return makeNote({
      denomination: `Note ${id}`,
      display_order: id,
      id,
      ...fields,
    });
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter>
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[makeCollection({ id: 1, name: "Test" })]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  columnValues = function columnValues(
    container: LockedHTMLElement,
    columnKey: string,
  ): readonly string[] {
    return [
      ...container.querySelectorAll<HTMLTableCellElement>(
        `tbody td.table-col-${columnKey}`,
      ),
    ].map((cell: LockedHTMLTableCellElement) => cell.textContent.trim());
  },
  support = {
    FOURTH_NOTE_ID,
    THIRD_NOTE_ID,
    columnValues,
    note,
    renderTable,
    setupTest,
  };

export default support;
