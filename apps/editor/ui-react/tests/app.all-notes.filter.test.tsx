import { act, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type ApiTypes from "../src/types/api";
import fixturesModule from "./app.all-notes.fixtures";
import renderSupportModule from "./app.all-notes.render";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

vi.mock("../src/lib/api", () => {
  const returnValue = {
    default: {
      deleteCategory: vi.fn(),
      getAllNotes: vi.fn(),
      getCollections: vi.fn(),
      getHealth: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getShowcases: vi.fn(),
    },
  };
  return returnValue;
});

// The All notes table is virtualized now, so the app test needs the same
// Windowing stand-in the Table screen's tests use; the real virtualizer sees
// No layout in `jsdom` and would render no rows.
vi.mock("../src/lib/use-virtualizer", async () => {
  const {
    default: { makeWindowedVirtualizer },
  } = await import("./support/windowed-virtualizer");

  return { default: makeWindowedVirtualizer({ rowHeight: 45 }) };
});

vi.mock("../src/components/note-edit-form", async () => {
  const { default: componentMocks } =
    await import("./app.all-notes.component-mocks");
  return componentMocks.noteEditForm;
});

const {
    NOTES,
    THIRD_NOTE_ID,
    getAllNotes,
    getCollections,
    getNote,
    noopNotesResolver,
    required,
    setupTest,
  } = fixturesModule,
  { catalogLinks, commitFilter, renderAllNotes } = renderSupportModule,
  runCatalogCellTest = async function runCatalogCellTest(): Promise<void> {
    const user = userEvent.setup();
    renderAllNotes();
    await screen.findByText("P-22a");

    await user.click(screen.getByText("P-22a"));

    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/all-notes#slideshow/3",
    );

    // The projected list carries no scraped details, so the slideshow asks
    // For the full note of the row it opens.
    await waitFor(() => {
      expect(getNote).toHaveBeenCalledWith(THIRD_NOTE_ID, 2);
    });
  },
  runRowClickTest = async function runRowClickTest(): Promise<void> {
    const user = userEvent.setup();
    renderAllNotes();
    await screen.findByText("Fr. 2300");

    await user.click(screen.getByText("25 Bani"));

    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/all-notes#slideshow/3",
    );
  },
  runTagClickTest = async function runTagClickTest(): Promise<void> {
    const user = userEvent.setup();
    renderAllNotes();
    await screen.findByText("Fr. 2300");

    await user.click(screen.getByRole("button", { name: "rare" }));

    expect(screen.getByTestId("pathname")).toHaveTextContent(
      "/catalog/all-notes",
    );
    expect(screen.getByTestId("search").textContent).toContain(
      "fc=tags%3Arare",
    );
    expect(catalogLinks()).toStrictEqual(["P-22a"]);
  },
  runUrlStateTest = async function runUrlStateTest(): Promise<void> {
    renderAllNotes(
      "/catalog/all-notes?collection=2&sort=serial&dir=desc&fc=tags%3Arare",
    );
    await screen.findByText("P-22a");

    expect(screen.getByRole("combobox", { name: "Collection" })).toHaveValue(
      "Vault (1)",
    );
    expect(catalogLinks()).toStrictEqual(["P-22a"]);
    expect(
      screen.getByRole("button", { name: "Serial" }).closest("th"),
    ).toHaveAttribute("aria-sort", "descending");
  },
  runUnknownIdsTest = async function runUnknownIdsTest(): Promise<void> {
    renderAllNotes(
      "/catalog/all-notes?collection=999&sort=unknown&dir=sideways&fc=%3A%3A%3A",
    );

    await expect(screen.findByText("Fr. 2300")).resolves.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Collection" })).toHaveValue(
      "All collections (3)",
    );
    expect(catalogLinks()).toStrictEqual(["Fr. 2300", "Fr. 500", "P-22a"]);
  },
  runFilterHistoryTest = async function runFilterHistoryTest(): Promise<void> {
    const user = userEvent.setup();
    renderAllNotes();
    await screen.findByText("Fr. 2300");

    await commitFilter(user, "P-22a");

    expect(screen.getByTestId("navigation-type")).toHaveTextContent("REPLACE");
    expect(screen.getByTestId("search").textContent).toContain(
      "fc=catalog_number%3AP-22a",
    );
  },
  expectLoadingCard = async function expectLoadingCard(): Promise<void> {
    await expect(
      screen.findByText("Loading notes…"),
    ).resolves.toBeInTheDocument();
    expect(
      screen.getByText("Reading every collection on this device."),
    ).toBeInTheDocument();
  },
  runLoadingRecoveryTest =
    async function runLoadingRecoveryTest(): Promise<void> {
      let resolveNotes: (payload: ApiTypes.NotesPayload) => void =
        noopNotesResolver;
      vi.mocked(getAllNotes).mockReturnValueOnce(
        new Promise<ApiTypes.NotesPayload>((resolve) => {
          resolveNotes = resolve;
        }),
      );
      renderAllNotes();
      await expectLoadingCard();

      act(() => {
        resolveNotes({ notes: NOTES });
      });

      await expect(screen.findByText("Fr. 2300")).resolves.toBeInTheDocument();
    },
  runFailedLoadTest = async function runFailedLoadTest(): Promise<void> {
    vi.mocked(getAllNotes).mockRejectedValueOnce(new Error("network down"));
    const user = userEvent.setup();
    renderAllNotes();

    await expect(
      screen.findByText("Couldn’t load notes."),
    ).resolves.toBeInTheDocument();
    expect(screen.getByText("network down")).toBeInTheDocument();
    expect(
      screen.getByText("Your notes stay on this device and aren’t affected."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    await expect(screen.findByText("Fr. 2300")).resolves.toBeInTheDocument();
  },
  expectEmptyLibraryLinks = function expectEmptyLibraryLinks(): void {
    const emptyState = required(
      screen
        .getByText("No notes yet")
        .closest<HTMLElement>(".table-empty-state"),
    );

    expect(
      within(emptyState).getByText(
        "Notes live inside collections. Import a collection or add a note to get started.",
      ),
    ).toBeInTheDocument();
    expect(
      within(emptyState).getByRole("link", { name: "Go to collections" }),
    ).toHaveAttribute("href", "/catalog/collections");
    expect(
      within(emptyState).getByRole("link", { name: "Import / Export" }),
    ).toHaveAttribute("href", "/catalog/import-export");
  },
  runEmptyLibraryTest = async function runEmptyLibraryTest(): Promise<void> {
    vi.mocked(getCollections).mockResolvedValue({ collections: [] });
    renderAllNotes();

    await expect(
      screen.findByText("No notes yet"),
    ).resolves.toBeInTheDocument();

    expectEmptyLibraryLinks();

    expect(getAllNotes).not.toHaveBeenCalled();
  },
  registerFilterTestsOne = function registerFilterTestsOne(): void {
    test("the catalog cell opens the note in the All notes slideshow", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCatalogCellTest);
    });

    test("clicking a row opens the note, but a tag click filters the page instead", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runRowClickTest);
    });

    test("a tag click adds a Tags chip without navigating", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runTagClickTest);
    });
  },
  registerFilterTestsTwo = function registerFilterTestsTwo(): void {
    test("the URL state restores the collection, sort and chips, and malformed values fall back", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runUrlStateTest);
    });

    test("unknown ids and malformed chips fall back without crashing", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runUnknownIdsTest);
    });

    test("changing filters replaces the URL entry instead of stacking history", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFilterHistoryTest);
    });
  },
  registerFilterTestsThree = function registerFilterTestsThree(): void {
    test("loading and a failed load both keep the card shape, and Try again recovers", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runLoadingRecoveryTest);
    });

    test("a failed load explains itself and offers a retry", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFailedLoadTest);
    });
  },
  registerFilterTestsFour = function registerFilterTestsFour(): void {
    test("an empty library shows the two ways to add notes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runEmptyLibraryTest);
    });
  };

describe("all notes screen", () => {
  registerFilterTestsOne();
  registerFilterTestsTwo();
  registerFilterTestsThree();
  registerFilterTestsFour();
});
