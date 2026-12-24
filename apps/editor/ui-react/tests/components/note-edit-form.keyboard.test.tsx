import { type Mock, describe, expect, test, vi } from "vitest";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import noteEditFormKeyboardSupport from "./note-edit-form.keyboard.support";
import runWithSetupModule from "../support/run-with-setup";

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

interface NavigationFormProperties {
  readonly nextNoteId?: number;
  readonly previousNoteId?: number;
}

interface NavigationHarness {
  readonly input: HTMLInputElement;
  readonly onNavigateNext: Mock;
  readonly onNavigatePrevious: Mock;
  readonly user: UserEvent;
}

const createNavigationHarness = async function createNavigationHarness(
    properties: NavigationFormProperties = {},
  ): Promise<NavigationHarness> {
    const onNavigateNext = vi.fn(),
      onNavigatePrevious = vi.fn(),
      input = await renderLoadedForm({
        onNavigateNext,
        onNavigatePrevious,
        ...properties,
      }),
      user = userEvent.setup();
    return { input, onNavigateNext, onNavigatePrevious, user };
  },
  runAltArrowsOutsideField =
    async function runAltArrowsOutsideField(): Promise<void> {
      const { input, onNavigateNext, onNavigatePrevious, user } =
        await createNavigationHarness();

      input.blur();
      await user.keyboard("{Alt>}{ArrowRight}{/Alt}");

      expect(onNavigateNext).toHaveBeenCalledTimes(1);

      await user.keyboard("{Alt>}{ArrowLeft}{/Alt}");

      expect(onNavigatePrevious).toHaveBeenCalledTimes(1);
    },
  runAltArrowsInsideField =
    async function runAltArrowsInsideField(): Promise<void> {
      const { input, onNavigateNext, onNavigatePrevious, user } =
        await createNavigationHarness();

      expect(input).toHaveFocus();

      await user.keyboard("{Alt>}{ArrowRight}{/Alt}");

      expect(onNavigateNext).toHaveBeenCalledTimes(1);

      await user.keyboard("{Alt>}{ArrowLeft}{/Alt}");

      expect(onNavigatePrevious).toHaveBeenCalledTimes(1);
    },
  runPlainArrowBlocked = async function runPlainArrowBlocked(): Promise<void> {
    const { input, onNavigateNext, onNavigatePrevious, user } =
      await createNavigationHarness();

    input.blur();

    await pressPlainArrowKeys(user);
    await pressShiftArrowKeys(user);
    await pressModifiedArrowKeys(user);

    expect(onNavigateNext).not.toHaveBeenCalled();
    expect(onNavigatePrevious).not.toHaveBeenCalled();
  },
  runFieldTextBehavior = async function runFieldTextBehavior(): Promise<void> {
    const { input, onNavigateNext, onNavigatePrevious, user } =
      await createNavigationHarness();

    await user.type(input, "l");
    await user.keyboard("{ArrowLeft}");

    expect(input).toHaveValue("TWOTESTl");
    expect(onNavigateNext).not.toHaveBeenCalled();
    expect(onNavigatePrevious).not.toHaveBeenCalled();
  },
  runCtrlArrowCaret = async function runCtrlArrowCaret(): Promise<void> {
    const { input, onNavigateNext, onNavigatePrevious, user } =
      await createNavigationHarness();

    await exerciseCtrlArrowRightCaret(user, input, onNavigateNext);

    input.setSelectionRange(CARET_POSITION, CARET_POSITION);
    await user.keyboard("{Meta>}{ArrowLeft}{/Meta}");

    expect(onNavigatePrevious).not.toHaveBeenCalled();
    expect(input.selectionStart).toBe(2);

    // Ctrl/Cmd + the letter aliases are equally left to the field.
    await pressLetterAliasShortcuts(user);

    expectNoArrowNavigation(onNavigateNext, onNavigatePrevious, input);
  },
  runShiftArrowSelection =
    async function runShiftArrowSelection(): Promise<void> {
      const { onNavigateNext, onNavigatePrevious, user } =
        await createNavigationHarness();

      await user.keyboard("{Shift>}{ArrowRight}{/Shift}");

      expect(onNavigateNext).not.toHaveBeenCalled();

      await user.keyboard("{Shift>}{ArrowLeft}{/Shift}");

      expect(onNavigatePrevious).not.toHaveBeenCalled();
    },
  runShiftLettersCapitalize =
    async function runShiftLettersCapitalize(): Promise<void> {
      const { input, onNavigateNext, onNavigatePrevious, user } =
        await createNavigationHarness();

      await user.keyboard("L");

      expect(onNavigateNext).not.toHaveBeenCalled();
      expect(input).toHaveValue("TWOTESTL");

      await user.keyboard("H");

      expect(onNavigatePrevious).not.toHaveBeenCalled();
      expect(input).toHaveValue("TWOTESTLH");
    },
  runNavigationEnds = async function runNavigationEnds(): Promise<void> {
    const { input, onNavigateNext, onNavigatePrevious, user } =
      await createNavigationHarness({
        nextNoteId: undefined,
        previousNoteId: undefined,
      });

    input.blur();
    await user.keyboard("{Alt>}{ArrowRight}{/Alt}");
    await user.keyboard("{Alt>}{ArrowLeft}{/Alt}");

    expect(onNavigateNext).not.toHaveBeenCalled();
    expect(onNavigatePrevious).not.toHaveBeenCalled();
  },
  runAltLetterBlocked = async function runAltLetterBlocked(): Promise<void> {
    const { input, onNavigateNext, onNavigatePrevious, user } =
      await createNavigationHarness();

    await user.keyboard("{Alt>}l{/Alt}");
    await user.keyboard("{Alt>}h{/Alt}");

    input.blur();
    await user.keyboard("{Alt>}l{/Alt}");
    await user.keyboard("{Alt>}h{/Alt}");

    expect(onNavigateNext).not.toHaveBeenCalled();
    expect(onNavigatePrevious).not.toHaveBeenCalled();
  },
  registerAltArrowTests = function registerAltArrowTests(): void {
    test("alt+ArrowRight and alt+ArrowLeft change notes outside a field", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runAltArrowsOutsideField);
    });
  },
  registerAltArrowFieldTests = function registerAltArrowFieldTests(): void {
    test("alt+ArrowRight and alt+ArrowLeft change notes from inside a field", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runAltArrowsInsideField);
    });
  },
  registerPlainArrowTests = function registerPlainArrowTests(): void {
    test("plain arrows, h/l and shift/ctrl/cmd variants do not change notes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runPlainArrowBlocked);
    });
  },
  registerFieldTextTests = function registerFieldTextTests(): void {
    test("plain arrows and h/l keep their text behaviour inside a field", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runFieldTextBehavior);
    });
  },
  registerCtrlArrowTests = function registerCtrlArrowTests(): void {
    test("ctrl/cmd+arrows keep the field's own caret handling and do not change notes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runCtrlArrowCaret);
    });
  },
  registerShiftArrowTests = function registerShiftArrowTests(): void {
    test("shift+Arrow keeps the field's selection handling and does not change notes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runShiftArrowSelection);
    });
  },
  registerShiftLetterTests = function registerShiftLetterTests(): void {
    test("shift+h and shift+l type capitals inside a field instead of changing notes", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runShiftLettersCapitalize);
    });
  },
  registerNavigationEndTests = function registerNavigationEndTests(): void {
    test("navigation stops at the ends of the collection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runNavigationEnds);
    });
  },
  registerAltLetterTests = function registerAltLetterTests(): void {
    test("alt+h/l do not change notes from a field or outside it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, runAltLetterBlocked);
    });
  };

describe("note editor keyboard navigation", () => {
  registerAltArrowTests();
  registerAltArrowFieldTests();
  registerPlainArrowTests();
  registerFieldTextTests();
  registerCtrlArrowTests();
  registerShiftArrowTests();
  registerShiftLetterTests();
  registerNavigationEndTests();
  registerAltLetterTests();
});
