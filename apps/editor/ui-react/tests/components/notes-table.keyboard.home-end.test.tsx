import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import runWithSetupModule from "../support/run-with-setup";
import slideshowSupportModule from "./notes-table.keyboard.slideshow.support";
import tableSupportModule from "./notes-table.keyboard.table.support";
import testWindow from "../support/window";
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

const { currentHash, notePayload, rowWithText, setupTable, setupTest } =
    tableSupportModule,
  {
    expectPreviewPage,
    openImagePreview,
    openSlideshowOnFirstNote,
    slideshowHeading,
    startSlideshowOnFirstNote,
  } = slideshowSupportModule,
  ctrlRightPagesPreviewBack = async function ctrlRightPagesPreviewBack(
    user: ReturnType<typeof userEvent.setup>,
  ): Promise<void> {
    // Ctrl+Right pages the image preview in fit view, like Shift already did.
    await user.keyboard("{Control>}{ArrowRight}{/Control}");

    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/1/preview/back");
    });
  },
  endKeySlideshowLast = async function endKeySlideshowLast(): Promise<void> {
    const user = userEvent.setup();
    await openSlideshowOnFirstNote(user);

    await user.keyboard("{End}");

    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/3");
    });

    expect(slideshowHeading()).toHaveTextContent("CCCC");

    await user.keyboard("{Home}");

    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/1");
    });

    expect(slideshowHeading()).toHaveTextContent("AAAA");
  },
  endHomeKeysMove = async function endHomeKeysMove(): Promise<void> {
    const user = await startSlideshowOnFirstNote();

    await openImagePreview(user);
    await user.keyboard("{End}");

    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/3/preview/back");
    });

    expectPreviewPage("CCCC", "6 / 6");

    await user.keyboard("{Home}");

    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/1/preview/front");
    });

    expectPreviewPage("AAAA", "1 / 6");
  },
  ctrlArrowsPageFit = async function ctrlArrowsPageFit(): Promise<void> {
    const user = await startSlideshowOnFirstNote();

    await openImagePreview(user);
    await ctrlRightPagesPreviewBack(user);
    await user.keyboard("{End}");

    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/3/preview/back");
    });

    // Ctrl+Home does not jump back to the first page.
    await user.keyboard("{Control>}{Home}{/Control}");

    expect(currentHash()).toContain("slideshow/3/preview/back");
    expect(
      screen.getByRole("heading", { level: 2, name: "CCCC" }),
    ).toBeInTheDocument();
  },
  homeEndKeysChange = async function homeEndKeysChange(): Promise<void> {
    const user = setupTable([notePayload(1, "AAAA")]);

    await user.click(await rowWithText("AAAA"));

    await waitFor(() => {
      expect(currentHash()).toContain("slideshow/1");
    });

    await user.keyboard("{End}");
    await user.keyboard("{Home}");

    expect(currentHash()).toContain("slideshow/1");
  },
  homeEndKeysSuppress = async function homeEndKeysSuppress(): Promise<void> {
    const user = userEvent.setup();
    await openSlideshowOnFirstNote(user);

    // Already on the first note: Home is a no-op and left to the browser.
    expect(fireEvent.keyDown(testWindow, { key: "Home" })).toBe(true);

    // End moves the slideshow, so the browser default is suppressed.
    expect(fireEvent.keyDown(testWindow, { key: "End" })).toBe(false);
  },
  imagePreviewSuppressesBrowser =
    async function imagePreviewSuppressesBrowser(): Promise<void> {
      const user = userEvent.setup();
      await openSlideshowOnFirstNote(user);

      await user.keyboard("{Enter}");
      await waitFor(() => {
        expect(currentHash()).toContain("slideshow/1/preview/front");
      });

      // Already on the first page: Home is a no-op and left to the browser.
      expect(fireEvent.keyDown(testWindow, { key: "Home" })).toBe(true);

      // End moves the preview, so the browser default is suppressed.
      expect(fireEvent.keyDown(testWindow, { key: "End" })).toBe(false);
    },
  registerHomeEndKeysA = function registerHomeEndKeysA(): void {
    test("the End key moves the slideshow to the last note and Home back to the first", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, endKeySlideshowLast);
    });

    test("the End and Home keys move the image preview to the last and first page", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, endHomeKeysMove);
    });

    test("ctrl+arrows page in fit view while modified Home stays put", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, ctrlArrowsPageFit);
    });
  },
  registerHomeEndKeysB = function registerHomeEndKeysB(): void {
    test("the Home and End keys change nothing in a Collection with a single note", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, homeEndKeysChange);
    });

    test("the Home and End keys suppress the browser default only when they move the slideshow", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, homeEndKeysSuppress);
    });

    test("the image preview suppresses the browser default only when it moves", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, imagePreviewSuppressesBrowser);
    });
  };

describe("the Home and End keys in the slideshow and image preview", () => {
  registerHomeEndKeysA();
  registerHomeEndKeysB();
});
