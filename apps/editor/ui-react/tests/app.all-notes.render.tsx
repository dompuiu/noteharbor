import { MemoryRouter, useLocation, useNavigationType } from "react-router-dom";
import { render, screen, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type { JSX } from "react";
import appModule from "../src/app";
import collectionsModule from "../src/lib/collections";
import { expect } from "vitest";
import filterBarModule from "./support/filter-bar";
import fixturesModule from "./app.all-notes.fixtures";
import noteFieldsModule from "../src/lib/note-fields";
import showcasesModule from "../src/lib/showcases";

const { COLLECTIONS, getAllNotes, required } = fixturesModule,
  { chooseFilterField, filterFieldButton } = filterBarModule,
  { CollectionsProvider } = collectionsModule,
  { ShellContent } = appModule,
  { ShowcasesProvider } = showcasesModule,
  { allNotesListFields } = noteFieldsModule,
  ENTER_KEY = "{Enter}",
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation(),
      navigationType = useNavigationType();

    return (
      <>
        <output data-testid="pathname">
          {location.pathname}
          {location.hash}
        </output>
        <output data-testid="search">{location.search}</output>
        <output data-testid="navigation-type">{navigationType}</output>
      </>
    );
  },
  AllNotesProviders = function AllNotesProviders(): JSX.Element {
    return (
      <CollectionsProvider>
        <ShowcasesProvider>
          <ShellContent />
        </ShowcasesProvider>
      </CollectionsProvider>
    );
  },
  renderAllNotes = function renderAllNotes(
    path = "/catalog/all-notes",
  ): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <LocationProbe />
        <AllNotesProviders />
      </MemoryRouter>,
    );
  },
  catalogLinks = function catalogLinks(): string[] {
    return [...document.querySelectorAll("tr.table-row-link")].map(
      (row: LockedElement) => {
        const returnValue =
          row.querySelector(".table-col-catalog_number")?.textContent.trim() ??
          "";
        return returnValue;
      },
    );
  },
  commitFilter = async function commitFilter(
    user: ReturnType<typeof userEvent.setup>,
    value: string,
    field = "Catalog",
  ): Promise<void> {
    await user.type(
      screen.getByRole("searchbox", { name: `Filter ${field}` }),
      `${value}${ENTER_KEY}`,
    );
  },
  renderReadyWithUser = async function renderReadyWithUser(
    readyText: string,
    path = "/catalog/all-notes",
  ): Promise<UserEvent> {
    const user = userEvent.setup();
    renderAllNotes(path);
    await screen.findByText(readyText);
    return user;
  },
  renderReadyWithUserAndResult =
    async function renderReadyWithUserAndResult(): Promise<{
      result: ReturnType<typeof render>;
      user: UserEvent;
    }> {
      const user = userEvent.setup(),
        result = renderAllNotes();
      await screen.findByText("Fr. 2300");
      return { result, user };
    },
  assertAllNotesRows = function assertAllNotesRows(): void {
    const firstRow = screen.getByText("Fr. 2300").closest("tr"),
      secondRow = screen.getByText("P-22a").closest("tr");

    expect(
      within(required(firstRow)).getByText("Serban's Notes"),
    ).toBeInTheDocument();
    expect(within(required(secondRow)).getByText("Vault")).toBeInTheDocument();
  },
  assertAllNotesTotals = function assertAllNotesTotals(): void {
    expect(
      screen.queryByText("No notes match these filters."),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("3 notes across 2 collections"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Showing 3 of 3 notes across 2 collections"),
    ).toBeInTheDocument();
    expect(getAllNotes).toHaveBeenCalledWith(COLLECTIONS, allNotesListFields);
  },
  assertNoteEditorOpened = async function assertNoteEditorOpened(
    noteId: string,
    collectionId: string,
  ): Promise<void> {
    const editor = await screen.findByText("Note editor screen");

    expect(editor.closest(".edit-note-overlay")).not.toBeNull();
    expect(editor).toHaveAttribute("data-note-id", noteId);
    expect(editor).toHaveAttribute("data-collection-id", collectionId);
  },
  assertCatalogDefaultControls = function assertCatalogDefaultControls(): void {
    expect(filterFieldButton()).toHaveTextContent("Catalog");
    expect(
      screen.getByRole("searchbox", { name: "Filter Catalog" }),
    ).toHaveAttribute("placeholder", "Filter catalog…");
  },
  renderSupport = {
    ENTER_KEY,
    assertAllNotesRows,
    assertAllNotesTotals,
    assertCatalogDefaultControls,
    assertNoteEditorOpened,
    catalogLinks,
    chooseFilterField,
    commitFilter,
    renderAllNotes,
    renderReadyWithUser,
    renderReadyWithUserAndResult,
    required,
  };

export default renderSupport;
