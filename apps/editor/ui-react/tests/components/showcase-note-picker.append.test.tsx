import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import ShowcaseNotePicker from "../../src/components/showcase-note-picker";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import noteFieldsModule from "../../src/lib/note-fields";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      getAllNotes: vi.fn(),
    },
  };
  return returnValue;
});

const { makeCollection, makeNote, makeShowcaseNode } = fixturesModule,
  { getAllNotes } = apiModule,
  { showcasePickerFields } = noteFieldsModule,
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
  },
  THIRD_NOTE_ID = 3,
  collections = [makeCollection({ id: 1, name: "Kingdom" })],
  note = function note(
    id: number,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      catalog_number: "22",
      collection_name: "Kingdom",
      denomination: `Note ${id}`,
      id,
      images: [],
      issue_date: "1917",
      owned: true,
      updated_at: `rev${id}`,
      ...overrides,
    });
  },
  requireElement = function requireElement(
    element: LockedElement | null | undefined,
  ): Element {
    if (!element) {
      throw new Error("expected element");
    }

    return domTypeGuards.requireElement(element);
  },
  renderEmbedded = function renderEmbedded(
    properties: Readonly<
      Partial<ComponentProps<typeof ShowcaseNotePicker>>
    > = {},
  ): ReturnType<typeof render> {
    return render(
      <MemoryRouter>
        <ShowcaseNotePicker
          collections={collections}
          embedded
          node={makeShowcaseNode({ id: 10, name: "Pick 22a" })}
          onAdd={vi.fn()}
          onClose={vi.fn((): void => {})}
          {...properties}
        />
      </MemoryRouter>,
    );
  },
  chooseNotesAndAdd = async function chooseNotesAndAdd(
    onAdd: ComponentProps<typeof ShowcaseNotePicker>["onAdd"],
  ): Promise<void> {
    const user = userEvent.setup();

    renderEmbedded({ onAdd });

    {
      const region = await screen.findByRole("region", { name: "Add notes" });

      await user.click(
        within(region).getByRole("checkbox", { name: /Note 1/ }),
      );
      await user.click(
        within(region).getByRole("checkbox", { name: /Note 3/ }),
      );
      await user.click(
        within(region).getByRole("button", { name: "Add selected (2)" }),
      );
    }
  };

