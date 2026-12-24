import { describe, expect, test, vi } from "vitest";
import previewSupportModule from "./notes-table.keyboard.preview.support";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
import shortcutsSupportModule from "./notes-table.keyboard.shortcuts.support";
import tableSupportModule from "./notes-table.keyboard.table.support";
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

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.keyboard.virtualizer");
  return virtualizerModule;
});

const {
    clickRowAndExpectHash,
    pressAndExpectHash,
    pressKeysAndExpectHash,
    setupTable,
    setupTest,
    threeNotes,
  } = tableSupportModule,
  { openZoomedPreviewImage, panImageWithKeys, stubImageDecodeForTest } =
    previewSupportModule,
  { expectShortcutRows, keysOfShortcutRow, shortcutRow } =
    shortcutsSupportModule,
  openShortcutDialog = async function openShortcutDialog(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<HTMLElement> {
    await user.keyboard("?");
    return screen.findByRole("dialog", { name: "Keyboard shortcuts" });
  },
  pressHorizontalModifierPagers = async function pressHorizontalModifierPagers(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await pressAndExpectHash(
      user,
      "{Shift>}{ArrowRight}{/Shift}",
      "slideshow/1/preview/back",
    );
    await pressAndExpectHash(
      user,
      "{Control>}{ArrowRight}{/Control}",
      "slideshow/2/preview/front",
    );
    await pressAndExpectHash(
      user,
      "{Meta>}{ArrowLeft}{/Meta}",
      "slideshow/1/preview/back",
    );
  },
  pressAliasPagers = async function pressAliasPagers(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await pressAndExpectHash(user, "l", "slideshow/2/preview/front");
    await pressAndExpectHash(user, "h", "slideshow/1/preview/back");
  },
  panZoomedImageThroughModifiers =
    async function panZoomedImageThroughModifiers(
      user: ReturnType<typeof userEvent.setup>,
      image: LockedHTMLImageElement,
    ): Promise<void> {
      await panImageWithKeys(user, image, [
        ["{Shift>}{ArrowRight}{/Shift}", "translate(-12.5px, 0px)"],
        ["{Control>}{ArrowRight}{/Control}", "translate(-25px, 0px)"],
        ["{Meta>}{ArrowLeft}{/Meta}", "translate(-12.5px, 0px)"],
        // The `h/j/k/l` aliases match the arrows, including Shift-held spelling.
        ["{Shift>}l{/Shift}", "translate(-25px, 0px)"],
      ]);
      await user.keyboard("{Control>}{ArrowDown}{/Control}");

      expect(image.style.transform).toMatch(
        /^translate\(-25px, -11\.66\d*px\)$/,
      );
    },
  panImageWithInertAlt = async function panImageWithInertAlt(
    user: ReturnType<typeof userEvent.setup>,
    image: LockedHTMLImageElement,
  ): Promise<void> {
    await panImageWithKeys(user, image, [
      ["{Shift>}k{/Shift}", "translate(-25px, 0px)"],
      // Alt+arrow is inert even while the image is pannable.
      ["{Alt>}{ArrowRight}{/Alt}", "translate(-25px, 0px)"],
    ]);
  },
  shortcutHelpRows: readonly (readonly [string, readonly (string | null)[]])[] =
    [
      ["Jump to the first / last column", ["Ctrl/Cmd/Shift", "←", "→"]],
      ["Go to the previous note", ["Alt", "←"]],
      ["Go to the next note", ["Alt", "→"]],
      // The note editor advertises the save shortcuts.
      ["Save the note and keep editing", ["Ctrl/Cmd", "S"]],
      ["Save the note and close the editor", ["Ctrl/Cmd", "Shift", "S"]],
      ["Delete the note being edited", ["Ctrl/Cmd", "D"]],
      ["Add a note before the one being edited", ["Ctrl/Cmd", "A"]],
      // The image preview advertises its zoom, pan, wheel and double-click controls.
      ["Zoom in / out", ["+", "−"]],
      ["Pan the zoomed image", ["Ctrl/Cmd/Shift", "←", "↑", "→", "↓"]],
      ["Zoom in / out at the pointer", ["Wheel"]],
      ["Zoom in, or fit the image again", ["Double-click"]],
    ],
  expectShortcutAliases = function expectShortcutAliases(
    dialog: LockedHTMLElement,
  ): void {
    // The column-pan row gains the h/l aliases.
    expect(
      keysOfShortcutRow(
        dialog,
        "Pan the columns to reveal ones hidden by a narrow window",
      ),
    ).toStrictEqual(["←", "→", "h", "l"]);

    expectShortcutRows(dialog, shortcutHelpRows);
  },
  expectRowFocusShortcutKeys = function expectRowFocusShortcutKeys(
    rowFocusRow: LockedHTMLElement,
  ): void {
    // The row advertises only the plain keys, and says Shift does nothing.
    expect(
      Array.from(
        rowFocusRow.querySelectorAll("kbd"),
        (key: LockedElement) => key.textContent,
      ),
    ).toStrictEqual(["↑", "↓"]);
    expect(rowFocusRow.textContent).toContain("Shift+↑/↓ does nothing");
  },
  shiftCtrlCommandLeft = async function shiftCtrlCommandLeft(): Promise<void> {
    const user = setupTable(threeNotes);

    await clickRowAndExpectHash(user);
    await pressAndExpectHash(user, "{Enter}", "slideshow/1/preview/front");
    await pressHorizontalModifierPagers(user);
    await pressAliasPagers(user);

    // Modified vertical arrows do nothing in fit view.
    await pressKeysAndExpectHash(
      user,
      ["{Shift>}{ArrowDown}{/Shift}", "{Control>}{ArrowUp}{/Control}"],
      "slideshow/1/preview/back",
    );
  },
  modifiedArrowsPanZoomed =
    async function modifiedArrowsPanZoomed(): Promise<void> {
      stubImageDecodeForTest();

      const user = userEvent.setup(),
        image = await openZoomedPreviewImage(user);

      expect(image.style.transform).toBe("translate(0px, 0px)");

      await panZoomedImageThroughModifiers(user, image);
      await panImageWithInertAlt(user, image);
    },
  shortcutHelpListsNew = async function shortcutHelpListsNew(): Promise<void> {
    const user = setupTable(threeNotes),
      dialog = await openShortcutDialog(user);
    expectShortcutAliases(dialog);
  },
  shortcutHelpNotesShift =
    async function shortcutHelpNotesShift(): Promise<void> {
      const user = setupTable(threeNotes),
        dialog = await openShortcutDialog(user),
        rowFocusRow = shortcutRow(
          dialog,
          /^Move focus between rows \(↑ from the first row/,
          "row focus shortcut",
        );
      expectRowFocusShortcutKeys(rowFocusRow);
    },
  registerArrowModifiersHA = function registerArrowModifiersHA(): void {
    test("shift/ctrl/cmd + Left/Right and h/l page images in fit view", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, shiftCtrlCommandLeft);
    });

    test("modified arrows pan the zoomed image while alt stays inert", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, modifiedArrowsPanZoomed);
    });

    test("the shortcut help lists the new modifiers and aliases", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, shortcutHelpListsNew);
    });
  },
  registerArrowModifiersHB = function registerArrowModifiersHB(): void {
    test("the shortcut help notes shift+Up/Down is inert without advertising it", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, shortcutHelpNotesShift);
    });
  };

describe("arrow modifiers and h/j/k/l aliases", () => {
  registerArrowModifiersHA();
  registerArrowModifiersHB();
});
