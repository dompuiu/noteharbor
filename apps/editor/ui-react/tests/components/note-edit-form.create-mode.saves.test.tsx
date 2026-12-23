import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { SaveSuccessHandler } from "../../src/lib/note-form";
import apiModule from "../../src/lib/api";
import noteEditFormCreateModeSupport from "./note-edit-form.create-mode.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { createNote, getNotes } = apiModule;

const {
  NoteEditorRoute,
  chooseSecondCollectionAndPosition,
  chooseSelectOption,
  expectAddBlockedSkipsLoads,
  expectAddBlockedWithoutCollection,
  expectAddEnabledWithPosition,
  expectCollectionlessSaveReported,
  firstNotePayload,
  renderNewNoteEditor,
  requireElement,
  setupTest,
  stubCollectionlessNoteSave,
} = noteEditFormCreateModeSupport;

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

describe("note editor create mode saves", () => {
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
