import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NoteEditForm from "../../src/components/note-edit-form";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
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

vi.mock("../../src/lib/collections", () => {
  const returnValue = {
    default: {
      useCollections: () => ({ collections: [] }),
    },
  };
  return returnValue;
});

const { getNote, getNotes, getTags, updateNote } = apiModule,
  { makeNote } = fixturesModule,
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    vi.mocked(getNote).mockResolvedValue({ note: notePayload() });
    vi.mocked(getNotes).mockResolvedValue({ notes: [] });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
    vi.mocked(updateNote).mockResolvedValue({ note: notePayload() });
  },
  notePayload = function notePayload(): DomainTypes.Note {
    return makeNote({ denomination: "TWOTEST", id: 2 });
  },
  renderLoadedForm = async function renderLoadedForm(properties = {}) {
    render(
      <MemoryRouter>
        <NoteEditForm noteId={2} selectedCollectionId={1} {...properties} />
      </MemoryRouter>,
    );

    await screen.findByLabelText("Denomination");
  },
  mockPendingSave = function mockPendingSave() {
    let resolveSave: ((value: { note: DomainTypes.Note }) => void) | undefined;
    vi.mocked(updateNote).mockImplementationOnce(() => {
      const returnValue = new Promise<{ note: DomainTypes.Note }>((resolve) => {
        resolveSave = resolve;
      });
      return returnValue;
    });
    return () => resolveSave?.({ note: notePayload() });
  };

describe("note editor save announcements", () => {
  test("a rejected save is announced as an alert", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(updateNote).mockRejectedValueOnce(
        new Error("The note could not be saved."),
      );
      const user = userEvent.setup();
      await renderLoadedForm();

      await user.click(screen.getByRole("button", { name: "Save" }));

      {
        const alert = await screen.findByRole("alert");

        expect(alert).toHaveTextContent("The note could not be saved.");
      }
    });
  });

  test("the form is busy while a save is in flight", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const resolveSave = mockPendingSave(),
        user = userEvent.setup();
      await renderLoadedForm();
      {
        const form = document.querySelector("#edit-note-form");

        await user.click(screen.getByRole("button", { name: "Save" }));

        await waitFor(() => expect(form).toHaveAttribute("aria-busy", "true"));

        await act(async () => {
          resolveSave();
        });

        await waitFor(() => expect(form).not.toHaveAttribute("aria-busy"));
      }
    });
  });

  test("a save that stays on the note is announced", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const onSaveSuccess = vi.fn(),
        user = userEvent.setup();
      await renderLoadedForm({ onSaveSuccess });

      await user.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => expect(onSaveSuccess).toHaveBeenCalledTimes(1));
      {
        const announcer = document.querySelector(".note-editor-announcer");

        expect(announcer).toHaveAttribute("aria-live", "polite");
        expect(announcer).toHaveTextContent("Note saved.");
      }
    });
  });
});
