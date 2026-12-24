import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import type { SaveSuccessHandler } from "../../src/lib/note-form";
import apiModule from "../../src/lib/api";
import noteEditFormCreateModeSupport from "./note-edit-form.create-mode.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { createNote, getNotes } = apiModule;

const {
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
  } = noteEditFormCreateModeSupport,
  savedSecondNote = function savedSecondNote(): ReturnType<
    typeof firstNotePayload
  > {
    const returnValue = {
      ...firstNotePayload(),
      collection_id: 2,
      display_order: 1,
      id: 9,
    };
    return returnValue;
  },
  mockSecondCollectionNote = function mockSecondCollectionNote(): void {
    vi.mocked(getNotes).mockResolvedValue({
      notes: [{ ...firstNotePayload(), display_order: 1, id: 9 }],
    });
  },
  runNewNoteWaitsForCollection =
    async function runNewNoteWaitsForCollection(): Promise<void> {
      const user = userEvent.setup();
      mockSecondCollectionNote();

      renderNewNoteEditor();

      await screen.findByLabelText("Denomination");

      expectAddBlockedWithoutCollection();
      expectAddBlockedSkipsLoads();

      await chooseSelectOption(user, "Collection", "Second");

      await waitFor(() => {
        expect(getNotes).toHaveBeenCalledWith(2);
      });

      expectAddEnabledWithPosition();
    },
  runMissingCollectionReport =
    async function runMissingCollectionReport(): Promise<void> {
      const { container } = renderNewNoteEditor();

      await screen.findByLabelText("Denomination");
      fireEvent.submit(
        requireElement(container.querySelector("#edit-note-form")),
      );

      await expect(
        screen.findByText("Select a collection before saving the note."),
      ).resolves.toBeInTheDocument();
      expect(createNote).not.toHaveBeenCalled();
    },
  submitSecondCollectionNote = async function submitSecondCollectionNote(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await chooseSecondCollectionAndPosition(user);
    await user.click(
      screen.getByRole("checkbox", { name: "Show Second after saving" }),
    );
    await user.click(screen.getByRole("button", { name: "Add & close" }));
  },
  runCollectionlessSaveReport =
    async function runCollectionlessSaveReport(): Promise<void> {
      const user = userEvent.setup(),
        onSaveSuccess = vi.fn<SaveSuccessHandler>(),
        savedNote = savedSecondNote();
      stubCollectionlessNoteSave(savedNote);

      renderNewNoteEditor(onSaveSuccess);

      await screen.findByLabelText("Denomination");
      await submitSecondCollectionNote(user);

      expect(createNote).toHaveBeenCalledWith(expect.anything(), 2);

      await waitFor(() => {
        expectCollectionlessSaveReported(
          onSaveSuccess.mock.calls[0][0],
          savedNote,
        );
      });
    };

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

describe("note editor create save waits for collection", () => {
  test("a new note with no collection waits for one before it saves", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runNewNoteWaitsForCollection);
  });
});

describe("note editor create save missing collection", () => {
  test("submitting without a collection reports what is missing", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runMissingCollectionReport);
  });
});

describe("note editor create save host report", () => {
  test("a collection-less new note reports its save to the host", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCollectionlessSaveReport);
  });
});
