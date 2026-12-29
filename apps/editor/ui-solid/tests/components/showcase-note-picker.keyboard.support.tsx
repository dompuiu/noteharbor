/* oxlint-disable unicorn-js/consistent-arrow-return-style -- The showcase-note-picker keyboard support suite mirrors the React scenarios and shares their fixtures and assertions. */
import { render, screen, within } from "../support/solid-testing-library";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type { ComponentProps } from "solid-js";
import type DomainTypes from "../../src/types/domain";
import MemoryRouter from "../support/memory-router";
import ShowcaseNotePicker from "../../src/components/showcase-note-picker";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import { vi } from "vitest";

const { makeCollection, makeNote, makeShowcaseNode } = fixturesModule,
  { getAllNotes } = apiModule,
  note = function note(id: number): DomainTypes.Note {
    return makeNote({
      catalog_number: `M${id}`,
      collection_name: "Kingdom",
      denomination: `Note ${id}`,
      id,
      images: [],
      issue_date: "1917",
      owned: true,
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
          onClose={vi.fn<() => void>()}
          {...properties}
        />
      </MemoryRouter>
    ));
  },
  openPicker = async function openPicker(
    properties: Readonly<
      Partial<ComponentProps<typeof ShowcaseNotePicker>>
    > = {},
    name = "Add notes",
  ): Promise<{ boxes: HTMLElement[]; dialog: HTMLElement; user: UserEvent }> {
    const user = userEvent.setup();
    renderPicker(properties);
    {
      const dialog = await screen.findByRole("dialog", { name }),
        boxes = within(dialog)
          .getAllByRole("checkbox")
          .filter((box: LockedHTMLElement) =>
            box.closest(".showcase-note-row"),
          );

      return { boxes, dialog, user };
    }
  },
  FALLBACK_PAGE_SIZE = 5,
  THIRD_NOTE_ID = 3,
  notes = Array.from({ length: 12 }, (_, index) => note(index + 1)),
  focusPickerFilter = function focusPickerFilter(
    dialog: LockedHTMLElement,
  ): HTMLElement {
    const filter = within(domTypeGuards.requireHTMLElement(dialog)).getByRole(
      "searchbox",
    );
    filter.focus();
    return filter;
  },
  findPickerBoxes = function findPickerBoxes(
    region: LockedHTMLElement,
  ): readonly HTMLElement[] {
    return within(domTypeGuards.requireHTMLElement(region))
      .getAllByRole("checkbox")
      .filter((box: LockedHTMLElement) => box.closest(".showcase-note-row"));
  },
  embeddedNode = makeShowcaseNode({
    children: [makeShowcaseNode({ id: 20, node_type: "note", note_id: 2 })],
    id: 10,
    name: "Group",
  }),
  renderEmbeddedPicker = function renderEmbeddedPicker(): ReturnType<
    typeof render
  > {
    return render(() => (
      <MemoryRouter>
        <ShowcaseNotePicker
          collections={collections}
          embedded
          node={embeddedNode}
          onAdd={vi.fn()}
          onClose={vi.fn<() => void>()}
        />
      </MemoryRouter>
    ));
  },
  openEmbeddedPicker = async function openEmbeddedPicker(): Promise<{
    boxes: readonly HTMLElement[];
    region: HTMLElement;
    user: UserEvent;
  }> {
    vi.mocked(getAllNotes).mockResolvedValue({
      notes: [note(1), note(2), note(THIRD_NOTE_ID)],
    });
    const user = userEvent.setup();

    renderEmbeddedPicker();
    {
      const region = await screen.findByRole("region", { name: "Add notes" }),
        boxes = findPickerBoxes(region);

      return { boxes, region, user };
    }
  },
  openReplaceDialog = async function openReplaceDialog(
    onClose: () => void,
  ): Promise<HTMLElement> {
    renderPicker({
      node: makeShowcaseNode({
        id: 10,
        name: "Pick M5",
        node_type: "catalog_entry",
      }),
      onClose,
      singleSelect: true,
    });
    return screen.findByRole("dialog", { name: "Replace note" });
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    vi.mocked(getAllNotes).mockResolvedValue({ notes });
  },
  pickerSupport = {
    FALLBACK_PAGE_SIZE,
    focusPickerFilter,
    notes,
    openEmbeddedPicker,
    openPicker,
    openReplaceDialog,
    setupTest,
  };

export default pickerSupport;
