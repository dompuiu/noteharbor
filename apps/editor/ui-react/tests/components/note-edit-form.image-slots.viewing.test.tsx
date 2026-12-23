import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import apiModule from "../../src/lib/api";
import imageSlotsSupport from "./note-edit-form.image-slots.support";
import runWithSetupModule from "../support/run-with-setup";
import stubImageDecode from "../support/image-decode";
import testWindow from "../support/window";
import userEvent from "@testing-library/user-event";

const { getNote, updateNote } = apiModule,
  {
    assertImagePopoverClosesOnEscape,
    notePayload,
    noteWithFullScans,
    openFrontFullImage,
    renderForm,
    renderFullScanForm,
    setupTest,
  } = imageSlotsSupport;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock(
  "../../src/lib/collections",
  (): {
    default: {
      useCollections: () => { collections: { id: number; name: string }[] };
    };
  } => {
    const returnValue = {
      default: {
        useCollections: (): {
          collections: { id: number; name: string }[];
        } => ({ collections: [{ id: 1, name: "Test" }] }),
      },
    };
    return returnValue;
  },
);

describe("note editor image viewing", () => {
  test("offers View only for a full scan that is there", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getNote).mockResolvedValue({
        note: noteWithFullScans(["front"]),
      });
      await renderForm();

      expect(
        screen.getByRole("button", { name: "View Front full image" }),
      ).toBeInTheDocument();
      // No back scan, and a thumbnail has no detail to inspect on its own.
      expect(
        screen.queryByRole("button", { name: "View Back full image" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "View Front thumbnail image" }),
      ).not.toBeInTheDocument();
    });
  });

  test("opens the Image popover on the scan and returns focus on close", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      await renderFullScanForm(["front"]);

      await assertImagePopoverClosesOnEscape(user);
    });
  });

  test("pages between the two full scans and switches side", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(getNote).mockResolvedValue({
        note: noteWithFullScans(["front", "back"]),
      });
      await renderForm();

      await user.click(
        screen.getByRole("button", { name: "View Front full image" }),
      );

      expect(
        screen.getByText("FIRSTNOTE, Test, Front, image 1 of 2"),
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Show next image" }));

      expect(
        screen.getByText("FIRSTNOTE, Test, Back, image 2 of 2"),
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Front" }));

      expect(
        screen.getByText("FIRSTNOTE, Test, Front, image 1 of 2"),
      ).toBeInTheDocument();
    });
  });

  test("a back-only note names its one page and leaves Front inert", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(getNote).mockResolvedValue({
        note: noteWithFullScans(["back"]),
      });
      await renderForm();

      await user.click(
        screen.getByRole("button", { name: "View Back full image" }),
      );

      expect(
        screen.getByText("FIRSTNOTE, Test, Back, image 1 of 1"),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Front" })).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      expect(
        screen.getByRole("button", { name: "Show next image" }),
      ).toBeDisabled();
    });
  });

  test("a pending upload opens as the note's back scan", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      await renderForm();

      fireEvent.drop(
        screen.getByRole("button", { name: "Choose or drop Back full image" }),
        {
          dataTransfer: {
            files: [new File(["bytes"], "back.jpg", { type: "image/jpeg" })],
          },
        },
      );

      await user.click(
        screen.getByRole("button", { name: "View Back full image" }),
      );

      expect(
        screen.getByRole("dialog", { name: "FIRSTNOTE" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText("FIRSTNOTE, Test, Back, image 1 of 1"),
      ).toBeInTheDocument();
    });
  });

  test("the popover paints the stored full scan", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(getNote).mockResolvedValue({
        note: noteWithFullScans(["front"]),
      });
      // `jsdom` never decodes an image, and the popover only paints a source it
      // Has decoded, so stand in for the decode.
      {
        const restoreDecode = stubImageDecode();

        try {
          await renderForm();
          await user.click(
            screen.getByRole("button", { name: "View Front full image" }),
          );

          await waitFor(() => {
            expect(
              document
                .querySelector(".image-popover-full")
                ?.getAttribute("src"),
            ).toMatch(/^\/images\/front\.jpg/);
          });
        } finally {
          restoreDecode();
        }
      }
    });
  });

  test("the editor's note walk stays still while the popover is open", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        onNavigateNext = vi.fn<() => void>();
      vi.mocked(getNote).mockResolvedValue({
        note: noteWithFullScans(["front"]),
      });
      await renderForm({ nextNoteId: 2, onNavigateNext });

      await user.click(
        screen.getByRole("button", { name: "View Front full image" }),
      );

      // The press is swallowed, so the desktop WebView cannot read it as
      // History navigation behind the scan.
      expect(
        fireEvent.keyDown(testWindow, { altKey: true, key: "ArrowRight" }),
      ).toBe(false);
      expect(onNavigateNext).not.toHaveBeenCalled();

      fireEvent.keyDown(testWindow, { key: "Escape" });

      expect(
        fireEvent.keyDown(testWindow, { altKey: true, key: "ArrowRight" }),
      ).toBe(false);
      expect(onNavigateNext).toHaveBeenCalledTimes(1);
    });
  });

  test("the editor's save shortcut waits while the popover is open", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      vi.mocked(updateNote).mockResolvedValue({ note: notePayload() });
      await renderFullScanForm(["front"]);

      await openFrontFullImage(user);
      fireEvent.keyDown(testWindow, { ctrlKey: true, key: "s" });

      expect(updateNote).not.toHaveBeenCalled();

      fireEvent.keyDown(testWindow, { key: "Escape" });
      fireEvent.keyDown(testWindow, { ctrlKey: true, key: "s" });
      await waitFor(() => {
        expect(updateNote).toHaveBeenCalledTimes(1);
      });
    });
  });
});
