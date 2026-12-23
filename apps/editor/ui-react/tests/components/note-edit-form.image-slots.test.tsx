import { MemoryRouter, Route, Routes } from "react-router-dom";
import { type Mock, describe, expect, test, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NoteEditForm from "../../src/components/note-edit-form";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import stubImageDecode from "../support/image-decode";
import testWindow from "../support/window";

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

interface ClickRecorder {
  readonly mockClear: () => void;
}

const { getNote, getNotes, getTags, updateNote } = apiModule,
  { makeImage, makeNote } = fixturesModule,
  SLOT_LABELS = [
    "Front full",
    "Back full",
    "Front thumbnail",
    "Back thumbnail",
  ],
  notePayload = function notePayload(
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({ denomination: "FIRSTNOTE", id: 1, ...overrides });
  },
  NoteEditorRoute = function NoteEditorRoute({
    formProps,
  }: {
    readonly formProps: Readonly<Partial<Parameters<typeof NoteEditForm>[0]>>;
  }): JSX.Element {
    return (
      <Routes>
        <Route
          element={
            <NoteEditForm noteId={1} selectedCollectionId={1} {...formProps} />
          }
          path="/catalog/notes/:id"
        />
      </Routes>
    );
  },
  renderForm = async function renderForm(
    properties: Readonly<Partial<Parameters<typeof NoteEditForm>[0]>> = {},
  ): Promise<void> {
    render(
      <MemoryRouter initialEntries={["/catalog/notes/1"]}>
        <NoteEditorRoute formProps={properties} />
      </MemoryRouter>,
    );

    const denomination = await screen.findByLabelText("Denomination");
    // The editor focuses the first field in an effect after the form mounts.
    // Wait for that to settle so it cannot steal focus from a control a test
    // Focuses next.
    await waitFor(() => {
      expect(denomination).toHaveFocus();
    });
  },
  mockFrontFullImage = function mockFrontFullImage(): void {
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
  },
  renderFormWithFrontFullImage =
    async function renderFormWithFrontFullImage(): Promise<void> {
      mockFrontFullImage();
      await renderForm();
    },
  mockImageClick = function mockImageClick(): Mock<() => void> {
    return vi
      .spyOn(HTMLInputElement.prototype, "click")
      .mockImplementation(() => {});
  },
  assertStoredFrontFullImage = function assertStoredFrontFullImage(): void {
    expect(
      screen.getByRole("img", { name: "Front full image preview" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Uploaded")).toBeInTheDocument();
  },
  deleteFrontFullImageFromMenu = async function deleteFrontFullImageFromMenu(
    user: UserEvent,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: "Front full image actions" }),
    );
    await user.click(
      screen.getByRole("menuitem", { name: "Delete Front full image" }),
    );
  },
  assertFrontImageMarkedForDeletion =
    function assertFrontImageMarkedForDeletion(): void {
      expect(
        screen.queryByRole("img", { name: "Front full image preview" }),
      ).not.toBeInTheDocument();
      expect(screen.getByText("Image will be removed")).toBeInTheDocument();
      expect(screen.getByText("Will delete")).toBeInTheDocument();
    },
  undoFrontFullImageDelete = async function undoFrontFullImageDelete(
    user: UserEvent,
  ): Promise<void> {
    await user.click(
      screen.getByRole("button", { name: "Front full image actions" }),
    );
    await user.click(
      screen.getByRole("menuitem", {
        name: "Undo delete of Front full image",
      }),
    );
  },
  assertEnterAndSpaceOpenPicker = async function assertEnterAndSpaceOpenPicker(
    user: UserEvent,
    click: ClickRecorder,
  ): Promise<void> {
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

    expect(click).toHaveBeenCalledTimes(1);
  },
  expectDropzoneArmedForPaste = function expectDropzoneArmedForPaste(
    dropzone: LockedHTMLElement,
    click: ClickRecorder,
  ): void {
    expect(click).not.toHaveBeenCalled();
    expect(dropzone).toHaveFocus();
    expect(dropzone).toHaveClass("image-dropzone--active");
    expect(
      screen.getByText(
        "Press Ctrl/Cmd+V to paste, or click again to choose a file",
      ),
    ).toBeInTheDocument();
  },
  assertDropzoneSelectionAndPaste =
    async function assertDropzoneSelectionAndPaste(
      user: UserEvent,
      click: ClickRecorder,
    ): Promise<void> {
      const dropzone = screen.getByRole("button", {
        name: "Choose or drop Front full image",
      });
      await user.click(dropzone);

      expectDropzoneArmedForPaste(dropzone, click);

      fireEvent.paste(dropzone, {
        clipboardData: {
          items: [
            {
              getAsFile: (): File =>
                new File(["bytes"], "front.jpg", { type: "image/jpeg" }),
              type: "image/jpeg",
            },
          ],
        },
      });

      await expect(
        screen.findByText("New image ready"),
      ).resolves.toBeInTheDocument();

      await user.click(dropzone);

      expect(click).toHaveBeenCalledTimes(1);
    },
  assertSecondSlotSelectsWithoutPicker =
    async function assertSecondSlotSelectsWithoutPicker(
      user: UserEvent,
      click: ClickRecorder,
    ): Promise<void> {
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
      expect(click).not.toHaveBeenCalled();
    },
  assertDragOverDoesNotArmClick = async function assertDragOverDoesNotArmClick(
    user: UserEvent,
    click: ClickRecorder,
  ): Promise<void> {
    const dropzone = screen.getByRole("button", {
      name: "Choose or drop Front full image",
    });
    fireEvent.dragOver(dropzone);

    expect(dropzone).toHaveClass("image-dropzone--active");

    await user.click(dropzone);

    expect(click).not.toHaveBeenCalled();
    expect(dropzone).toHaveClass("image-dropzone--active");
  },
  assertLeavingDropzoneDropsSelection =
    async function assertLeavingDropzoneDropsSelection(
      user: UserEvent,
      click: ClickRecorder,
    ): Promise<void> {
      const dropzone = screen.getByRole("button", {
        name: "Choose or drop Front full image",
      });
      await user.click(dropzone);
      await user.click(screen.getByLabelText("Denomination"));

      expect(dropzone).not.toHaveClass("image-dropzone--active");
      expect(
        within(dropzone).getByText("Choose, drop, or paste an image"),
      ).toBeInTheDocument();

      await user.click(dropzone);

      expect(click).not.toHaveBeenCalled();
      expect(dropzone).toHaveClass("image-dropzone--active");
    },
  openFrontFullImage = async function openFrontFullImage(
    user: UserEvent,
  ): Promise<HTMLElement> {
    const trigger = screen.getByRole("button", {
      name: "View Front full image",
    });
    await user.click(trigger);
    return trigger;
  },
  assertFirstNoteImagePopover = function assertFirstNoteImagePopover(): void {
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
  },
  assertImagePopoverClosesOnEscape =
    async function assertImagePopoverClosesOnEscape(
      user: UserEvent,
    ): Promise<void> {
      const trigger = await openFrontFullImage(user);

      assertFirstNoteImagePopover();

      // The first Escape closes the preview (nothing is zoomed yet).
      fireEvent.keyDown(testWindow, { key: "Escape" });

      expect(
        screen.queryByRole("dialog", { name: "FIRSTNOTE" }),
      ).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    // Pending files get an object URL for the dropzone preview; `jsdom` has no
    // Implementation of either half of that pair.
    URL.createObjectURL = vi.fn(() => "blob:mock");
    URL.revokeObjectURL = vi.fn<(url: string) => void>();
    vi.mocked(getNote).mockResolvedValue({ note: notePayload() });
    vi.mocked(getNotes).mockResolvedValue({ notes: [] });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
  },
  registerSlotDropzoneTests = function registerSlotDropzoneTests(): void {
    test("a click on another slot selects it without opening its picker", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          click = mockImageClick();
        await renderForm();

        await assertSecondSlotSelectsWithoutPicker(user, click);

        click.mockRestore();
      });
    });

    test("dragging a file over a slot does not arm its next click", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          click = mockImageClick();
        await renderForm();

        await assertDragOverDoesNotArmClick(user, click);

        click.mockRestore();
      });
    });

    test("leaving a selected dropzone drops the selection", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          click = mockImageClick();
        await renderForm();

        await assertLeavingDropzoneDropsSelection(user, click);

        click.mockRestore();
      });
    });
  },
  registerSlotMenuTests = function registerSlotMenuTests(): void {
    test("keeps the four secondary actions behind a menu named for its slot", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        await renderFormWithFrontFullImage();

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
      });
    });

    test("the slot menu exposes its secondary actions with inactive ones disabled", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup();
        await renderFormWithFrontFullImage();

        await user.click(
          screen.getByRole("button", { name: "Front full image actions" }),
        );

        await expect(
          screen.findByRole("menuitem", {
            name: "Clear new file for Front full image",
          }),
        ).resolves.toBeDisabled();
        expect(
          screen.getByRole("menuitem", { name: "Delete Front full image" }),
        ).toBeEnabled();
        expect(
          screen.getByRole("menuitem", {
            name: "Undo delete of Front full image",
          }),
        ).toBeDisabled();
      });
    });
  },
  noteWithFullScans = function noteWithFullScans(
    images: readonly string[],
  ): DomainTypes.Note {
    return notePayload({
      images: images.map((type) => {
        const returnValue = makeImage({
          localPath: `/images/${type}.jpg`,
          type,
          variant: "full",
        });
        return returnValue;
      }),
    });
  };

