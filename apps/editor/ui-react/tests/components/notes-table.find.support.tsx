import { MemoryRouter, useLocation } from "react-router-dom";
import { expect, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../../src/lib/api";
import filterBarModule from "../support/filter-bar";
import fixturesModule from "../support/fixtures";
import virtualizerModule from "./notes-table.find.virtualizer";

class FakeResizeObserver {
  public observe(): void {}
  public unobserve(): void {}
  public disconnect(): void {}
}

const THIRD_NOTE_ID = 3,
  FOURTH_NOTE_ID = 4,
  FIFTH_NOTE_ID = 5,
  EXPECTED_MATCH_MARK_COUNT = 6,
  OFFSCREEN_MATCH_INDEX = 99,
  HashProbe = function HashProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="hash">{location.hash}</output>;
  },
  rowFor = function rowFor(
    container: LockedHTMLElement,
    text: string,
  ): HTMLElement {
    const row = [
      ...container.querySelectorAll<HTMLElement>(
        ":scope tbody tr.table-row-link",
      ),
    ].find((candidate: LockedHTMLElement) =>
      candidate.textContent.includes(text),
    );

    if (!row) {
      throw new Error(`missing table row: ${text}`);
    }

    return row;
  },
  findBar = function findBar(): HTMLElement {
    return screen.getByRole("search", { name: "Find in this view" });
  },
  findInput = function findInput(): HTMLElement {
    return screen.getByRole("searchbox", { name: "Find notes in this view" });
  },
  currentFindRow = function currentFindRow(
    container: LockedHTMLElement,
  ): HTMLElement | null {
    return container.querySelector<HTMLElement>(
      ":scope tbody tr.table-row-link--find-current",
    );
  },
  closeFindWithEscape = async function closeFindWithEscape(
    user: UserEvent,
  ): Promise<void> {
    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(
        screen.queryByRole("search", { name: "Find in this view" }),
      ).toBeNull();
    });
  },
  filterField = (): HTMLElement | null =>
    screen.queryByRole("searchbox", { name: /^Filter / }),
  { makeCollection, makeNote } = fixturesModule,
  { chooseFilterField } = filterBarModule,
  { getNotes } = apiModule,
  { virtualizerCalls } = virtualizerModule,
  ENTER_KEY = "{Enter}",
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
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <HashProbe />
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
  openFind = async function openFind(user: UserEvent): Promise<HTMLElement> {
    await user.keyboard("{Control>}f{/Control}");

    await waitFor(() => {
      expect(findInput()).toHaveFocus();
    });
    return findInput();
  },
  typeFind = async function typeFind(user: UserEvent): Promise<HTMLElement> {
    const input = findInput();
    await user.clear(input);
    await user.type(input, "2300");
    return input;
  },
  expectFindCount = async function expectFindCount(
    text: string,
  ): Promise<void> {
    await waitFor(() => {
      expect(within(findBar()).getByText(text)).toBeInTheDocument();
    });
  },
  commitChip = async function commitChip(
    user: UserEvent,
    label: string,
    value: string,
  ): Promise<void> {
    await chooseFilterField(user, label);
    await user.type(
      screen.getByRole("searchbox", { name: `Filter ${label}` }),
      `${value}${ENTER_KEY}`,
    );
  },
  renderFindTable = async function renderFindTable(): Promise<HTMLElement> {
    const { container } = renderTable();
    await screen.findByText("Fr. 2,300 Alpha");
    return container;
  },
  openFindAndType = async function openFindAndType(
    user: UserEvent,
    value: string,
  ): Promise<HTMLElement> {
    const input = await openFind(user);
    await user.type(input, value);
    return input;
  },
  expectFindPosition = function expectFindPosition(
    position: string,
    rowText: string,
    container: LockedHTMLElement,
  ): void {
    expect(within(findBar()).getByText(position)).toBeInTheDocument();
    expect(currentFindRow(container)?.textContent).toContain(rowText);
  },
  expectNoMatchesInView =
    async function expectNoMatchesInView(): Promise<void> {
      await waitFor(() => {
        expect(
          within(findBar()).getByText("No matches in this view"),
        ).toBeInTheDocument();
      });
    },
  renderFindLayout = async function renderFindLayout(): Promise<{
    container: HTMLElement;
    rail: Element;
    viewport: Element;
  }> {
    const { container } = renderTable();
    await screen.findByText("Fr. 2,300 Alpha");
    {
      const rail = container.querySelector(".table-rail"),
        viewport = container.querySelector(".table-viewport");
      if (!rail || !viewport) {
        throw new Error("missing table rail or viewport");
      }
      return { container, rail, viewport };
    }
  },
  expectFindOverlayPlacement = function expectFindOverlayPlacement(
    viewport: LockedElement,
    rail: LockedElement,
  ): void {
    const bar = findBar();

    expect(viewport.contains(bar)).toBe(true);
    expect(rail.contains(bar)).toBe(false);
  },
  notes = [
    note(1, {
      catalog_number: "Fr. 2300",
      denomination: "Fr. 2,300 Alpha",
      grading_company: "PMG",
      serial: "SER-1",
    }),
    note(2, {
      catalog_number: "Fr. 500",
      denomination: "Fr. 500 Beta",
      grading_company: "PCGS",
      serial: "SER-2",
    }),
    note(THIRD_NOTE_ID, {
      catalog_number: "Fr. 2300",
      denomination: "Fr. 2,300 Gamma",
      grading_company: "PMG",
      serial: "SER-3",
    }),
    note(FOURTH_NOTE_ID, {
      catalog_number: "Fr. 100",
      denomination: "PMG Delta",
      grading_company: "PMG",
      serial: "HIDDEN-9",
    }),
    note(FIFTH_NOTE_ID, {
      catalog_number: "Fr. 2300",
      denomination: "Fr. 2,300 Omega",
      grading_company: "PCGS",
      serial: "SER-5",
    }),
  ],
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    virtualizerCalls.windowed = undefined;
    localStorage.clear();
    history.replaceState(undefined, "", "/");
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
    vi.mocked(getNotes).mockResolvedValue({ notes });
  },
  findSupportModule = {
    EXPECTED_MATCH_MARK_COUNT,
    OFFSCREEN_MATCH_INDEX,
    closeFindWithEscape,
    commitChip,
    currentFindRow,
    expectFindCount,
    expectFindOverlayPlacement,
    expectFindPosition,
    expectNoMatchesInView,
    filterField,
    findBar,
    findInput,
    getNotes,
    note,
    notes,
    openFind,
    openFindAndType,
    renderFindLayout,
    renderFindTable,
    renderTable,
    rowFor,
    setupTest,
    typeFind,
  };

export default findSupportModule;
