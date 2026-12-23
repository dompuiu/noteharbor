import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import slideshowSupportModule from "./notes-table.keyboard.slideshow.support";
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

const { currentHash, setupTest, threeNotes } = tableSupportModule,
  { openNestedImagePopover, openSlideshow, slideshowNotesWithImages } =
    slideshowSupportModule;

describe("the slideshow as a modal room", () => {
  test("is a named modal dialog, takes focus, and makes the table inert", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      {
        const dialog = await openSlideshow(user);

        expect(dialog).toHaveAttribute("aria-modal", "true");
        expect(document.querySelector(".screen-body")).toHaveAttribute("inert");

        await waitFor(() => {
          expect(dialog).toHaveFocus();
        });
      }
    });
  });

  test("tab stays inside the room and wraps at both ends", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        dialog = await openSlideshow(user);

      await user.tab({ shift: true });

      {
        const next = screen.getByRole("button", { name: /^Next note/ });

        expect(next).toHaveFocus();

        await user.tab();

        expect(dialog.contains(document.activeElement)).toBe(true);
        expect(document.activeElement).not.toBe(next);
      }
    });
  });

  test("space on a focused control activates it instead of scrolling on", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      await openSlideshow(user);

      {
        const next = screen.getByRole("button", { name: /^Next note/ });
        next.focus();
      }
      await user.keyboard(" ");

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/2");
      });

      expect(currentHash()).not.toContain("preview");
    });
  });

  test("enter on a focused control activates it instead of opening the preview", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      await openSlideshow(user);

      {
        const next = screen.getByRole("button", { name: /^Next note/ });
        next.focus();
      }
      await user.keyboard("{Enter}");

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/2");
      });

      expect(currentHash()).not.toContain("preview");
    });
  });

  test("arrow navigation still works while a control has focus", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      await openSlideshow(user);

      screen.getByRole("button", { name: /^Next note/ }).focus();
      await user.keyboard("{ArrowRight}");

      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/2");
      });
    });
  });

  test("the image popover is a nested dialog that returns focus to its thumbnail", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        room = await openSlideshow(user, slideshowNotesWithImages(threeNotes)),
        thumbnail = screen.getByRole("button", {
          name: "Enlarge front image",
        });

      await openNestedImagePopover(user, room, thumbnail);
      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(currentHash()).not.toContain("preview");
      });
      await waitFor(() => {
        expect(thumbnail).toHaveFocus();
      });
    });
  });

  test("announces the note number and denomination on each index change", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      {
        const dialog = await openSlideshow(user);
        {
          const firstAnnouncement =
            within(dialog).getByText("note 1 of 3, AAAA");

          expect(firstAnnouncement).toHaveAttribute("aria-live", "polite");
        }

        await user.keyboard("{ArrowRight}");

        await waitFor(() => {
          expect(
            within(dialog).getByText("note 2 of 3, BBBB"),
          ).toBeInTheDocument();
        });
      }
    });
  });
});