describe("note editor image slots", () => {
  test("names the Note images group and gives each slot one dropzone action", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await renderForm();

      expect(
        screen.getByRole("group", { name: "Note images" }),
      ).toBeInTheDocument();

      for (const label of SLOT_LABELS) {
        expect(
          screen.getByRole("group", { name: `${label} image` }),
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: `Choose or drop ${label} image` }),
        ).toBeInTheDocument();
      }
    });
  });

  registerSlotMenuTests();

  test("deletes and undoes a stored image from the slot menu", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      await renderFormWithFrontFullImage();

      assertStoredFrontFullImage();
      await deleteFrontFullImageFromMenu(user);
      assertFrontImageMarkedForDeletion();

      await undoFrontFullImageDelete(user);

      expect(
        screen.getByRole("img", { name: "Front full image preview" }),
      ).toBeInTheDocument();
      expect(screen.queryByText("Will delete")).not.toBeInTheDocument();
    });
  });

  describe("dropzone click and picker", () => {
    test("the Enter key, Space, and a click on the already-selected dropzone open its file picker", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          click = mockImageClick();
        await renderForm();

        await assertEnterAndSpaceOpenPicker(user, click);

        click.mockRestore();
      });
    });

    test("a first click selects a dropzone for pasting and a second opens its file picker", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        const user = userEvent.setup(),
          click = mockImageClick();
        await renderForm();

        await assertDropzoneSelectionAndPaste(user, click);

        click.mockRestore();
      });
    });

    test("a first click selects a slot that already has a picture", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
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
    });
  });

  registerSlotDropzoneTests();

  test("a dropped file becomes the slot's pending image", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      await renderForm();

      fireEvent.drop(
        screen.getByRole("button", { name: "Choose or drop Back full image" }),
        {
          dataTransfer: {
            files: [new File(["bytes"], "back.jpg", { type: "image/jpeg" })],
          },
        },
      );

      await expect(
        screen.findByText("New image ready"),
      ).resolves.toBeInTheDocument();
    });
  });

  test("a pasted screenshot becomes the slot's pending image", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async (): Promise<void> => {
      await renderForm();

      fireEvent.paste(
        screen.getByRole("button", { name: "Choose or drop Front full image" }),
        {
          clipboardData: {
            items: [
              {
                getAsFile: (): File =>
                  new File(["bytes"], "front.jpg", { type: "image/jpeg" }),
                type: "image/jpeg",
              },
            ],
          },
        },
      );

      await expect(
        screen.findByText("New image ready"),
      ).resolves.toBeInTheDocument();
    });
  });

  test("the Generate thumbnail checkbox stays inline and toggles", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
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
});

describe("note editor image viewing", () => {
  const fullScansForMock = noteWithFullScans,
    mockNoteWithFullScans = function mockNoteWithFullScans(
      images: readonly string[],
    ): void {
      vi.mocked(getNote).mockResolvedValue({
        note: fullScansForMock(images),
      });
    },
    renderFullScanForm = async function renderFullScanForm(
      images: readonly string[],
    ): Promise<void> {
      mockNoteWithFullScans(images);
      await renderForm();
    };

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
