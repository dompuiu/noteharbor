import { describe, expect, test, vi } from "vitest";
import noteEditFormKeyboardSupport from "./note-edit-form.keyboard.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

var {
  CARET_POSITION,
  exerciseCtrlArrowRightCaret,
  expectNoArrowNavigation,
  pressLetterAliasShortcuts,
  pressModifiedArrowKeys,
  pressPlainArrowKeys,
  pressShiftArrowKeys,
  renderLoadedForm,
  setupTest,
} = noteEditFormKeyboardSupport;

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

const registerArrowNavigationTests =
  function registerArrowNavigationTests(): void {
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
  };

describe("note editor keyboard navigation", () => {
  registerArrowNavigationTests();
});
