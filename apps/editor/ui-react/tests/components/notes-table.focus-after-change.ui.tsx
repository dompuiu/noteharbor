import { MemoryRouter, useLocation } from "react-router-dom";
import { render, screen, within } from "@testing-library/react";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import type { UserEvent } from "@testing-library/user-event";
import fixturesModule from "../support/fixtures";

const { makeCollection } = fixturesModule,
  LocationProbe = function LocationProbe(): JSX.Element {
    const location = useLocation();
    return <output data-testid="route-hash">{location.hash}</output>;
  },
  renderTable = function renderTable(): ReturnType<typeof render> {
    return render(
      <MemoryRouter>
        <LocationProbe />
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[
            makeCollection({ id: 1, name: "Test" }),
            makeCollection({ id: 2, name: "Archive" }),
          ]}
          collectionsError=""
          loadingCollections={false}
        />
      </MemoryRouter>,
    );
  },
  rowFor = async function rowFor(
    denomination: string,
  ): Promise<HTMLTableRowElement> {
    const cell = await screen.findByText(denomination),
      row = cell.closest("tr");
    if (!(row instanceof HTMLTableRowElement)) {
      throw new TypeError(`missing row for ${denomination}`);
    }

    return row;
  },
  railAddButton = function railAddButton(): HTMLElement {
    return screen.getByRole("button", { name: "Add note" });
  },
  editorSubmitButton = function editorSubmitButton(): HTMLElement {
    return screen.getByRole("button", { name: "Add" });
  },
  confirmDelete = async function confirmDelete(user: UserEvent): Promise<void> {
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
  },
  // The four row actions live behind one button now; open its menu and pick the
  // Item by its accessible name.
  chooseRowAction = async function chooseRowAction(
    user: UserEvent,
    noteLabel: string,
    action: string,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: `Actions for ${noteLabel}` }),
    );
    await user.click(screen.getByRole("menuitem", { name: action }));
  },
  focusUi = {
    chooseRowAction,
    confirmDelete,
    editorSubmitButton,
    railAddButton,
    renderTable,
    rowFor,
  };

export default focusUi;
