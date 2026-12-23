import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NoteEditForm from "../../src/components/note-edit-form";
import type { SaveSuccessHandler } from "../../src/lib/note-form";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

var { getNote, getNotes, getTags, updateNote } = apiModule,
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
  (): { default: { useCollections: () => { collections: never[] } } } => {
    const returnValue = {
      default: {
        useCollections: (): { collections: never[] } => ({ collections: [] }),
      },
    };
    return returnValue;
  },
);

const CARET_POSITION = 3,
  CARET_POSITION_AFTER_RIGHT = CARET_POSITION + 1,
  renderLoadedForm = async function renderLoadedForm(
    properties = {},
  ): Promise<HTMLInputElement> {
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
  registerArrowNavigationTests = function registerArrowNavigationTests(): void {
    test("alt+ArrowRight and alt+ArrowLeft change notes outside a field", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const onNavigateNext = vi.fn(),
          onNavigatePrevious = vi.fn(),
          input = await renderLoadedForm({
            onNavigateNext,
            onNavigatePrevious,
          }),
          user = userEvent.setup();

        input.blur();
        await user.keyboard("{Alt>}{ArrowRight}{/Alt}");

        expect(onNavigateNext).toHaveBeenCalledTimes(1);

        await user.keyboard("{Alt>}{ArrowLeft}{/Alt}");

        expect(onNavigatePrevious).toHaveBeenCalledTimes(1);
      });
    });

    test("alt+ArrowRight and alt+ArrowLeft change notes from inside a field", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const onNavigateNext = vi.fn(),
          onNavigatePrevious = vi.fn(),
          input = await renderLoadedForm({
            onNavigateNext,
            onNavigatePrevious,
          }),
          user = userEvent.setup();

        expect(input).toHaveFocus();

        await user.keyboard("{Alt>}{ArrowRight}{/Alt}");

        expect(onNavigateNext).toHaveBeenCalledTimes(1);

        await user.keyboard("{Alt>}{ArrowLeft}{/Alt}");

        expect(onNavigatePrevious).toHaveBeenCalledTimes(1);
      });
    });

    test("plain arrows, h/l and shift/ctrl/cmd variants do not change notes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const onNavigateNext = vi.fn(),
          onNavigatePrevious = vi.fn(),
          input = await renderLoadedForm({
            onNavigateNext,
            onNavigatePrevious,
          }),
          user = userEvent.setup();

        input.blur();

        await pressPlainArrowKeys(user);
        await pressShiftArrowKeys(user);
        await pressModifiedArrowKeys(user);

        expect(onNavigateNext).not.toHaveBeenCalled();
        expect(onNavigatePrevious).not.toHaveBeenCalled();
      });
    });

    test("plain arrows and h/l keep their text behaviour inside a field", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const onNavigateNext = vi.fn(),
          onNavigatePrevious = vi.fn(),
          input = await renderLoadedForm({
            onNavigateNext,
            onNavigatePrevious,
          }),
          user = userEvent.setup();

        await user.type(input, "l");
        await user.keyboard("{ArrowLeft}");

        expect(input).toHaveValue("TWOTESTl");
        expect(onNavigateNext).not.toHaveBeenCalled();
        expect(onNavigatePrevious).not.toHaveBeenCalled();
      });
    });

    test("ctrl/cmd+arrows keep the field's own caret handling and do not change notes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const onNavigateNext = vi.fn(),
          onNavigatePrevious = vi.fn(),
          input = await renderLoadedForm({
            onNavigateNext,
            onNavigatePrevious,
          }),
          user = userEvent.setup();

        await exerciseCtrlArrowRightCaret(user, input, onNavigateNext);

        input.setSelectionRange(CARET_POSITION, CARET_POSITION);
        await user.keyboard("{Meta>}{ArrowLeft}{/Meta}");

        expect(onNavigatePrevious).not.toHaveBeenCalled();
        expect(input.selectionStart).toBe(2);

        // Ctrl/Cmd + the letter aliases are equally left to the field.
        await pressLetterAliasShortcuts(user);

        expectNoArrowNavigation(onNavigateNext, onNavigatePrevious, input);
      });
    });

    test("shift+Arrow keeps the field's selection handling and does not change notes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const onNavigateNext = vi.fn(),
          onNavigatePrevious = vi.fn();
        await renderLoadedForm({ onNavigateNext, onNavigatePrevious });
        {
          const user = userEvent.setup();

          await user.keyboard("{Shift>}{ArrowRight}{/Shift}");

          expect(onNavigateNext).not.toHaveBeenCalled();

          await user.keyboard("{Shift>}{ArrowLeft}{/Shift}");
        }

        expect(onNavigatePrevious).not.toHaveBeenCalled();
      });
    });

    test("shift+h and shift+l type capitals inside a field instead of changing notes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const onNavigateNext = vi.fn(),
          onNavigatePrevious = vi.fn(),
          input = await renderLoadedForm({
            onNavigateNext,
            onNavigatePrevious,
          }),
          user = userEvent.setup();

        await user.keyboard("L");

        expect(onNavigateNext).not.toHaveBeenCalled();
        expect(input).toHaveValue("TWOTESTL");

        await user.keyboard("H");

        expect(onNavigatePrevious).not.toHaveBeenCalled();
        expect(input).toHaveValue("TWOTESTLH");
      });
    });

    test("navigation stops at the ends of the collection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const onNavigateNext = vi.fn(),
          onNavigatePrevious = vi.fn(),
          input = await renderLoadedForm({
            nextNoteId: undefined,
            onNavigateNext,
            onNavigatePrevious,
            previousNoteId: undefined,
          }),
          user = userEvent.setup();

        input.blur();
        await user.keyboard("{Alt>}{ArrowRight}{/Alt}");
        await user.keyboard("{Alt>}{ArrowLeft}{/Alt}");

        expect(onNavigateNext).not.toHaveBeenCalled();
        expect(onNavigatePrevious).not.toHaveBeenCalled();
      });
    });

    test("alt+h/l do not change notes from a field or outside it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const onNavigateNext = vi.fn(),
          onNavigatePrevious = vi.fn(),
          input = await renderLoadedForm({
            onNavigateNext,
            onNavigatePrevious,
          }),
          user = userEvent.setup();

        await user.keyboard("{Alt>}l{/Alt}");
        await user.keyboard("{Alt>}h{/Alt}");

        input.blur();
        await user.keyboard("{Alt>}l{/Alt}");
        await user.keyboard("{Alt>}h{/Alt}");

        expect(onNavigateNext).not.toHaveBeenCalled();
        expect(onNavigatePrevious).not.toHaveBeenCalled();
      });
    });
  },
  registerSaveShortcutTests = function registerSaveShortcutTests(): void {
    test("ctrl+S saves and keeps editing", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const onSaveSuccess = vi.fn<SaveSuccessHandler>(),
          input = await renderLoadedForm({ onSaveSuccess }),
          user = userEvent.setup();

        await user.type(input, "!");
        await user.keyboard("{Control>}s{/Control}");

        await waitFor(() => {
          expect(onSaveSuccess).toHaveBeenCalledTimes(1);
        });

        expect(updateNote).toHaveBeenCalled();
        expect(onSaveSuccess.mock.calls[0][0].intent).toBe("stay");
      });
    });

    test("ctrl+shift+S saves and closes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const onSaveSuccess = vi.fn<SaveSuccessHandler>(),
          input = await renderLoadedForm({ onSaveSuccess }),
          user = userEvent.setup();

        await user.type(input, "!");
        await user.keyboard("{Control>}{Shift>}s{/Shift}{/Control}");

        await waitFor(() => {
          expect(onSaveSuccess).toHaveBeenCalledTimes(1);
        });

        expect(onSaveSuccess.mock.calls[0][0].intent).toBe("return");
      });
    });

    test("cmd+S saves and keeps editing", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const onSaveSuccess = vi.fn<SaveSuccessHandler>(),
          input = await renderLoadedForm({ onSaveSuccess }),
          user = userEvent.setup();

        await user.type(input, "!");
        await user.keyboard("{Meta>}s{/Meta}");

        await waitFor(() => {
          expect(onSaveSuccess).toHaveBeenCalledTimes(1);
        });

        expect(onSaveSuccess.mock.calls[0][0].intent).toBe("stay");
      });
    });

    test("note fields disable browser autocomplete", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderLoadedForm();

        for (const label of [
          "Denomination",
          "Date",
          "Catalog #",
          "Grading Company",
          "Grade",
          "Watermark",
          "Serial",
          "URL",
          "Notes",
        ]) {
          await expect(screen.findByLabelText(label)).resolves.toHaveAttribute(
            "autocomplete",
            "off",
          );
        }

        expect(document.querySelector("#edit-note-form")).toHaveAttribute(
          "autocomplete",
          "off",
        );
      });
    });
  };

describe("note editor keyboard navigation", () => {
  registerArrowNavigationTests();
  registerSaveShortcutTests();
});
