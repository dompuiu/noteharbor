/* oxlint-disable eslint/sort-imports -- The app showcase-keyboard opening scenarios suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "./support/solid-act";
import {
  fireEvent,
  screen,
  waitFor,
  within,
} from "./support/solid-testing-library";
import { expect } from "vitest";
import runWithSetupModule from "./support/run-with-setup";
import showcaseKeyboardInteractions from "./app.showcase-keyboard.interactions";
import showcaseKeyboardSupport from "./app.showcase-keyboard.support";
import userEvent from "@testing-library/user-event";

const { SHOWCASE_ROUTES, renderAt, search, setupTest } =
    showcaseKeyboardSupport,
  {
    openDeepGrouping,
    openPreviewWithKey,
    openShowcaseNameAndPressDown,
    openShowcaseRename,
  } = showcaseKeyboardInteractions,
  focusElement = function focusElement(element: LockedHTMLElement): void {
    act(() => {
      element.focus();
    });
  },
  blurCard = function blurCard(card: LockedHTMLElement): void {
    act(() => {
      card.blur();
    });
  },
  openSubGrouping = async function openSubGrouping(): Promise<void> {
    await userEvent.click(
      await screen.findByRole("button", { name: "Open grouping Sub" }),
    );
  },
  clickBreadcrumb = async function clickBreadcrumb(
    name: string,
  ): Promise<void> {
    const breadcrumb = screen.getByRole("navigation", {
      name: "Showcase breadcrumb",
    });

    await userEvent.click(within(breadcrumb).getByText(name));
  },
  closePreview = async function closePreview(): Promise<void> {
    await userEvent.click(
      screen.getByRole("button", { name: "Close preview" }),
    );

    await waitFor(() => {
      expect(search()).toBe("");
    });
  },
  expectRenameCancelled = function expectRenameCancelled(): void {
    expect(screen.queryByLabelText("Showcase name")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "My showcase" }),
    ).toBeInTheDocument();
  },
  expectUnchangedNameCancelled = async function expectUnchangedNameCancelled(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Save" }));

    await expect(
      screen.findByRole("button", {
        name: "Rename showcase: My showcase",
      }),
    ).resolves.toBeInTheDocument();

    expectRenameCancelled();
  },
  enterOpensFocusedGrouping =
    async function enterOpensFocusedGrouping(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        const sub = await screen.findByRole("button", {
          name: "Open grouping Sub",
        });

        focusElement(sub);
        await userEvent.keyboard("{Enter}");

        await waitFor(() => {
          expect(search()).toBe("?node=20");
        });
      });
    },
  enterAndSpaceOpenNotePreview =
    async function enterAndSpaceOpenNotePreview(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        const card = await screen.findByRole("button", {
          name: "1917 · 1 leu",
        });

        await openPreviewWithKey(card, "{Enter}");

        await expect(
          screen.findByRole("button", { name: "Close preview" }),
        ).resolves.toBeInTheDocument();

        await closePreview();
        await openPreviewWithKey(card, " ");
        blurCard(card);
      });
    },
  escapeClearsFocusThenGoesUp =
    async function escapeClearsFocusThenGoesUp(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const deep = await openDeepGrouping();

        fireEvent.keyDown(document.body, { key: "Escape" });

        expect(deep).not.toHaveFocus();
        expect(search()).toBe("?node=20");

        fireEvent.keyDown(document.body, { key: "Escape" });

        await waitFor(() => {
          expect(search()).toBe("");
        });

        await expect(
          screen.findByRole("button", { name: "Open grouping Sub" }),
        ).resolves.toHaveFocus();
      });
    },
  breadcrumbRestoresFocus =
    async function breadcrumbRestoresFocus(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        await openSubGrouping();
        await screen.findByRole("button", { name: "1930 · 10 lei" });
        await clickBreadcrumb("My showcase");

        await waitFor(() => {
          expect(
            screen.getByRole("button", { name: "Open grouping Sub" }),
          ).toHaveFocus();
        });
      });
    },
  downArrowMovesToFirstCard =
    async function downArrowMovesToFirstCard(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        renderAt(SHOWCASE_ROUTES.showcase(1));

        {
          const first = await screen.findByRole("button", {
            name: "1917 · 1 leu",
          });

          await openShowcaseNameAndPressDown(user);

          expect(first).toHaveFocus();
        }
      });
    },
  escapeClearsRailFocusThenDownFocusesFirstCard =
    async function escapeClearsRailFocusThenDownFocusesFirstCard(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        {
          const first = await screen.findByRole("button", {
              name: "1917 · 1 leu",
            }),
            chip = screen.getByRole("button", { name: /^All \(/ });
          focusElement(chip);
          fireEvent.keyDown(chip, { key: "Escape" });

          expect(chip).not.toHaveFocus();

          fireEvent.keyDown(document.body, { key: "ArrowDown" });

          expect(first).toHaveFocus();
        }
      });
    },
  escapeClearsControlFocusThenDownFocusesFirstCard =
    async function escapeClearsControlFocusThenDownFocusesFirstCard(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        renderAt(SHOWCASE_ROUTES.showcase(1));
        {
          const first = await screen.findByRole("button", {
              name: "1917 · 1 leu",
            }),
            radio = screen.getByRole("radio", { name: "Large" });
          focusElement(radio);
          fireEvent.keyDown(radio, { key: "Escape" });

          expect(radio).not.toHaveFocus();

          fireEvent.keyDown(document.body, { key: "ArrowDown" });

          expect(first).toHaveFocus();
        }
      });
    },
  unchangedNameCancelsRename =
    async function unchangedNameCancelsRename(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();

        renderAt(SHOWCASE_ROUTES.showcase(1));

        {
          const field = await openShowcaseRename(user);

          expect(field).toHaveValue("My showcase");
        }

        await expectUnchangedNameCancelled(user);
      });
    },
  openingCases = [
    {
      scenario: enterOpensFocusedGrouping,
      title: "enter opens a focused grouping card",
    },
    {
      scenario: enterAndSpaceOpenNotePreview,
      title: "the Enter and Space keys open the preview on a note card",
    },
  ],
  escapeCases = [
    {
      scenario: escapeClearsFocusThenGoesUp,
      title: "escape clears the card focus, then goes up a level",
    },
    {
      scenario: breadcrumbRestoresFocus,
      title: "the breadcrumb restores focus to the card you left",
    },
  ],
  headerFocusCases = [
    {
      scenario: downArrowMovesToFirstCard,
      title: "down arrow in the showcase name moves focus to the first card",
    },
    {
      scenario: escapeClearsRailFocusThenDownFocusesFirstCard,
      title:
        "escape clears focus from a filter chip and down focuses the first card",
    },
    {
      scenario: escapeClearsControlFocusThenDownFocusesFirstCard,
      title:
        "escape clears focus from a photo size control and down focuses the first card",
    },
    {
      scenario: unchangedNameCancelsRename,
      title: "an unchanged name cancels without renaming the showcase",
    },
  ],
  scenarios = { escapeCases, headerFocusCases, openingCases };

export default scenarios;