describe("showcase note picker append mode", () => {
  test("embeds inline without its own modal shell or closing actions", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getAllNotes).mockResolvedValue({ notes: [note(1)] });

      renderEmbedded();

      const region = await screen.findByRole("region", { name: "Add notes" });

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(region.querySelector(".showcase-picker-backdrop")).toBeNull();
      expect(
        within(region).queryByRole("button", { name: "Add & close" }),
      ).not.toBeInTheDocument();
      expect(
        within(region).queryByRole("button", { name: "Done" }),
      ).not.toBeInTheDocument();
    });
  });

  test("excludes the entry's attached notes from the list and the count", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getAllNotes).mockResolvedValue({
        notes: [note(1), note(2), note(THIRD_NOTE_ID)],
      });

      renderEmbedded({ excludeNoteIds: [2] });

      const region = await screen.findByRole("region", { name: "Add notes" });

      await expect(
        within(region).findByText("2 notes"),
      ).resolves.toBeInTheDocument();

      {
        const boxes = within(region)
          .getAllByRole("checkbox")
          .filter((box: LockedHTMLElement) =>
            box.closest(".showcase-note-row"),
          );

        expect(boxes).toHaveLength(2);
        expect(
          boxes.map((box: LockedHTMLElement) => box.getAttribute("aria-label")),
        ).toStrictEqual([
          "Note 1 · 1917 22 Kingdom",
          "Note 3 · 1917 22 Kingdom",
        ]);
      }
    });
  });

  test("chips each row Owned or Seen and sorts owned notes first", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getAllNotes).mockResolvedValue({
        notes: [
          note(1, { owned: false }),
          note(2, { owned: true }),
          note(THIRD_NOTE_ID, { owned: true }),
        ],
      });

      renderEmbedded();

      const region = await screen.findByRole("region", { name: "Add notes" }),
        checkboxNodes = await within(region).findAllByRole("checkbox"),
        boxes = checkboxNodes.filter((box: LockedHTMLElement) =>
          box.closest(".showcase-note-row"),
        );

      expect(
        boxes.map((box: LockedHTMLElement) => box.getAttribute("aria-label")),
      ).toStrictEqual([
        "Note 2 · 1917 22 Kingdom",
        "Note 3 · 1917 22 Kingdom",
        "Note 1 · 1917 22 Kingdom",
      ]);
      expect(within(region).getAllByText("Owned")).toHaveLength(2);
      expect(within(region).getAllByText("Seen")).toHaveLength(1);
    });
  });

  test("keeps multi-select and appends every picked note in one call", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const notes = [note(1), note(2), note(THIRD_NOTE_ID)],
        onAdd = vi.fn(
          async (
            _ids: readonly number[],
            _notes: readonly DomainTypes.Note[],
          ) => {
            await Promise.resolve();
          },
        );

      vi.mocked(getAllNotes).mockResolvedValue({ notes });

      await chooseNotesAndAdd(onAdd);

      expect(onAdd).toHaveBeenCalledTimes(1);
      expect(onAdd.mock.calls[0][0]).toStrictEqual([1, THIRD_NOTE_ID]);
      expect(onAdd.mock.calls[0][1]).toBe(notes);
    });
  });

  test("says the list is exhausted when every note is already attached", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getAllNotes).mockResolvedValue({ notes: [note(1)] });

      renderEmbedded({ excludeNoteIds: [1] });

      const region = await screen.findByRole("region", { name: "Add notes" });

      await expect(
        within(region).findByText("Every note is already on this entry."),
      ).resolves.toBeInTheDocument();
    });
  });

  test("the standalone finder closes from the scrim but not from its panel", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getAllNotes).mockResolvedValue({ notes: [note(1)] });
      const onClose = vi.fn((): void => {});

      render(
        <MemoryRouter>
          <ShowcaseNotePicker
            collections={collections}
            node={makeShowcaseNode({
              id: 10,
              name: "Pick 22a",
              node_type: "catalog_entry",
            })}
            onAdd={vi.fn()}
            onClose={onClose}
          />
        </MemoryRouter>,
      );

      {
        const dialog = await screen.findByRole("dialog", { name: "Add notes" });

        fireEvent.click(
          within(dialog).getByRole("heading", { name: /Add notes/ }),
        );
      }

      expect(onClose).not.toHaveBeenCalled();

      fireEvent.click(
        requireElement(document.querySelector(".showcase-manager-backdrop")),
      );

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  test("the unseen entry's standalone finder also chips and sorts owned first", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getAllNotes).mockResolvedValue({
        notes: [note(1, { owned: false }), note(2, { owned: true })],
      });

      render(
        <MemoryRouter>
          <ShowcaseNotePicker
            collections={collections}
            node={makeShowcaseNode({
              id: 10,
              name: "Pick 22a",
              node_type: "catalog_entry",
            })}
            onAdd={vi.fn()}
            onClose={vi.fn((): void => {})}
          />
        </MemoryRouter>,
      );

      const dialog = await screen.findByRole("dialog", { name: "Add notes" }),
        boxes = within(dialog)
          .getAllByRole("checkbox")
          .filter((box: LockedHTMLElement) =>
            box.closest(".showcase-note-row"),
          );

      expect(
        boxes.map((box: LockedHTMLElement) => box.getAttribute("aria-label")),
      ).toStrictEqual(["Note 2 · 1917 22 Kingdom", "Note 1 · 1917 22 Kingdom"]);
      expect(within(dialog).getAllByText("Owned")).toHaveLength(1);
      expect(within(dialog).getAllByText("Seen")).toHaveLength(1);
    });
  });

  test("still loads with the picker fields the draft finder uses", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.mocked(getAllNotes).mockResolvedValue({ notes: [] });

      renderEmbedded();

      await screen.findByRole("region", { name: "Add notes" });

      expect(getAllNotes).toHaveBeenCalledWith(
        collections,
        showcasePickerFields,
      );
    });
  });
});
