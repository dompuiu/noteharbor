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
    shortcutsSupportModule;

describe("arrow modifiers and h/j/k/l aliases", () => {
  test("shift/ctrl/cmd + Left/Right and h/l page images in fit view", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = setupTable(threeNotes);

      await clickRowAndExpectHash(user);
      await pressAndExpectHash(user, "{Enter}", "slideshow/1/preview/front");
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
      await pressAndExpectHash(user, "l", "slideshow/2/preview/front");
      await pressAndExpectHash(user, "h", "slideshow/1/preview/back");

      // Modified vertical arrows do nothing in fit view.
      await pressKeysAndExpectHash(
        user,
        ["{Shift>}{ArrowDown}{/Shift}", "{Control>}{ArrowUp}{/Control}"],
        "slideshow/1/preview/back",
      );
    });
  });

  test("modified arrows pan the zoomed image while alt stays inert", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      stubImageDecodeForTest();

      const user = userEvent.setup(),
        image = await openZoomedPreviewImage(user);

      expect(image.style.transform).toBe("translate(0px, 0px)");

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

      await panImageWithKeys(user, image, [
        ["{Shift>}k{/Shift}", "translate(-25px, 0px)"],
        // Alt+arrow is inert even while the image is pannable.
        ["{Alt>}{ArrowRight}{/Alt}", "translate(-25px, 0px)"],
      ]);
    });
  });

  test("the shortcut help lists the new modifiers and aliases", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = setupTable(threeNotes);

      await user.keyboard("?");

      {
        const dialog = await screen.findByRole("dialog", {
          name: "Keyboard shortcuts",
        });

        // The column-pan row gains the h/l aliases.
        expect(
          keysOfShortcutRow(
            dialog,
            "Pan the columns to reveal ones hidden by a narrow window",
          ),
        ).toStrictEqual(["←", "→", "h", "l"]);

        expectShortcutRows(dialog, [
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
        ]);
      }
    });
  });

  test("the shortcut help notes shift+Up/Down is inert without advertising it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = setupTable(threeNotes);

      await user.keyboard("?");

      {
        const dialog = await screen.findByRole("dialog", {
            name: "Keyboard shortcuts",
          }),
          rowFocusRow = shortcutRow(
            dialog,
            /^Move focus between rows \(↑ from the first row/,
            "row focus shortcut",
          );

        // The row advertises only the plain keys, and says Shift does nothing.
        expect(
          Array.from(
            rowFocusRow.querySelectorAll("kbd"),
            (key: LockedElement) => key.textContent,
          ),
        ).toStrictEqual(["↑", "↓"]);
        expect(rowFocusRow.textContent).toContain("Shift+↑/↓ does nothing");
      }
    });
  });
});
