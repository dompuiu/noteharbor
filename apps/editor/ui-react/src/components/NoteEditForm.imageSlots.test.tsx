import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { NoteEditForm } from "./NoteEditForm";
import userEvent from "@testing-library/user-event";

vi.mock("../lib/api", () => ({
  createNote: vi.fn(),
  getNote: vi.fn(),
  getNotes: vi.fn(),
  getTags: vi.fn(),
  moveNote: vi.fn(),
  reorderNotes: vi.fn(),
  scrapePreview: vi.fn(),
  updateNote: vi.fn(),
}));

vi.mock("../lib/collections", () => ({
  useCollections: () => ({ collections: [{ id: 1, name: "Test" }] }),
}));

import { getNote, getNotes, getTags, updateNote } from "../lib/api";
import { makeImage, makeNote } from "../test/fixtures";
import type { Note } from "../types/domain";
import { stubImageDecode } from "../test/imageDecode";

const SLOT_LABELS = [
    "Front full",
    "Back full",
    "Front thumbnail",
    "Back thumbnail",
  ],
  notePayload = function notePayload(overrides: Partial<Note> = {}): Note {
    return makeNote({ denomination: "FIRSTNOTE", id: 1, ...overrides });
  },
  renderForm = async function renderForm(props = {}) {
    render(
      <MemoryRouter initialEntries={["/catalog/notes/1"]}>
        <Routes>
          <Route
            path="/catalog/notes/:id"
            element={
              <NoteEditForm noteId={1} selectedCollectionId={1} {...props} />
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    const denomination = await screen.findByLabelText("Denomination");
    // The editor focuses the first field in an effect after the form mounts.
    // Wait for that to settle so it cannot steal focus from a control a test
    // Focuses next.
    await waitFor(() => expect(denomination).toHaveFocus());
  };

beforeEach(() => {
  vi.clearAllMocks();
  // Pending files get an object URL for the dropzone preview; `jsdom` has no
  // Implementation of either half of that pair.
  URL.createObjectURL = vi.fn(() => "blob:mock");
  URL.revokeObjectURL = vi.fn();
  vi.mocked(getNote).mockResolvedValue({ note: notePayload() });
  vi.mocked(getNotes).mockResolvedValue({ notes: [] });
  vi.mocked(getTags).mockResolvedValue({ tags: [] });
});

describe("Note editor image slots", () => {
  test("names the Note images group and gives each slot one dropzone action", async () => {
    expect.hasAssertions();

    await renderForm();

    expect(
      screen.getByRole("group", { name: "Note images" }),
    ).toBeInTheDocument();

    SLOT_LABELS.forEach((label) => {
      expect(
        screen.getByRole("group", { name: `${label} image` }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: `Choose or drop ${label} image` }),
      ).toBeInTheDocument();
    });
  });

  test("keeps the four secondary actions behind a menu named for its slot", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    vi.mocked(getNote).mockResolvedValue({
      note: notePayload({
        images: [
          makeImage({
            localPath: "/images/front.jpg",
            type: "front",
            variant: "full",
          }),
        ],
      }),
    });
    await renderForm();

    expect(
      screen.queryByRole("button", { name: "Delete image" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Choose file" }),
    ).not.toBeInTheDocument();
    // Empty slots have nothing to clear, delete, or undo, so they carry no
    // Menu at all; only the slot with a stored image does.
    expect(
      screen.getAllByRole("button", { name: / image actions$/ }),
    ).toHaveLength(1);

    await user.click(
      screen.getByRole("button", { name: "Front full image actions" }),
    );

    expect(
      await screen.findByRole("menuitem", {
        name: "Clear new file for Front full image",
      }),
    ).toBeDisabled();
    expect(
      screen.getByRole("menuitem", { name: "Delete Front full image" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("menuitem", { name: "Undo delete of Front full image" }),
    ).toBeDisabled();
  });

  test("deletes and undoes a stored image from the slot menu", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    vi.mocked(getNote).mockResolvedValue({
      note: notePayload({
        images: [
          makeImage({
            localPath: "/images/front.jpg",
            type: "front",
            variant: "full",
          }),
        ],
      }),
    });
    await renderForm();

    expect(
      screen.getByRole("img", { name: "Front full image preview" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Uploaded")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Front full image actions" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Delete Front full image" }),
    );

    expect(
      screen.queryByRole("img", { name: "Front full image preview" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Image will be removed")).toBeInTheDocument();
    expect(screen.getByText("Will delete")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Front full image actions" }),
    );
    await user.click(
      screen.getByRole("menuitem", {
        name: "Undo delete of Front full image",
      }),
    );

    expect(
      screen.getByRole("img", { name: "Front full image preview" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Will delete")).not.toBeInTheDocument();
  });

  test("Enter, Space, and a click on the already-selected dropzone open its file picker", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      click = vi
        .spyOn(HTMLInputElement.prototype, "click")
        .mockImplementation(() => {});
    await renderForm();

    {
      const dropzone = screen.getByRole("button", {
        name: "Choose or drop Back thumbnail image",
      });
      dropzone.focus();
      await user.keyboard("{Enter}");

      expect(click).toHaveBeenCalledTimes(1);

      click.mockClear();
      await user.keyboard(" ");

      expect(click).toHaveBeenCalledTimes(1);

      click.mockClear();
      await user.click(dropzone);
    }

    expect(click).toHaveBeenCalledTimes(1);

    click.mockRestore();
  });

  test("a first click selects a dropzone for pasting and a second opens its file picker", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      click = vi
        .spyOn(HTMLInputElement.prototype, "click")
        .mockImplementation(() => {});
    await renderForm();

    {
      const dropzone = screen.getByRole("button", {
        name: "Choose or drop Front full image",
      });

      await user.click(dropzone);

      expect(click).not.toHaveBeenCalled();
      expect(dropzone).toHaveFocus();
      expect(dropzone).toHaveClass("image-dropzone--active");
      expect(
        screen.getByText(
          "Press Ctrl/Cmd+V to paste, or click again to choose a file",
        ),
      ).toBeInTheDocument();

      // The selected card takes a pasted screenshot before any picker opens.
      fireEvent.paste(dropzone, {
        clipboardData: {
          items: [
            {
              getAsFile: () =>
                new File(["bytes"], "front.jpg", { type: "image/jpeg" }),
              type: "image/jpeg",
            },
          ],
        },
      });

      expect(await screen.findByText("New image ready")).toBeInTheDocument();

      await user.click(dropzone);
    }

    expect(click).toHaveBeenCalledTimes(1);

    click.mockRestore();
  });

  test("a first click selects a slot that already has a picture", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    vi.mocked(getNote).mockResolvedValue({
      note: notePayload({
        images: [
          makeImage({
            localPath: "/images/front.jpg",
            type: "front",
            variant: "full",
          }),
        ],
      }),
    });
    await renderForm();

    {
      const dropzone = screen.getByRole("button", {
        name: "Choose or drop Front full image",
      });
      await user.click(dropzone);

      // The solid selected edge is the only feedback a filled slot can show.
      expect(dropzone).toHaveClass("image-dropzone--active");
      expect(dropzone).toHaveFocus();
    }
  });

  test("a click on another slot selects it without opening its picker", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      click = vi
        .spyOn(HTMLInputElement.prototype, "click")
        .mockImplementation(() => {});
    await renderForm();

    {
      const front = screen.getByRole("button", {
          name: "Choose or drop Front full image",
        }),
        back = screen.getByRole("button", {
          name: "Choose or drop Back full image",
        });

      await user.click(front);
      await user.click(back);

      expect(front).not.toHaveClass("image-dropzone--active");
      expect(back).toHaveClass("image-dropzone--active");
    }

    expect(click).not.toHaveBeenCalled();

    click.mockRestore();
  });

  test("dragging a file over a slot does not arm its next click", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      click = vi
        .spyOn(HTMLInputElement.prototype, "click")
        .mockImplementation(() => {});
    await renderForm();

    {
      const dropzone = screen.getByRole("button", {
        name: "Choose or drop Front full image",
      });

      fireEvent.dragOver(dropzone);

      expect(dropzone).toHaveClass("image-dropzone--active");

      await user.click(dropzone);

      expect(click).not.toHaveBeenCalled();
      expect(dropzone).toHaveClass("image-dropzone--active");
    }

    click.mockRestore();
  });

  test("leaving a selected dropzone drops the selection", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      click = vi
        .spyOn(HTMLInputElement.prototype, "click")
        .mockImplementation(() => {});
    await renderForm();

    {
      const dropzone = screen.getByRole("button", {
        name: "Choose or drop Front full image",
      });
      await user.click(dropzone);
      await user.click(screen.getByLabelText("Denomination"));

      expect(dropzone).not.toHaveClass("image-dropzone--active");
      expect(
        within(dropzone).getByText("Choose, drop, or paste an image"),
      ).toBeInTheDocument();

      // Back from elsewhere, the card is a fresh selection again.
      await user.click(dropzone);

      expect(click).not.toHaveBeenCalled();
      expect(dropzone).toHaveClass("image-dropzone--active");
    }

    click.mockRestore();
  });

  test("a dropped file becomes the slot's pending image", async () => {
    expect.hasAssertions();

    await renderForm();

    fireEvent.drop(
      screen.getByRole("button", { name: "Choose or drop Back full image" }),
      {
        dataTransfer: {
          files: [new File(["bytes"], "back.jpg", { type: "image/jpeg" })],
        },
      },
    );

    expect(await screen.findByText("New image ready")).toBeInTheDocument();
  });

  test("a pasted screenshot becomes the slot's pending image", async () => {
    expect.hasAssertions();

    await renderForm();

    fireEvent.paste(
      screen.getByRole("button", { name: "Choose or drop Front full image" }),
      {
        clipboardData: {
          items: [
            {
              getAsFile: () =>
                new File(["bytes"], "front.jpg", { type: "image/jpeg" }),
              type: "image/jpeg",
            },
          ],
        },
      },
    );

    expect(await screen.findByText("New image ready")).toBeInTheDocument();
  });

  test("the Generate thumbnail checkbox stays inline and toggles", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    vi.mocked(getNote).mockResolvedValue({
      note: notePayload({
        images: [
          makeImage({
            localPath: "/images/front.jpg",
            type: "front",
            variant: "full",
          }),
        ],
      }),
    });
    await renderForm();

    {
      const checkbox = screen.getByRole("checkbox", {
        name: "Generate thumbnail",
      });

      expect(checkbox).not.toBeChecked();

      await user.click(checkbox);

      expect(checkbox).toBeChecked();
    }
  });
});

describe("Note editor image viewing", () => {
  const noteWithFullScans = function noteWithFullScans(images: string[]): Note {
    return notePayload({
      images: images.map((type) =>
        makeImage({ localPath: `/images/${type}.jpg`, type, variant: "full" }),
      ),
    });
  };

  test("offers View only for a full scan that is there", async () => {
    expect.hasAssertions();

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

  test("opens the Image popover on the scan and returns focus on close", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    vi.mocked(getNote).mockResolvedValue({
      note: noteWithFullScans(["front"]),
    });
    await renderForm();

    {
      const trigger = screen.getByRole("button", {
        name: "View Front full image",
      });
      await user.click(trigger);

      {
        const dialog = screen.getByRole("dialog", { name: "FIRSTNOTE" });

        expect(
          within(dialog).getByRole("button", { name: "1:1" }),
        ).toBeInTheDocument();
        expect(
          within(dialog).getByText("FIRSTNOTE, Test, Front, image 1 of 1"),
        ).toBeInTheDocument();
        // The popover covers the editor's own collection caption, so it carries
        // The note's collection itself.
        expect(
          dialog.querySelector(".image-popover-collection-name"),
        ).toHaveTextContent("Test");
      }

      // The first Escape closes the preview (nothing is zoomed yet).
      fireEvent.keyDown(window, { key: "Escape" });

      expect(
        screen.queryByRole("dialog", { name: "FIRSTNOTE" }),
      ).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    }
  });

  test("pages between the two full scans and switches side", async () => {
    expect.hasAssertions();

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

  test("a back-only note names its one page and leaves Front inert", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    vi.mocked(getNote).mockResolvedValue({ note: noteWithFullScans(["back"]) });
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

  test("a pending upload opens as the note's back scan", async () => {
    expect.hasAssertions();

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

  test("the popover paints the stored full scan", async () => {
    expect.hasAssertions();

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
            document.querySelector(".image-popover-full")?.getAttribute("src"),
          ).toMatch(/^\/images\/front\.jpg/);
        });
      } finally {
        restoreDecode();
      }
    }
  });

  test("the editor's note walk stays still while the popover is open", async () => {
    expect.hasAssertions();

    const user = userEvent.setup(),
      onNavigateNext = vi.fn();
    vi.mocked(getNote).mockResolvedValue({
      note: noteWithFullScans(["front"]),
    });
    await renderForm({ nextNoteId: 2, onNavigateNext });

    await user.click(
      screen.getByRole("button", { name: "View Front full image" }),
    );

    // The press is swallowed, so the desktop WebView cannot read it as
    // History navigation behind the scan.
    expect(fireEvent.keyDown(window, { altKey: true, key: "ArrowRight" })).toBe(
      false,
    );
    expect(onNavigateNext).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "Escape" });

    expect(fireEvent.keyDown(window, { altKey: true, key: "ArrowRight" })).toBe(
      false,
    );
    expect(onNavigateNext).toHaveBeenCalledTimes(1);
  });

  test("the editor's save shortcut waits while the popover is open", async () => {
    expect.hasAssertions();

    const user = userEvent.setup();
    vi.mocked(getNote).mockResolvedValue({
      note: noteWithFullScans(["front"]),
    });
    vi.mocked(updateNote).mockResolvedValue({ note: notePayload() });
    await renderForm();

    await user.click(
      screen.getByRole("button", { name: "View Front full image" }),
    );
    fireEvent.keyDown(window, { ctrlKey: true, key: "s" });

    expect(updateNote).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.keyDown(window, { ctrlKey: true, key: "s" });
    await waitFor(() => expect(updateNote).toHaveBeenCalledTimes(1));
  });
});
