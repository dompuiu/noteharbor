import { MemoryRouter, useLocation } from "react-router-dom";
import { expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import FakeResizeObserver from "../support/fake-resize-observer";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import type NotesTableProperties from "../../src/components/notes-table.types";
import apiModule from "../../src/lib/api";
import filterBarModule from "../support/filter-bar";
import fixturesModule from "../support/fixtures";
import userEvent from "@testing-library/user-event";

var { makeCollection, makeNote } = fixturesModule,
  { chooseFilterField, filterFieldButton } = filterBarModule,
  { getNotes } = apiModule;

const note = function note(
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
  THIRD_NOTE_ID = 3,
  FOURTH_NOTE_ID = 4,
  collectionOneNotes = [
    note(1, {
      catalog_number: "Fr. 2300",
      denomination: "AAAA",
      serial: "SER-1",
    }),
    note(2, {
      catalog_number: "Fr. 500",
      denomination: "BBBB",
      serial: "SER-2",
    }),
    note(THIRD_NOTE_ID, {
      catalog_number: "Fr. 2300",
      denomination: "CCCC",
      serial: "SER-3",
    }),
  ],
  notesForCollection = function notesForCollection(
    collectionId: number | undefined,
  ): DomainTypes.Note[] {
    if (collectionId === 1) {
      return collectionOneNotes;
    }
    return [note(FOURTH_NOTE_ID, { denomination: "DDDD" })];
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
  ): T {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  HashProbe = function HashProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="hash">{location.hash}</output>;
  },
  tableProperties = function tableProperties(
    overrides: Readonly<Partial<NotesTableProperties>> = {},
  ): NotesTableProperties {
    return {
      collection: makeCollection({ id: 1, name: "Test" }),
      collectionId: 1,
      collections: [
        makeCollection({ id: 1, name: "Test" }),
        makeCollection({ id: 2, name: "Second" }),
      ],
      collectionsError: "",
      loadingCollections: false,
      ...overrides,
    };
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <HashProbe />
        <NotesTable {...tableProperties()} />
      </MemoryRouter>,
    );
  },
  filterInput = function filterInput(label = "Catalog"): HTMLElement {
    return screen.getByRole("searchbox", { name: `Filter ${label}` });
  },
  searchAllFields = async function searchAllFields(
    user: ReturnType<typeof userEvent.setup>,
    query: string,
  ): Promise<void> {
    await chooseFilterField(user, "All fields");
    await user.type(filterInput("All fields"), String.raw`${query}{Enter}`);
  },
  currentHash = async function currentHash(): Promise<string> {
    await Promise.resolve();
    return screen.getByTestId("hash").textContent;
  },
  renderTableAndFind = async function renderTableAndFind(): Promise<
    ReturnType<typeof userEvent.setup>
  > {
    const user = userEvent.setup();
    renderTable();
    await screen.findByText("AAAA");
    return user;
  },
  editAllFieldsFilter = async function editAllFieldsFilter(
    user: ReturnType<typeof userEvent.setup>,
    value: string,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: "Edit All fields filter 2300" }),
    );

    const editor = screen.getByLabelText("Edit All fields filter");
    await user.clear(editor);
    await user.type(editor, String.raw`${value}{Enter}`);
  },
  waitForHashIncludes = async function waitForHashIncludes(
    snippets: readonly string[],
  ): Promise<void> {
    await waitFor(async () => {
      const hash = await currentHash();

      for (const snippet of snippets) {
        expect(hash).toContain(snippet);
      }
    });
  },
  waitForEmptyHash = async function waitForEmptyHash(): Promise<void> {
    await waitFor(async () => {
      await expect(currentHash()).resolves.toBe("");
    });
  },
  renderFilteredFirstCollection = async function renderFilteredFirstCollection(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<ReturnType<typeof render>> {
    const view = renderTable();
    await screen.findByText("AAAA");
    await searchAllFields(user, "2300");
    await waitFor(() => {
      expect(screen.queryByText("BBBB")).not.toBeInTheDocument();
    });

    // Chips are view state only: filtering writes no saved table state.
    expect(localStorage.getItem("noteharbor.notesTableState.1")).toBeNull();

    return view;
  },
  rerenderSecondCollection = function rerenderSecondCollection(
    view: Readonly<Pick<ReturnType<typeof render>, "rerender" | "unmount">>,
  ): void {
    view.rerender(
      <MemoryRouter initialEntries={["/catalog/collections/2/view"]}>
        <HashProbe />
        <NotesTable
          {...tableProperties({
            collection: makeCollection({ id: 2, name: "Second" }),
            collectionId: 2,
          })}
        />
      </MemoryRouter>,
    );
  },
  expectFreshSecondCollection =
    async function expectFreshSecondCollection(): Promise<void> {
      await screen.findByText("DDDD");

      expect(screen.queryByRole("button", { name: /^Edit / })).toBeNull();
      expect(filterFieldButton()).toHaveTextContent("Catalog");
      expect(
        screen.getByText("Showing 1 of 1 note · sorted by # ascending"),
      ).toBeInTheDocument();
    },
  finishCollectionSwitch = async function finishCollectionSwitch(
    view: Readonly<Pick<ReturnType<typeof render>, "rerender" | "unmount">>,
  ): Promise<void> {
    rerenderSecondCollection(view);
    await expectFreshSecondCollection();
    view.unmount();

    await renderTableAndFind();

    expect(screen.queryByRole("button", { name: /^Edit / })).toBeNull();
    expect(screen.getByText("BBBB")).toBeInTheDocument();
  },
  navigateFilteredSlideshow = async function navigateFilteredSlideshow(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    // BBBB (id 2) is filtered out, so Next lands on the next match.
    await user.click(screen.getByRole("button", { name: /^Next note/ }));
    await waitForHashIncludes(["slideshow/3", "fc=all%3A2300"]);
    await user.click(screen.getByRole("button", { name: /^Previous note/ }));
    await waitForHashIncludes(["slideshow/1", "fc=all%3A2300"]);
    await user.click(screen.getByRole("button", { name: "Close slideshow" }));
    await waitForEmptyHash();
  },
  openFilteredSlideshowAndNavigate =
    async function openFilteredSlideshowAndNavigate(
      user: ReturnType<typeof userEvent.setup>,
    ): Promise<void> {
      await user.click(requireElement(screen.getByText("AAAA").closest("tr")));
      await waitForHashIncludes(["slideshow/1"]);

      await expect(currentHash()).resolves.toContain("fc=all%3A2300");

      await navigateFilteredSlideshow(user);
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
    vi.mocked(getNotes).mockResolvedValue({ notes: collectionOneNotes });
  },
  notesTableSearchSupport = {
    chooseFilterField,
    currentHash,
    editAllFieldsFilter,
    filterInput,
    finishCollectionSwitch,
    note,
    notesForCollection,
    openFilteredSlideshowAndNavigate,
    renderFilteredFirstCollection,
    renderTable,
    renderTableAndFind,
    requireElement,
    searchAllFields,
    setupTest,
    waitForEmptyHash,
    waitForHashIncludes,
  };

export default notesTableSearchSupport;
