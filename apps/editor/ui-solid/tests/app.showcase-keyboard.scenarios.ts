/* oxlint-disable eslint/sort-imports -- The app showcase-keyboard scenarios suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "./support/solid-act";
import { fireEvent, screen } from "./support/solid-testing-library";
import { expect } from "vitest";
import runWithSetupModule from "./support/run-with-setup";
import showcaseKeyboardInteractions from "./app.showcase-keyboard.interactions";
import showcaseKeyboardSupport from "./app.showcase-keyboard.support";

const { SHOWCASE_ROUTES, PAGE_DOWN_CARD_INDEX, renderAt, setupTest } =
    showcaseKeyboardSupport,
  { firstContentCards, setupManyNotesView } = showcaseKeyboardInteractions,
  pressKey = function pressKey(key: string): void {
    fireEvent.keyDown(document.body, { key });
  },
  arrowKeysWalkGrid = async function arrowKeysWalkGrid(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const { note, sub } = await firstContentCards();

      pressKey("ArrowDown");

      expect(note).toHaveFocus();

      pressKey("ArrowDown");

      expect(sub).toHaveFocus();

      pressKey("ArrowUp");

      expect(note).toHaveFocus();
    });
  },
  hjklKeysMoveFocus = async function hjklKeysMoveFocus(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const { note, sub } = await firstContentCards();

      pressKey("j");

      expect(note).toHaveFocus();

      pressKey("l");

      expect(sub).toHaveFocus();

      pressKey("k");

      expect(note).toHaveFocus();
    });
  },
  homeAndEndMoveFocus = async function homeAndEndMoveFocus(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      const { note } = await firstContentCards();

      pressKey("End");

      expect(
        screen.getByRole("button", { name: "New category" }),
      ).toHaveFocus();

      pressKey("Home");

      expect(note).toHaveFocus();
    });
  },
  pageKeysMoveByScreen = async function pageKeysMoveByScreen(): Promise<void> {
    await runWithSetupModule(setupTest, async () => {
      const cards = await setupManyNotesView();

      act(() => {
        cards[0].focus();
      });
      pressKey("PageDown");

      expect(cards[PAGE_DOWN_CARD_INDEX]).toHaveFocus();

      pressKey("PageUp");

      expect(cards[0]).toHaveFocus();
    });
  },
  scenarioCases = [
    {
      scenario: arrowKeysWalkGrid,
      title: "the arrow keys walk the cards in grid order",
    },
    {
      scenario: hjklKeysMoveFocus,
      title: "h/j/k/l move the focus like the arrow keys",
    },
    {
      scenario: homeAndEndMoveFocus,
      title: "the Home and End keys focus the first card and the last add tile",
    },
    {
      scenario: pageKeysMoveByScreen,
      title: "page down and page up move by a screen of rows",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
