import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type { JSX } from "react";
import runWithSetupModule from "./support/run-with-setup";
import siblingSupport from "./app.showcase-siblings.support";
import siblingTraySupport from "./app.showcase-siblings.tray-support";
import userEvent from "@testing-library/user-event";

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
  } = siblingTraySupport;

vi.mock("../src/lib/api", () => {
  const returnValue = {
    default: {
      createCatalogEntry: vi.fn(),
      createCategory: vi.fn(),
      createCollection: vi.fn(),
      createShowcase: vi.fn(),
      createShowcaseNode: vi.fn(),
      deleteCategory: vi.fn(),
      deleteCollection: vi.fn(),
      deleteNode: vi.fn(),
      deleteShowcase: vi.fn(),
      duplicateNode: vi.fn(),
      getAllNotes: vi.fn(),
      getCategories: vi.fn(),
      getCollections: vi.fn(),
      getHealth: vi.fn(),
      getNoteSiblings: vi.fn(),
      getShowcaseTree: vi.fn(),
      getShowcases: vi.fn(),
      renameCategory: vi.fn(),
      renameCollection: vi.fn(),
      renameShowcase: vi.fn(),
      reorderCollections: vi.fn(),
      reorderNodes: vi.fn(),
      reorderShowcases: vi.fn(),
      replaceCatalogEntryWithNote: vi.fn(),
      updateCatalogEntry: vi.fn(),
      updateNode: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../src/components/notes-table", (): { default: () => JSX.Element } => {
  const returnValue = {
    default: (): JSX.Element => <div>Banknotes screen</div>,
  };
  return returnValue;
});

vi.mock(
  "../src/components/collection-screen",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Collection screen</div>,
    };
    return returnValue;
  },
);

vi.mock(
  "../src/components/import-screen",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Import and export screen</div>,
    };
    return returnValue;
  },
);

vi.mock(
  "../src/components/note-edit-form",
  (): { default: () => JSX.Element } => {
    const returnValue = {
      default: (): JSX.Element => <div>Note editor screen</div>,
    };
    return returnValue;
  },
);

describe("the compare tray", () => {
  test("enter on the pinned note opens its preview and returns focus to it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { tray, user } = await openTray(),
        currentPhoto = within(tray).getByRole("button", {
          name: "View images of the current note",
        });

      await waitForFirstSiblingFocus(tray);
      await user.keyboard("{ArrowLeft}");

      expect(currentPhoto).toHaveFocus();

      await user.keyboard("{Enter}");

      await expect(
        screen.findByRole("group", { name: "Image side" }),
      ).resolves.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Close preview" }));

      await waitFor(() => {
        expect(currentPhoto).toHaveFocus();
      });
    });
  });

  test("a sibling photo opens the image popover and returns focus on close", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { tray, user } = await openTray(),
        photo = within(tray).getByRole("button", {
          name: "View images of Pick 23b · 1919 · 2 lei",
        });

      await user.click(photo);

      await expect(
        screen.findByRole("dialog", { name: "2 lei, Pick 23b, 1919" }),
      ).resolves.toBeInTheDocument();
      // The tray spans collections, so the popover names the sibling's own.
      expect(
        screen
          .getByRole("dialog", { name: "2 lei, Pick 23b, 1919" })
          .querySelector(".image-popover-collection-name"),
      ).toHaveTextContent("Beta");

      await user.click(screen.getByRole("button", { name: "Close preview" }));

      await waitFor(() => {
        expect(photo).toHaveFocus();
      });
    });
  });

  test("a sibling preview steps, switches sides, and jumps across the sibling images", async () => {
    expect.hasAssertions();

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
  });

  test("tab visits Item actions, then Show back, then the chip and ownership", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await openShowcase();
      const user = userEvent.setup(),
        card = cardButton();

      act(() => {
        card.focus();
      });
      await pressTabAndExpectFocus(
        user,
        screen.getByRole("button", {
          name: "Actions for 1 leu Pick 22a 1917",
        }),
      );
      await pressTabAndExpectFocus(
        user,
        screen.getByRole("button", { name: "Show back" }),
      );
      await pressTabAndExpectFocus(user, chip());
      await pressTabAndExpectFocus(
        user,
        screen.getByRole("button", {
          name: "Pick 22a · 1917 · 1 leu is owned. Mark as not owned",
        }),
      );
    });
  });

  test("esc, Cancel, and the backdrop close the tray and return focus to the chip", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { tray, user } = await openTray();

      await pressEscapeAndExpectChipFocus(user);
      await user.click(chip());
      await user.click(
        within(screen.getByRole("dialog")).getByRole("button", {
          name: "Cancel",
        }),
      );
      await waitFor(() => {
        expect(chip()).toHaveFocus();
      });

      await user.click(chip());
      fireEvent.click(
        requireElement(document.querySelector(".showcase-tray-backdrop")),
      );
      await waitFor(() => {
        expect(chip()).toHaveFocus();
      });

      expect(tray).not.toBeInTheDocument();
    });
  });
});
