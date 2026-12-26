import { MemoryRouter, useLocation } from "react-router-dom";
import { expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import FakeResizeObserver from "../support/fake-resize-observer";
import type { JSX } from "react";
import NotesTable from "../../src/components/notes-table";
import type NotesTableProperties from "../../src/components/notes-table.types";
import apiModule from "../../src/lib/api";
import deferred from "../support/deferred";
import fixturesModule from "../support/fixtures";
import noop from "../support/noop";
import type userEvent from "@testing-library/user-event";

const { makeCollection, makeNote } = fixturesModule,
  { getNotes } = apiModule,
  note = function note(
    id: number,
    denomination: string,
  ): ReturnType<typeof makeNote> {
    return makeNote({ denomination, display_order: id, id });
  },
  stubScrollTo = function stubScrollTo(): void {
    Object.defineProperty(HTMLElement.prototype, "scrollTo", {
      configurable: true,
      value: vi.fn(),
      writable: true,
    });
  },
  stubMatchMedia = function stubMatchMedia(): void {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({
        addEventListener: noop,
        addListener: noop,
        matches: false,
        removeEventListener: noop,
        removeListener: noop,
        toJSON: () => ({}),
      }),
    );
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    stubScrollTo();
    stubMatchMedia();
    vi.mocked(getNotes).mockResolvedValue({
      notes: [note(1, "AAAA"), note(2, "BBBB")],
    });
  },
  PathnameProbe = function PathnameProbe(): JSX.Element {
    const { pathname } = useLocation();
    return <output data-testid="pathname">{pathname}</output>;
  },
  renderTable = function renderTable(
    overrides: Readonly<Partial<NotesTableProperties>> = {},
  ): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <PathnameProbe />
        <NotesTable
          collection={makeCollection({ id: 1, name: "Test" })}
          collectionId={1}
          collections={[makeCollection({ id: 1, name: "Test" })]}
          collectionsError=""
          loadingCollections={false}
          {...overrides}
        />
      </MemoryRouter>,
    );
  },
  collectionNameField = function collectionNameField(): HTMLElement {
    return screen.getByRole("textbox", { name: "Collection name" });
  },
  clickRenameCollection = async function clickRenameCollection(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(
      await screen.findByRole("button", { name: "Rename collection: Test" }),
    );
  },
  renameCollectionInPlace = async function renameCollectionInPlace(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const field = collectionNameField();

    expect(field).toHaveValue("Test");
    expect(document.activeElement).toBe(field);

    await user.clear(field);
    await user.type(field, "  Renamed  ");
    await user.keyboard("{Enter}");
  },
  expectRenameSaveButtonForm = async function expectRenameSaveButtonForm(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const field = collectionNameField();

    // The form owns the only commit pair, right after the field.
    expect(screen.getAllByRole("button", { name: "Save" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Cancel" })).toHaveLength(1);
    expect(
      [...(field.closest("form")?.querySelectorAll("button") ?? [])].map(
        (button: { readonly textContent: string | null }) =>
          (button.textContent ?? "").trim(),
      ),
    ).toStrictEqual(["Save", "Cancel"]);

    await user.clear(field);
    await user.type(field, "  Renamed  ");
  },
  expectEmptyCollectionNameRefused =
    async function expectEmptyCollectionNameRefused(
      user: ReturnType<typeof userEvent.setup>,
      onRenameCollection: unknown,
    ): Promise<void> {
      const field = collectionNameField();

      await user.clear(field);
      await user.keyboard("{Enter}");

      expect(screen.getByRole("alert")).toHaveTextContent(
        "A collection name is required.",
      );
      expect(onRenameCollection).not.toHaveBeenCalled();
      expect(field).toBeInTheDocument();
      expect(field).toHaveAttribute("aria-invalid", "true");
      expect(field).toHaveAccessibleDescription(
        "A collection name is required.",
      );
    },
  submitSavingRename = async function submitSavingRename(
    user: ReturnType<typeof userEvent.setup>,
    onRenameCollection: (name: string) => Promise<void>,
    finish: () => void,
  ): Promise<{ finish: () => void }> {
    renderTable({ onRenameCollection });
    await clickRenameCollection(user);
    const field = collectionNameField();

    await user.clear(field);
    await user.type(field, "Renamed{Enter}");
    await waitFor(() => {
      expect(onRenameCollection).toHaveBeenCalledWith("Renamed");
    });
    return { finish };
  },
  beginSavingRename = async function beginSavingRename(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<{ finish: () => void }> {
    const renameDeferred = deferred<true>(),
      onRenameCollection = vi.fn(async (_name: string) => {
        await Promise.resolve();
        await renameDeferred.promise;
      }),
      finish = (): void => {
        renameDeferred.resolve(true);
      },
      returnValue = await submitSavingRename(user, onRenameCollection, finish);

    return returnValue;
  },
  expectRejectedRename = async function expectRejectedRename(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    const field = collectionNameField();

    await user.clear(field);
    await user.type(field, "Taken");
    await user.keyboard("{Enter}");

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
      "A collection with that name already exists.",
    );
    expect(field).toBeInTheDocument();
  },
  collectionActionsSupport = {
    PathnameProbe,
    beginSavingRename,
    clickRenameCollection,
    expectEmptyCollectionNameRefused,
    expectRejectedRename,
    expectRenameSaveButtonForm,
    renameCollectionInPlace,
    renderTable,
    setupTest,
  };

export default collectionActionsSupport;
