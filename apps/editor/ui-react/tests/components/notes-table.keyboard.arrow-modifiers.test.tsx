import { describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import coreSupportModule from "./notes-table.keyboard.support";
import runWithSetupModule from "../support/run-with-setup";
import slideshowSupportModule from "./notes-table.keyboard.slideshow.support";
import tableSupportModule from "./notes-table.keyboard.table.support";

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

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.keyboard.virtualizer");
  return virtualizerModule;
});

const { expectFocusState, focusElementInAct, pressKeys, requireElement } =
    coreSupportModule,
  {
    THIRD_NOTE_ID,
    clickRowAndExpectHash,
    currentHash,
    expectShiftArrowDownKeepsRow,
    mockReorderResponse,
    notePayload,
    pressAndExpectHash,
    pressKeysAndWaitForFocus,
    reorderNotes,
    rowWithText,
    setupTable,
    setupTableView,
    setupTest,
    threeNotes,
  } = tableSupportModule,
  { cycleSlideshowWithHl, installScrollSpy, verifySlideshowScrollKeys } =
    slideshowSupportModule,
  tableRowFocusPlain = async function tableRowFocusPlain(): Promise<void> {
    const user = setupTable([notePayload(1, "AAAA"), notePayload(2, "BBBB")]),
      firstRow = await rowWithText("AAAA"),
      secondRow = await rowWithText("BBBB");

    focusElementInAct(firstRow);
    await pressKeysAndWaitForFocus(user, ["j"], secondRow);
    await pressKeys(user, ["{Shift>}{ArrowUp}{/Shift}", "{Shift>}k{/Shift}"]);

    expectFocusState(secondRow, firstRow);

    await pressKeys(user, ["{Shift>}{ArrowDown}{/Shift}", "{Shift>}j{/Shift}"]);

    expect(secondRow).toHaveFocus();

    await pressKeysAndWaitForFocus(user, ["k"], firstRow);
  },
  expectAltDownReorderCommitted = async function expectAltDownReorderCommitted(
    firstRow: LockedHTMLElement,
  ): Promise<void> {
    await waitFor(() => {
      expect(reorderNotes).toHaveBeenCalledWith([2, 1, THIRD_NOTE_ID], 1);
    });
    await waitFor(() => {
      expect(firstRow).toHaveFocus();
    });

    expect(firstRow).toHaveClass("table-row-link--active");
  },
  altDownReordersFocused =
    async function altDownReordersFocused(): Promise<void> {
      const notes = [
          notePayload(1, "AAAA"),
          notePayload(2, "BBBB"),
          notePayload(THIRD_NOTE_ID, "CCCC"),
        ],
        user = setupTable(notes),
        firstRow = await rowWithText("AAAA");

      mockReorderResponse(notes);

      focusElementInAct(firstRow);
      await expectShiftArrowDownKeepsRow(user, firstRow);
      await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
      await expectAltDownReorderCommitted(firstRow);
    },
  shiftDownFilterField = async function shiftDownFilterField(): Promise<void> {
    const user = setupTable([notePayload(1, "AAAA"), notePayload(2, "BBBB")]),
      firstRow = await rowWithText("AAAA"),
      filter = await screen.findByRole("searchbox", {
        name: "Filter Catalog",
      });

    focusElementInAct(filter);
    await user.keyboard("{Shift>}{ArrowDown}{/Shift}");

    expect(filter).toHaveFocus();
    expect(firstRow).not.toHaveFocus();

    // Plain Down still jumps from the filter to the first row.
    await user.keyboard("{ArrowDown}");

    await waitFor(() => {
      expect(firstRow).toHaveFocus();
    });
  },
  verifySlideshowScrollKeysInView =
    async function verifySlideshowScrollKeysInView(
      user: ReturnType<typeof setupTableView>["user"],
      view: { readonly container: LockedHTMLElement },
    ): Promise<void> {
      const slideScreen = requireElement(
          view.container.querySelector<HTMLElement>(".slideshow-screen"),
          "slideshow screen",
        ),
        scrollBy = installScrollSpy(slideScreen);
      await verifySlideshowScrollKeys(user, scrollBy);
    },
  hLChangeNotes = async function hLChangeNotes(): Promise<void> {
    const { user, view } = setupTableView(threeNotes);

    await user.click(await rowWithText("AAAA"));

    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/1");
    });

    await cycleSlideshowWithHl(user);
    await verifySlideshowScrollKeysInView(user, view);
  },
  shiftOwnKeysNote = async function shiftOwnKeysNote(): Promise<void> {
    const user = setupTable(threeNotes);

    await clickRowAndExpectHash(user);

    // Only modified arrows are inert; Shift+End/Home still navigate.
    await pressAndExpectHash(user, "{Shift>}{End}{/Shift}", "slideshow/3");
    await pressAndExpectHash(user, "{Shift>}{Home}{/Shift}", "slideshow/1");

    // Shift+Enter still opens the preview.
    await pressAndExpectHash(
      user,
      "{Shift>}{Enter}{/Shift}",
      "slideshow/1/preview/front",
    );
  },
  registerArrowModifiersHA = function registerArrowModifiersHA(): void {
    test("table row focus moves on plain j/k while a held shift leaves it alone", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, tableRowFocusPlain);
    });

    test("alt+Down reorders the focused row while shift+Down leaves it alone", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, altDownReordersFocused);
    });

    test("shift+Down in a filter field does not pull focus into the table", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, shiftDownFilterField);
    });
  },
  registerArrowModifiersHB = function registerArrowModifiersHB(): void {
    test("h/l change notes and j/k scroll the Note slideshow", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, hLChangeNotes);
    });

    test("shift keeps its own keys in the Note slideshow", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, shiftOwnKeysNote);
    });
  };

describe("arrow modifiers and h/j/k/l aliases", () => {
  registerArrowModifiersHA();
  registerArrowModifiersHB();
});
