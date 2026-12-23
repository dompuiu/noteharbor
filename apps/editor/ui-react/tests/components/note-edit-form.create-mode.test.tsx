import { MemoryRouter, Route, Routes } from "react-router-dom";
import type {
  SaveSuccessHandler,
  SaveSuccessResult,
} from "../../src/lib/note-form";
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NoteEditForm from "../../src/components/note-edit-form";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import selectFieldModule from "../support/select-field";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock(
  "../../src/lib/collections",
  (): {
    default: {
      useCollections: () => { collections: { id: number; name: string }[] };
    };
  } => {
    const returnValue = {
      default: {
        useCollections: (): { collections: { id: number; name: string }[] } => {
          const returnValue = {
            collections: [
              { id: 1, name: "Test" },
              { id: 2, name: "Second" },
            ],
          };
          return returnValue;
        },
      },
    };
    return returnValue;
  },
);

const { chooseSelectOption } = selectFieldModule,
  { createNote, getNote, getNotes, getTags, reorderNotes } = apiModule,
  { makeNote } = fixturesModule,
  firstNotePayload = function firstNotePayload(): DomainTypes.Note {
    return makeNote({ denomination: "FIRSTNOTE", id: 1 });
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    vi.mocked(getNote).mockResolvedValue({ note: firstNotePayload() });
    vi.mocked(getNotes).mockResolvedValue({ notes: [] });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
  },
  requireElement = function requireElement<T extends Element>(
    value: T | null | undefined,
  ): T {
    if (!value) {
      throw new Error("Expected element to exist");
    }
    return value;
  },
  NoteEditorRoute = function NoteEditorRoute({
    noteId,
    onSaveSuccess,
    overlay,
    path,
    selectedCollectionId,
  }: {
    readonly noteId: number | string | undefined;
    readonly onSaveSuccess?: SaveSuccessHandler;
    readonly overlay?: boolean;
    readonly path: string;
    readonly selectedCollectionId: number | undefined;
  }): JSX.Element {
    return (
      <Routes>
        <Route
          element={
            <NoteEditForm
              noteId={noteId}
              onSaveSuccess={onSaveSuccess}
              overlay={overlay}
              selectedCollectionId={selectedCollectionId}
            />
          }
          path={path}
        />
      </Routes>
    );
  },
  renderNewNoteEditor = function renderNewNoteEditor(
    onSaveSuccess?: SaveSuccessHandler,
  ): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/notes/new/edit"]}>
        <NoteEditorRoute
          noteId={undefined}
          onSaveSuccess={onSaveSuccess}
          path="/catalog/notes/new/edit"
          selectedCollectionId={undefined}
        />
      </MemoryRouter>,
    );
  },
  expectAddBlockedWithoutCollection =
    function expectAddBlockedWithoutCollection(): void {
      expect(screen.getByRole("combobox", { name: "Collection" })).toHaveValue(
        "",
      );
      expect(screen.getByRole("button", { name: "Add" })).toBeDisabled();
      expect(
        screen.getByRole("button", { name: "Add & close" }),
      ).toBeDisabled();
      expect(
        screen.queryByRole("combobox", { name: "Position in collection" }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByText(
          "Select a collection to set the note’s position and save.",
        ),
      ).toBeInTheDocument();
    },
  expectAddBlockedSkipsLoads = function expectAddBlockedSkipsLoads(): void {
    expect(getNotes).not.toHaveBeenCalled();
    expect(getTags).not.toHaveBeenCalled();
  },
  expectAddEnabledWithPosition = function expectAddEnabledWithPosition(): void {
    expect(
      screen.getByRole("combobox", { name: "Position in collection" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Add & close" })).toBeEnabled();
  },
  chooseSecondCollectionAndPosition =
    async function chooseSecondCollectionAndPosition(
      user: ReturnType<typeof userEvent.setup>,
    ): Promise<void> {
      await chooseSelectOption(user, "Collection", "Second");
      await screen.findByRole("combobox", { name: "Position in collection" });
    },
  stubCollectionlessNoteSave = function stubCollectionlessNoteSave(
    savedNote: DomainTypes.Note,
  ): void {
    vi.mocked(getNotes).mockResolvedValue({
      notes: [{ ...firstNotePayload(), display_order: 1, id: 8 }],
    });
    vi.mocked(createNote).mockResolvedValue({ note: savedNote });
    vi.mocked(reorderNotes).mockResolvedValue({ notes: [savedNote] });
  },
  expectCollectionlessSaveReported = function expectCollectionlessSaveReported(
    saveResult: SaveSuccessResult,
    savedNote: DomainTypes.Note,
  ): void {
    expect(saveResult.note).toBe(savedNote);
    expect(saveResult.reorderedNotes).toBeUndefined();
    expect(saveResult.collection).toMatchObject({ id: 2, name: "Second" });
    expect(saveResult.intent).toBe("return");
    expect(saveResult.message).toBe("Note added to Second.");
  };

describe("note editor create mode over the table", () => {
  test("an explicit undefined noteId stays a blank form under a collection route", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      // The table overlay passes noteId={undefined} for create while the URL holds
      // The collection id (/catalog/collections/:id/view). The form must not
      // Mistake that route param for a note id and load the first note.
      render(
        <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
          <NoteEditorRoute
            noteId={undefined}
            overlay
            path="/catalog/collections/:id/view"
            selectedCollectionId={1}
          />
        </MemoryRouter>,
      );

      await screen.findByLabelText("Denomination");

      await expect(
        screen.findByRole("heading", { level: 1, name: "Add note" }),
      ).resolves.toBeInTheDocument();
      expect(getNote).not.toHaveBeenCalled();
      await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
        "",
      );
      // The destination Collection is part of creating a note too, not just
      // Editing one.
      expect(screen.getByRole("combobox", { name: "Collection" })).toHaveValue(
        "Test",
      );
    });
  });

  test("an explicit note id still edits that note under a collection route", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      render(
        <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
          <NoteEditorRoute
            noteId={1}
            overlay
            path="/catalog/collections/:id/view"
            selectedCollectionId={1}
          />
        </MemoryRouter>,
      );

      await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
        "FIRSTNOTE",
      );
      expect(
        screen.getByRole("heading", { level: 1, name: "FIRSTNOTE" }),
      ).toBeInTheDocument();
      expect(getNote).toHaveBeenCalledWith(1, 1);
    });
  });

  test("captions the Display title with the Collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = render(
        <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
          <NoteEditorRoute
            noteId={undefined}
            overlay
            path="/catalog/collections/:id/view"
            selectedCollectionId={1}
          />
        </MemoryRouter>,
      );

      await screen.findByLabelText("Denomination");

      {
        const eyebrow = requireElement(
          container.querySelector(
            ":scope .note-editor-title .collection-eyebrow",
          ),
        );

        expect(eyebrow).toHaveTextContent("Test");

        {
          const title = screen.getByRole("heading", {
            level: 1,
            name: "Add note",
          });

          expect(
            eyebrow.compareDocumentPosition(title) &
              Node.DOCUMENT_POSITION_FOLLOWING,
          ).not.toBe(0);
        }
      }
    });
  });

  test("an existing note without a denomination titles as Untitled note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNote).mockResolvedValue({
        note: { ...firstNotePayload(), denomination: "" },
      });

      render(
        <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
          <NoteEditorRoute
            noteId={1}
            overlay
            path="/catalog/collections/:id/view"
            selectedCollectionId={1}
          />
        </MemoryRouter>,
      );

      await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
        "",
      );
      expect(
        screen.getByRole("heading", { level: 1, name: "Untitled note" }),
      ).toBeInTheDocument();
    });
  });

  test("a route note id string loads that note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      render(
        <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
          <NoteEditForm noteId="1" selectedCollectionId={1} />
        </MemoryRouter>,
      );

      await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
        "FIRSTNOTE",
      );
      expect(getNote).toHaveBeenCalledWith(1, 1);
    });
  });

  test("a new note with no collection waits for one before it saves", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(getNotes).mockResolvedValue({
        notes: [{ ...firstNotePayload(), display_order: 1, id: 9 }],
      });

      renderNewNoteEditor();

      await screen.findByLabelText("Denomination");

      expectAddBlockedWithoutCollection();
      expectAddBlockedSkipsLoads();

      await chooseSelectOption(user, "Collection", "Second");

      await waitFor(() => {
        expect(getNotes).toHaveBeenCalledWith(2);
      });

      expectAddEnabledWithPosition();
    });
  });

  test("submitting without a collection reports what is missing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = render(
        <MemoryRouter initialEntries={["/catalog/notes/new/edit"]}>
          <NoteEditorRoute
            noteId={undefined}
            path="/catalog/notes/new/edit"
            selectedCollectionId={undefined}
          />
        </MemoryRouter>,
      );

      await screen.findByLabelText("Denomination");
      fireEvent.submit(
        requireElement(container.querySelector("#edit-note-form")),
      );

      await expect(
        screen.findByText("Select a collection before saving the note."),
      ).resolves.toBeInTheDocument();
      expect(createNote).not.toHaveBeenCalled();
    });
  });

  test("a collection-less new note reports its save to the host", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        onSaveSuccess = vi.fn<SaveSuccessHandler>(),
        savedNote = {
          ...firstNotePayload(),
          collection_id: 2,
          display_order: 1,
          id: 9,
        };
      stubCollectionlessNoteSave(savedNote);

      renderNewNoteEditor(onSaveSuccess);

      await screen.findByLabelText("Denomination");
      await chooseSecondCollectionAndPosition(user);
      await user.click(
        screen.getByRole("checkbox", { name: "Show Second after saving" }),
      );
      await user.click(screen.getByRole("button", { name: "Add & close" }));

      expect(createNote).toHaveBeenCalledWith(expect.anything(), 2);

      await waitFor(() => {
        expectCollectionlessSaveReported(
          onSaveSuccess.mock.calls[0][0],
          savedNote,
        );
      });
    });
  });
});
