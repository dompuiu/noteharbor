import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import fixturesModule from "../support/fixtures";
import headerSupportModule from "./notes-table.header.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteNote: vi.fn(),
      getNotes: vi.fn(),
      reorderNotes: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.header.virtualizer");

  return virtualizerModule;
});

const { makeCollection } = fixturesModule,
  { renderTable, setupTest } = headerSupportModule,
  addNoteTableRail = async function addNoteTableRail(): Promise<void> {
    renderTable();

    const addNote = await screen.findByRole("button", { name: "Add note" }),
      rail = document.querySelector(".table-rail");

    expect(
      screen.queryByLabelText("Active collection"),
    ).not.toBeInTheDocument();
    expect(rail).toContainElement(addNote);
    expect(document.querySelector(".panel-heading")).not.toContainElement(
      addNote,
    );
    expect(addNote).toHaveAttribute("data-shortcut", "a");
    expect(addNote.querySelector("kbd")).toBeNull();
  },
  noLongerShowsImport = async function noLongerShowsImport(): Promise<void> {
    renderTable();

    await screen.findByRole("button", { name: "Add note" });

    expect(
      screen.queryByRole("link", { name: "Import or export" }),
    ).not.toBeInTheDocument();
  },
  noLongerLinksCollection =
    async function noLongerLinksCollection(): Promise<void> {
      renderTable();

      await screen.findByRole("button", { name: "Add note" });

      expect(
        screen.queryByRole("link", { name: "Edit Test collection" }),
      ).not.toBeInTheDocument();
    },
  headsScreenCollectionTitle =
    async function headsScreenCollectionTitle(): Promise<void> {
      const { container } = renderTable();

      await screen.findByRole("button", { name: "Add note" });

      // The title is the screen's head, outside the card it names, and the
      // Catalog eyebrow stays gone: the sidebar already says which section this
      // Is, and a caption above the name only pushes the rows down.
      expect(container.querySelector(".collection-eyebrow")).toBeNull();

      {
        const title = screen.getByRole("heading", { name: "Test" }),
          heading = document.querySelector(".panel-heading");

        expect(heading).toContainElement(title);
        expect(document.querySelector(".table-shell")).not.toContainElement(
          title,
        );
      }
    },
  showsCollectionTitleRename =
    async function showsCollectionTitleRename(): Promise<void> {
      renderTable({ onRenameCollection: vi.fn() });

      await screen.findByRole("button", { name: "Add note" });

      expect(screen.getByRole("heading", { name: /Test/ })).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Rename collection: Test" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("textbox", { name: "Collection name" }),
      ).not.toBeInTheDocument();
    },
  pressingEOpensInline = async function pressingEOpensInline(): Promise<void> {
    const user = userEvent.setup();
    renderTable({ onRenameCollection: vi.fn() });

    await screen.findByRole("button", { name: "Add note" });

    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/collections/1/view",
    );

    await user.keyboard("e");

    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/collections/1/view",
    );
    expect(
      screen.getByRole("textbox", { name: "Collection name" }),
    ).toBeInTheDocument();
  },
  renderEditingCollection = function renderEditingCollection(
    onCancelCollectionEdit: () => void,
  ): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/edit"]}>
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[makeCollection({ id: 1, name: "Test" })]}
          collectionsError=""
          loadingCollections={false}
          isCollectionEditing
          collectionEditName="Test"
          onCancelCollectionEdit={onCancelCollectionEdit}
        />
      </MemoryRouter>,
    );
  },
  pressingEscapeEditMode =
    async function pressingEscapeEditMode(): Promise<void> {
      const user = userEvent.setup(),
        onCancelCollectionEdit = vi.fn<() => void>();
      renderEditingCollection(onCancelCollectionEdit);

      await screen.findByRole("button", { name: "Delete collection" });
      await user.keyboard("{Escape}");

      expect(onCancelCollectionEdit).toHaveBeenCalledTimes(1);
    },
  registerNotesTableHeaderA = function registerNotesTableHeaderA(): void {
    test("keeps Add note in the table rail without a collection selector", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, addNoteTableRail);
    });

    test("no longer shows the Import / Export link", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, noLongerShowsImport);
    });

    test("no longer links to the collection edit route", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, noLongerLinksCollection);
    });
  },
  registerNotesTableHeaderB = function registerNotesTableHeaderB(): void {
    test("heads the screen with the collection title above the card", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, headsScreenCollectionTitle);
    });

    test("shows the collection title as its rename control", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, showsCollectionTitleRename);
    });

    test("pressing e opens an inline rename without leaving the view", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, pressingEOpensInline);
    });
  },
  registerNotesTableHeaderC = function registerNotesTableHeaderC(): void {
    test("pressing Escape in edit mode without row focus cancels the edit", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, pressingEscapeEditMode);
    });
  };

describe("notes table header controls", () => {
  registerNotesTableHeaderA();
  registerNotesTableHeaderB();
  registerNotesTableHeaderC();
});
