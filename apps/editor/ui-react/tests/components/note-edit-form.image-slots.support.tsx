import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import type { JSX } from "react";
import NoteEditForm from "../../src/components/note-edit-form";
import type { UserEvent } from "@testing-library/user-event";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import testWindow from "../support/window";

const { getNote, getNotes, getTags } = apiModule,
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
  },
  mockNoteWithFullScans = function mockNoteWithFullScans(
    images: readonly string[],
  ): void {
    vi.mocked(getNote).mockResolvedValue({
      note: noteWithFullScans(images),
    });
  },
  renderFullScanForm = async function renderFullScanForm(
    images: readonly string[],
  ): Promise<void> {
    mockNoteWithFullScans(images);
    await renderForm();
  },
  imageSlotsSupport = {
    SLOT_LABELS,
    assertFirstNoteImagePopover,
    assertFrontImageMarkedForDeletion,
    assertImagePopoverClosesOnEscape,
    assertStoredFrontFullImage,
    deleteFrontFullImageFromMenu,
    mockFrontFullImage,
    mockNoteWithFullScans,
    notePayload,
    noteWithFullScans,
    openFrontFullImage,
    renderForm,
    renderFormWithFrontFullImage,
    renderFullScanForm,
    setupTest,
    undoFrontFullImageDelete,
  };

export default imageSlotsSupport;
