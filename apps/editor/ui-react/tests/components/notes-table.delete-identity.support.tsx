import { expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import runSequentially from "../support/run-sequentially";

interface NoteFields {
  readonly catalog: string;
  readonly grade: string;
  readonly id: number;
  readonly images?: readonly DomainTypes.ImageRecord[];
  readonly serial: string;
}

const { deleteNote, getNotes, getTags } = apiModule,
  { makeCollection, makeImage, makeNote } = fixturesModule,
  THIRD_NOTE_ID = 3,
  SELECTED_NOTE_COUNT = 3,
  // Three notes that all answer to "1 Leu" — the shape a real collection has,
  // And the reason a denomination is not an identity.
  note = function note({
    catalog,
    grade,
    id,
    images = [],
    serial,
  }: NoteFields): DomainTypes.Note {
    return makeNote({
      catalog_number: catalog,
      denomination: "1 Leu",
      display_order: id,
      grade,
      grading_company: "PMG",
      id,
      images,
      issue_date: "03/12/1915",
      serial,
    });
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
    label: string,
  ): T {
    if (element === null || element === undefined) {
      throw new Error(`missing ${label}`);
    }

    return element;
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
  openDeleteFor = async function openDeleteFor(
    user: UserEvent,
    catalog: string,
  ): Promise<HTMLElement> {
    const row = requireElement(
      screen.getByText(catalog).closest("tr"),
      `row for ${catalog}`,
    );
    await user.click(within(row).getByRole("button", { name: /Actions for/ }));
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
    return screen.findByRole("dialog");
  },
  selectAllRows = async function selectAllRows(
    container: LockedHTMLElement,
    user: UserEvent,
  ): Promise<void> {
    const rowChecks = [
        ...container.querySelectorAll(':scope tbody input[type="checkbox"]'),
      ],
      rowCheckIndexes = rowChecks.keys().toArray();

    await runSequentially(rowCheckIndexes, async (index) => {
      await user.click(rowChecks[index]);
    });
  },
  expectBulkDeleteNotStarted = function expectBulkDeleteNotStarted(
    container: LockedHTMLElement,
  ): void {
    const bulkDelete = container.querySelector(".table-bulk-bar-delete");

    expect(bulkDelete).toBeEnabled();
    expect(bulkDelete).toHaveTextContent("Delete");
    expect(screen.queryByRole("button", { name: "Working..." })).toBeNull();
  },
  expectBulkDeleteListedNotes = function expectBulkDeleteListedNotes(
    dialog: LockedHTMLElement,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(dialog)).getByText(
        "Delete 3 selected notes?",
      ),
    ).toBeInTheDocument();

    // The bar's pill reports progress only once the work starts, so an
    // Unanswered confirmation must not read as if the delete already ran.
    const listed = [...dialog.querySelectorAll("li")].map(
      (item: LockedElement) => item.textContent,
    );

    expect(listed).toHaveLength(SELECTED_NOTE_COUNT);
    expect(listed[0]).toContain("M1");
    expect(listed[1]).toContain("M2");
    expect(listed[2]).toContain("M3");
  },
  expectBulkDeleteListingHasNoMore = function expectBulkDeleteListingHasNoMore(
    dialog: LockedHTMLElement,
  ): void {
    expect(dialog.textContent).not.toContain("more");
  },
  firstSeededNote = function firstSeededNote(): DomainTypes.Note {
    return note({
      catalog: "M1",
      grade: "66 EPQ",
      id: 1,
      images: [
        makeImage({
          localPath: "/api/images/notes/1/front-thumbnail.webp",
          type: "front",
          variant: "thumbnail",
        }),
      ],
      serial: "F23003895",
    });
  },
  thirdSeededNote = function thirdSeededNote(): DomainTypes.Note {
    return note({
      catalog: "M3",
      grade: "55",
      id: THIRD_NOTE_ID,
      serial: "N.983 0026",
    });
  },
  seededNotes = function seededNotes(): DomainTypes.Note[] {
    const returnValue = [
      firstSeededNote(),
      note({ catalog: "M2", grade: "65 EPQ", id: 2, serial: "A.1773 0862" }),
      thirdSeededNote(),
    ];
    return returnValue;
  },
  stubBoundingRect = function stubBoundingRect(): void {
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
  },
  setupTest = function setupTest(): void {
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    stubBoundingRect();
    vi.mocked(getNotes).mockResolvedValue({ notes: seededNotes() });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
    vi.mocked(deleteNote).mockResolvedValue({
      note: note({ catalog: "M1", grade: "", id: 1, serial: "" }),
    });
  },
  deleteIdentitySupport = {
    expectBulkDeleteListedNotes,
    expectBulkDeleteListingHasNoMore,
    expectBulkDeleteNotStarted,
    openDeleteFor,
    renderTable,
    requireElement,
    selectAllRows,
    setupTest,
  };

export default deleteIdentitySupport;
