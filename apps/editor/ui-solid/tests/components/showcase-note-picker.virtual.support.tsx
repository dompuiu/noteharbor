/* oxlint-disable unicorn-js/consistent-arrow-return-style -- The showcase-note-picker virtual support suite mirrors the React scenarios and shares their fixtures and assertions. */
import { expect, vi } from "vitest";
import { render, screen, within } from "../support/solid-testing-library";
import type { ComponentProps } from "solid-js";
import type DomainTypes from "../../src/types/domain";
import MemoryRouter from "../support/memory-router";
import ShowcaseNotePicker from "../../src/components/showcase-note-picker";
import fixturesModule from "../support/fixtures";
import noteFieldsModule from "../../src/lib/note-fields";
import userEvent from "@testing-library/user-event";
import virtualWindowModule from "./showcase-note-picker.virtual-window";

const {
    FIRST_LARGE_NOTE_ID,
    LARGE_LIST_SIZE,
    VISIBLE_ROW_COUNT,
    virtualWindow,
  } = virtualWindowModule,
  { makeCollection, makeImage, makeNote, makeShowcaseNode } = fixturesModule,
  { showcasePickerFields } = noteFieldsModule,
  note = function note(
    id: number,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      catalog_number: "22",
      denomination: `Note ${id}`,
      id,
      images: [
        makeImage({
          localPath: `/api/images/notes/${id}/front-thumbnail.jpg`,
          type: "front",
          variant: "thumbnail",
        }),
      ],
      issue_date: "1917",
      updated_at: `rev${id}`,
      ...overrides,
    });
  },
  collections = [makeCollection({ id: 1, name: "Kingdom" })],
  renderPicker = function renderPicker(
    properties: Readonly<
      Partial<ComponentProps<typeof ShowcaseNotePicker>>
    > = {},
  ): ReturnType<typeof render> {
    return render(() => (
      <MemoryRouter>
        <ShowcaseNotePicker
          collections={collections}
          node={makeShowcaseNode({ children: [], id: 10, name: "Group" })}
          onAdd={vi.fn()}
          onClose={(): void => undefined}
          {...properties}
        />
      </MemoryRouter>
    ));
  },
  largeNotes = function largeNotes(): readonly DomainTypes.Note[] {
    return Array.from({ length: LARGE_LIST_SIZE }, (_, index) =>
      note(FIRST_LARGE_NOTE_ID + index),
    );
  },
  noteWithFullImage = function noteWithFullImage(id: number): DomainTypes.Note {
    return note(id, {
      images: [
        makeImage({
          localPath: `/api/images/notes/${id}/front-thumbnail.jpg`,
          type: "front",
          variant: "thumbnail",
        }),
        makeImage({
          localPath: `/api/images/notes/${id}/front-full.jpg`,
          type: "front",
          variant: "full",
        }),
      ],
    });
  },
  renderAndOpenPicker = async function renderAndOpenPicker(
    properties: Readonly<
      Partial<ComponentProps<typeof ShowcaseNotePicker>>
    > = {},
  ): Promise<HTMLElement> {
    renderPicker(properties);

    return screen.findByRole("dialog", { name: "Add notes" });
  },
  requireHtmlElement = function requireHtmlElement(
    element: LockedElement | null | undefined,
  ): HTMLElement {
    if (!(element instanceof HTMLElement)) {
      throw new TypeError("expected HTMLElement");
    }

    return element;
  },
  selectFirstRowInPicker =
    async function selectFirstRowInPicker(): Promise<void> {
      renderPicker();

      const user = userEvent.setup(),
        dialog = await screen.findByRole("dialog", { name: "Add notes" }),
        first = within(dialog)
          .getAllByRole("checkbox")
          .find((box: LockedHTMLElement) => box.closest(".showcase-note-row"));

      await user.click(requireHtmlElement(first ?? undefined));

      expect(
        within(dialog).getByRole("button", { name: "Add selected (1)" }),
      ).toBeInTheDocument();
    },
  hoverThumbPreview = async function hoverThumbPreview(
    dialog: LockedHTMLElement,
  ): Promise<void> {
    const thumb = requireHtmlElement(
        dialog.querySelector(".showcase-note-row-thumb"),
      ),
      user = userEvent.setup();

    expect(thumb).not.toBeNull();

    await user.hover(thumb);

    expect(
      dialog.querySelector(":scope .showcase-thumb-preview img"),
    ).toHaveAttribute("src", "/api/images/notes/1/front-full.jpg?v=rev1");

    await user.unhover(thumb);
  },
  hoverFirstThumb = async function hoverFirstThumb(
    user: ReturnType<typeof userEvent.setup>,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    const thumbs = dialog.querySelectorAll(".showcase-note-row-thumb");

    await user.hover(thumbs[0]);
  },
  virtualHeight = function virtualHeight(
    dialog: LockedHTMLElement,
  ): string | undefined {
    return dialog.querySelector<HTMLElement>(".showcase-picker-virtual")?.style
      .height;
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    virtualWindow.start = 0;
    virtualWindow.end = VISIBLE_ROW_COUNT;
    virtualWindow.scrollToIndex =
      vi.fn<(index: number, options?: { readonly align?: string }) => void>();
  },
  pickerSupport = {
    collections,
    hoverFirstThumb,
    hoverThumbPreview,
    largeNotes,
    note,
    noteWithFullImage,
    renderAndOpenPicker,
    renderPicker,
    requireHtmlElement,
    selectFirstRowInPicker,
    setupTest,
    showcasePickerFields,
    virtualHeight,
  };

export default pickerSupport;
