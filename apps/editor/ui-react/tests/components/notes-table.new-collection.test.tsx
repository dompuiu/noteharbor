import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import FakeResizeObserver from "../support/fake-resize-observer";
import { MemoryRouter } from "react-router-dom";
import NotesTable from "../../src/components/notes-table";
import type NotesTableProperties from "../../src/components/notes-table.types";
import fixturesModule from "../support/fixtures";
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

const { makeCollection } = fixturesModule,
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  },
  requireElement = function requireElement<T extends Element>(
    element: T | null | undefined,
  ): T {
    if (!element) {
      throw new Error("Expected element to exist");
    }
    return element;
  },
  defaultNewCollectionProperties = {
    collection: undefined,
    collectionId: undefined,
    collections: [makeCollection({ id: 1, name: "Default" })],
    collectionsError: "",
    draftCollectionError: "",
    draftCollectionName: "Collection",
    isNewCollection: true,
    loadingCollections: false,
    onCancelNewCollection: vi.fn<() => void>(),
    onNewCollectionNameChange: vi.fn<(name: string) => void>(),
    onSaveNewCollection: vi.fn<() => void>(),
    savingNewCollection: false,
  },
  renderNewCollection = function renderNewCollection(
    overrides: Readonly<Partial<NotesTableProperties>> = {},
  ): ReturnType<typeof render> {
    return render(
      <MemoryRouter>
        <NotesTable {...defaultNewCollectionProperties} {...overrides} />
      </MemoryRouter>,
    );
  },
  focusesTitleFieldOffers =
    async function focusesTitleFieldOffers(): Promise<void> {
      renderNewCollection();

      const input = await screen.findByRole("textbox", {
        name: "Collection name",
      });

      expect(document.activeElement).toBe(input);
      expect(input).toHaveClass("showcase-name-field");

      // The title form owns the only commit pair, right after the field.
      expect(screen.getAllByRole("button", { name: "Save" })).toHaveLength(1);
      expect(screen.getAllByRole("button", { name: "Cancel" })).toHaveLength(1);
      expect(
        [
          ...requireElement(input.closest("form")).querySelectorAll("button"),
        ].map((button: LockedElement) => button.textContent.trim()),
      ).toStrictEqual(["Save", "Cancel"]);
    },
  typingReportsDraftName =
    async function typingReportsDraftName(): Promise<void> {
      const user = userEvent.setup(),
        onNewCollectionNameChange = vi.fn<(name: string) => void>(),
        onSaveNewCollection = vi.fn<() => void>();
      renderNewCollection({ onNewCollectionNameChange, onSaveNewCollection });

      {
        const input = await screen.findByRole("textbox", {
          name: "Collection name",
        });
        await user.clear(input);
        await user.type(input, "Third");
      }

      expect(onNewCollectionNameChange).toHaveBeenCalled();

      await user.click(screen.getByRole("button", { name: "Save" }));

      expect(onSaveNewCollection).toHaveBeenCalledTimes(1);
    },
  enterDraftNameSaves = async function enterDraftNameSaves(): Promise<void> {
    const user = userEvent.setup(),
      onSaveNewCollection = vi.fn();
    renderNewCollection({ onSaveNewCollection });

    {
      const input = await screen.findByRole("textbox", {
        name: "Collection name",
      });
      await user.type(input, "{Enter}");
    }

    expect(onSaveNewCollection).toHaveBeenCalledTimes(1);
  },
  escapeCancelsDraftLike =
    async function escapeCancelsDraftLike(): Promise<void> {
      const onCancelNewCollection = vi.fn<() => void>();
      renderNewCollection({ onCancelNewCollection });

      {
        const input = await screen.findByRole("textbox", {
          name: "Collection name",
        });
        fireEvent.keyDown(input, { key: "Escape" });
      }

      expect(onCancelNewCollection).toHaveBeenCalledTimes(1);
    },
  showsSameEmptyTable = async function showsSameEmptyTable(): Promise<void> {
    renderNewCollection();

    // Same chrome as the view: headers, filter row, empty copy, footer summary.
    await expect(
      screen.findByText("Showing 0 of 0 notes · sorted by # ascending"),
    ).resolves.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "#" })).toBeInTheDocument();
    expect(screen.getByText("Front")).toBeInTheDocument();
    expect(
      screen.getByText(/No notes in this collection yet/),
    ).toBeInTheDocument();
    // The draft has no Add note: the actions mirror the collection edit
    // View, without Delete since there is nothing saved yet.
    expect(
      screen.queryByRole("button", { name: "Add note" }),
    ).not.toBeInTheDocument();
  },
  omitsDeleteCollectionNever =
    async function omitsDeleteCollectionNever(): Promise<void> {
      const loadedApiNamespace = await import("../../src/lib/api"),
        { getNotes } = loadedApiNamespace.default;
      renderNewCollection();

      await screen.findByText("Front");

      expect(
        screen.queryByRole("button", { name: "Delete collection" }),
      ).not.toBeInTheDocument();
      expect(getNotes).not.toHaveBeenCalled();
    },
  surfacesDraftErrorUnder =
    async function surfacesDraftErrorUnder(): Promise<void> {
      renderNewCollection({
        draftCollectionError: "A collection name is required.",
      });

      await expect(screen.findByRole("alert")).resolves.toHaveTextContent(
        "A collection name is required.",
      );
    },
  registerNotesTableNewA = function registerNotesTableNewA(): void {
    test("focuses the title field and offers exactly one Save and Cancel", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, focusesTitleFieldOffers);
    });

    test("typing reports the draft name and submitting saves it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, typingReportsDraftName);
    });

    test("enter in the draft name saves it like the Save button", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, enterDraftNameSaves);
    });
  },
  registerNotesTableNewB = function registerNotesTableNewB(): void {
    test("escape cancels the draft like Cancel", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, escapeCancelsDraftLike);
    });

    test("shows the same empty table without Add note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, showsSameEmptyTable);
    });

    test("omits Delete collection and never loads notes in the draft", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, omitsDeleteCollectionNever);
    });
  },
  registerNotesTableNewC = function registerNotesTableNewC(): void {
    test("surfaces the draft error under the title", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, surfacesDraftErrorUnder);
    });
  };

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.chrome.virtualizer");
  return virtualizerModule;
});

describe("notes table new collection draft", () => {
  registerNotesTableNewA();
  registerNotesTableNewB();
  registerNotesTableNewC();
});
