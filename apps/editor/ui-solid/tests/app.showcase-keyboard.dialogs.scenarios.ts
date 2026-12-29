/* oxlint-disable eslint/sort-imports -- The app showcase-keyboard dialogs scenarios suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "./support/solid-act";
import { fireEvent, screen, within } from "./support/solid-testing-library";
import { expect } from "vitest";
import runWithSetupModule from "./support/run-with-setup";
import showcaseKeyboardInteractions from "./app.showcase-keyboard.interactions";
import showcaseKeyboardSupport from "./app.showcase-keyboard.support";
import userEvent from "@testing-library/user-event";

const { SHOWCASE_ROUTES, renderAt, setupTest } = showcaseKeyboardSupport,
  { firstContentCards, openSummerAddDialog } = showcaseKeyboardInteractions,
  focusElement = function focusElement(element: LockedHTMLElement): void {
    act(() => {
      element.focus();
    });
  },
  openSummerPicker = async function openSummerPicker(): Promise<HTMLElement> {
    renderAt(SHOWCASE_ROUTES.showcase(1));
    await screen.findByRole("button", { name: "Open grouping Sub" });

    const summer = screen.getByRole("region", { name: "Category Summer" });

    await userEvent.click(
      within(summer).getByRole("button", {
        name: "Add a note or placeholder",
      }),
    );
    return screen.findByRole("dialog", { name: "Add to “Summer”" });
  },
  openItemMenuByKeyboard = async function openItemMenuByKeyboard(
    trigger: LockedHTMLElement,
  ): Promise<HTMLElement> {
    focusElement(trigger);
    await userEvent.keyboard("{Enter}");
    return screen.findByRole("menu", { name: "Actions for Sub" });
  },
  keyOpensAddDialogAfterFocusedCard =
    async function keyOpensAddDialogAfterFocusedCard(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        const sub = await screen.findByRole("button", {
          name: "Open grouping Sub",
        });

        focusElement(sub);
        fireEvent.keyDown(document.body, { key: "a" });

        {
          const dialog = await screen.findByRole("dialog", {
            name: "Add to “Summer”",
          });

          expect(dialog).toHaveTextContent("after the chosen item");
        }
      });
    },
  openDialogDisablesCardShortcuts =
    async function openDialogDisablesCardShortcuts(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        const { note } = await firstContentCards();

        await openSummerAddDialog(note);
        fireEvent.keyDown(document.body, { key: "ArrowDown" });

        // Focus stayed in the dialog; the grid did not move.
        expect(note).not.toHaveFocus();
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });
    },
  slashFocusesPickerFilter =
    async function slashFocusesPickerFilter(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const dialog = await openSummerPicker(),
          done = within(dialog).getByRole("button", {
            name: "Close add dialog",
          });

        focusElement(done);
        fireEvent.keyDown(done, { key: "/" });

        expect(
          within(dialog).getByRole("searchbox", { name: "Filter Catalog" }),
        ).toHaveFocus();
      });
    },
  itemMenuKeyboardReturnsFocus =
    async function itemMenuKeyboardReturnsFocus(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        const trigger = await screen.findByRole("button", {
            name: "Actions for Sub",
          }),
          menu = await openItemMenuByKeyboard(trigger);

        expect(within(menu).getAllByRole("menuitem").length).toBeGreaterThan(0);

        await userEvent.keyboard("{Escape}");

        expect(trigger).toHaveFocus();
      });
    },
  scenarioCases = [
    {
      scenario: keyOpensAddDialogAfterFocusedCard,
      title: "a opens the merged add dialog after the focused card",
    },
    {
      scenario: openDialogDisablesCardShortcuts,
      title: "an open dialog disables the card shortcuts",
    },
    {
      scenario: slashFocusesPickerFilter,
      title: "/ focuses the picker's filter field inside the add dialog",
    },
    {
      scenario: itemMenuKeyboardReturnsFocus,
      title: "the item menu opens by keyboard and returns focus to its trigger",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
