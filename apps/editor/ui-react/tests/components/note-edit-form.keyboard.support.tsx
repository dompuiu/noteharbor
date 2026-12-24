import { expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NoteEditForm from "../../src/components/note-edit-form";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";

const CARET_POSITION = 3,
  CARET_POSITION_AFTER_RIGHT = CARET_POSITION + 1,
  { getNote, getNotes, getTags, updateNote } = apiModule,
  { makeNote } = fixturesModule,
  notePayload = function notePayload(): DomainTypes.Note {
    return makeNote({ denomination: "TWOTEST", id: 2 });
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    vi.mocked(getNote).mockResolvedValue({ note: notePayload() });
    vi.mocked(getNotes).mockResolvedValue({ notes: [] });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
    vi.mocked(updateNote).mockResolvedValue({ note: notePayload() });
  },
  renderKeyboardForm = function renderKeyboardForm(properties = {}): void {
    render(
      <MemoryRouter>
        <NoteEditForm
          noteId={2}
          nextNoteId={3}
          previousNoteId={1}
          selectedCollectionId={1}
          {...properties}
        />
      </MemoryRouter>,
    );
  },
  renderLoadedForm = async function renderLoadedForm(
    properties = {},
  ): Promise<HTMLInputElement> {
    renderKeyboardForm(properties);

    const denomination =
      await screen.findByLabelText<HTMLInputElement>("Denomination");
    await waitFor(() => {
      expect(denomination).toHaveFocus();
    });
    return denomination;
  },
  pressPlainArrowKeys = async function pressPlainArrowKeys(
    user: UserEvent,
  ): Promise<void> {
    await user.keyboard("{ArrowRight}");
    await user.keyboard("{ArrowLeft}");
    await user.keyboard("l");
    await user.keyboard("h");
  },
  pressShiftArrowKeys = async function pressShiftArrowKeys(
    user: UserEvent,
  ): Promise<void> {
    await user.keyboard("{Shift>}{ArrowRight}{/Shift}");
    await user.keyboard("{Shift>}{ArrowLeft}{/Shift}");
  },
  pressModifiedArrowKeys = async function pressModifiedArrowKeys(
    user: UserEvent,
  ): Promise<void> {
    await user.keyboard("{Control>}{ArrowRight}{/Control}");
    await user.keyboard("{Control>}{ArrowLeft}{/Control}");
    await user.keyboard("{Meta>}{ArrowRight}{/Meta}");
    await user.keyboard("{Meta>}{ArrowLeft}{/Meta}");
    await user.keyboard("{Control>}l{/Control}");
    await user.keyboard("{Meta>}h{/Meta}");
  },
  exerciseCtrlArrowRightCaret = async function exerciseCtrlArrowRightCaret(
    user: UserEvent,
    input: LockedHTMLInputElement,
    onNavigateNext: unknown,
  ): Promise<void> {
    input.setSelectionRange(CARET_POSITION, CARET_POSITION);
    await user.keyboard("{Control>}{ArrowRight}{/Control}");

    expect(onNavigateNext).not.toHaveBeenCalled();
    // The field kept the key: the caret moved instead of the note changing.
    expect(input.selectionStart).toBe(CARET_POSITION_AFTER_RIGHT);
  },
  pressLetterAliasShortcuts = async function pressLetterAliasShortcuts(
    user: UserEvent,
  ): Promise<void> {
    await user.keyboard("{Control>}l{/Control}");
    await user.keyboard("{Control>}h{/Control}");
    await user.keyboard("{Meta>}l{/Meta}");
  },
  expectNoArrowNavigation = function expectNoArrowNavigation(
    onNavigateNext: unknown,
    onNavigatePrevious: unknown,
    input: LockedHTMLInputElement,
  ): void {
    expect(onNavigateNext).not.toHaveBeenCalled();
    expect(onNavigatePrevious).not.toHaveBeenCalled();
    expect(input).toHaveFocus();
  },
  noteEditFormKeyboardSupport = {
    CARET_POSITION,
    CARET_POSITION_AFTER_RIGHT,
    exerciseCtrlArrowRightCaret,
    expectNoArrowNavigation,
    pressLetterAliasShortcuts,
    pressModifiedArrowKeys,
    pressPlainArrowKeys,
    pressShiftArrowKeys,
    renderLoadedForm,
    setupTest,
  };

export default noteEditFormKeyboardSupport;
