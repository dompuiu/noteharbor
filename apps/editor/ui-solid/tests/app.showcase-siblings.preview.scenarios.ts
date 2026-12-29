/* oxlint-disable eslint/sort-imports -- The app showcase-siblings preview scenarios suite mirrors the React scenarios and shares their fixtures and assertions. */
import act from "./support/solid-act";
import {
  fireEvent,
  screen,
  waitFor,
  within,
} from "./support/solid-testing-library";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { expect } from "vitest";
import runWithSetupModule from "./support/run-with-setup";
import siblingSupport from "./app.showcase-siblings.support";
import siblingTraySupport from "./app.showcase-siblings.tray-support";

const { requireElement, setupTest } = siblingSupport,
  {
    advanceAndRetreatSiblingPreview,
    cardButton,
    chip,
    expectPreviewAnnouncer,
    jumpSiblingPreviewToBackImage,
    openShowcase,
    openTray,
    pressEscapeAndExpectChipFocus,
    pressTabAndExpectFocus,
    waitForFirstSiblingFocus,
  } = siblingTraySupport,
  expectPinnedPhotoPreview = async function expectPinnedPhotoPreview(
    user: UserEvent,
    currentPhoto: LockedHTMLElement,
  ): Promise<void> {
    await user.keyboard("{Enter}");

    await expect(
      screen.findByRole("group", { name: "Image side" }),
    ).resolves.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Close preview" }));

    await waitFor(() => {
      expect(currentPhoto).toHaveFocus();
    });
  },
  expectSiblingPopoverOpen =
    async function expectSiblingPopoverOpen(): Promise<void> {
      await expect(
        screen.findByRole("dialog", { name: "2 lei, Pick 23b, 1919" }),
      ).resolves.toBeInTheDocument();
      // The tray spans collections, so the popover names the sibling's own.
      expect(
        screen
          .getByRole("dialog", { name: "2 lei, Pick 23b, 1919" })
          .querySelector(".image-popover-collection-name"),
      ).toHaveTextContent("Beta");
    },
  closePreviewAndExpectFocus = async function closePreviewAndExpectFocus(
    user: UserEvent,
    photo: LockedHTMLElement,
  ): Promise<void> {
    await user.click(screen.getByRole("button", { name: "Close preview" }));

    await waitFor(() => {
      expect(photo).toHaveFocus();
    });
  },
  pressTabToButton = async function pressTabToButton(
    user: UserEvent,
    name: string,
  ): Promise<void> {
    await pressTabAndExpectFocus(user, screen.getByRole("button", { name }));
  },
  pressTabsThroughCardControls = async function pressTabsThroughCardControls(
    user: UserEvent,
  ): Promise<void> {
    await pressTabToButton(user, "Actions for 1 leu Pick 22a 1917");
    await pressTabToButton(user, "Show back");
    await pressTabAndExpectFocus(user, chip());
    await pressTabToButton(
      user,
      "Pick 22a · 1917 · 1 leu is owned. Mark as not owned",
    );
  },
  cancelTrayAndExpectChipFocus = async function cancelTrayAndExpectChipFocus(
    user: UserEvent,
  ): Promise<void> {
    await user.click(chip());
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Cancel",
      }),
    );
    await waitFor(() => {
      expect(chip()).toHaveFocus();
    });
  },
  clickBackdropAndExpectChipFocus =
    async function clickBackdropAndExpectChipFocus(
      user: UserEvent,
    ): Promise<void> {
      await user.click(chip());
      fireEvent.click(
        requireElement(document.querySelector(".showcase-tray-backdrop")),
      );
      await waitFor(() => {
        expect(chip()).toHaveFocus();
      });
    },
  enterPinnedNotePreview =
    async function enterPinnedNotePreview(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray(),
          currentPhoto = within(tray).getByRole("button", {
            name: "View images of the current note",
          });

        await waitForFirstSiblingFocus(tray);
        await user.keyboard("{ArrowLeft}");

        expect(currentPhoto).toHaveFocus();

        await expectPinnedPhotoPreview(user, currentPhoto);
      });
    },
  siblingPhotoOpensPopover =
    async function siblingPhotoOpensPopover(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray(),
          photo = within(tray).getByRole("button", {
            name: "View images of Pick 23b · 1919 · 2 lei",
          });

        await user.click(photo);
        await expectSiblingPopoverOpen();
        await closePreviewAndExpectFocus(user, photo);
      });
    },
  siblingPreviewStepsSides =
    async function siblingPreviewStepsSides(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray(),
          photo = within(tray).getByRole("button", {
            name: "View images of Pick 23b · 1919 · 2 lei",
          });

        await user.click(photo);
        await screen.findByRole("dialog", { name: "2 lei, Pick 23b, 1919" });
        await advanceAndRetreatSiblingPreview(user);
        await jumpSiblingPreviewToBackImage(user);

        expectPreviewAnnouncer("Front");
      });
    },
  tabVisitsCardControls =
    async function tabVisitsCardControls(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        await openShowcase();
        const user = userEvent.setup(),
          card = cardButton();

        act(() => {
          card.focus();
        });
        await pressTabsThroughCardControls(user);
      });
    },
  escapeCancelBackdropCloseTray =
    async function escapeCancelBackdropCloseTray(): Promise<void> {
      await runWithSetupModule(setupTest, async () => {
        const { tray, user } = await openTray();

        await pressEscapeAndExpectChipFocus(user);
        await cancelTrayAndExpectChipFocus(user);
        await clickBackdropAndExpectChipFocus(user);

        expect(tray).not.toBeInTheDocument();
      });
    },
  scenarioCases = [
    {
      scenario: enterPinnedNotePreview,
      title:
        "enter on the pinned note opens its preview and returns focus to it",
    },
    {
      scenario: siblingPhotoOpensPopover,
      title:
        "a sibling photo opens the image popover and returns focus on close",
    },
    {
      scenario: siblingPreviewStepsSides,
      title:
        "a sibling preview steps, switches sides, and jumps across the sibling images",
    },
    {
      scenario: tabVisitsCardControls,
      title:
        "tab visits Item actions, then Show back, then the chip and ownership",
    },
    {
      scenario: escapeCancelBackdropCloseTray,
      title:
        "esc, Cancel, and the backdrop close the tray and return focus to the chip",
    },
  ],
  scenarios = { scenarioCases };

export default scenarios;
