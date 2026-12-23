import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type { ComponentProps } from "react";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import ShowcaseNotePicker from "../../src/components/showcase-note-picker";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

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
    return render(
      <MemoryRouter>
        <ShowcaseNotePicker
          collections={collections}
          node={makeShowcaseNode({ children: [], id: 10, name: "Group" })}
          onAdd={vi.fn()}
          onClose={vi.fn<() => void>()}
          {...properties}
        />
      </MemoryRouter>,
    );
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
  openEmbeddedPicker = async function openEmbeddedPicker(): Promise<{
    boxes: readonly HTMLElement[];
    region: HTMLElement;
    user: UserEvent;
  }> {
    vi.mocked(getAllNotes).mockResolvedValue({
      notes: [note(1), note(2), note(THIRD_NOTE_ID)],
    });
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <ShowcaseNotePicker
          collections={collections}
          embedded
          node={makeShowcaseNode({
            children: [
              makeShowcaseNode({ id: 20, node_type: "note", note_id: 2 }),
            ],
            id: 10,
            name: "Group",
          })}
          onAdd={vi.fn()}
          onClose={vi.fn<() => void>()}
        />
      </MemoryRouter>,
    );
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
  };

describe("showcase note picker keyboard navigation", () => {
  test("opens with the filter focused", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { dialog } = await openPicker();

      expect(within(dialog).getByRole("searchbox")).toHaveFocus();
    });
  });

  test("down from the filter lands on the first row and Up returns to it", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { boxes, dialog, user } = await openPicker(),
        filter = focusPickerFilter(dialog);

      await user.keyboard("{ArrowDown}");

      expect(boxes[0]).toHaveFocus();

      await user.keyboard("{ArrowDown}");

      expect(boxes[1]).toHaveFocus();

      await user.keyboard("{ArrowUp}");

      expect(boxes[0]).toHaveFocus();

      await user.keyboard("{ArrowUp}");

      expect(filter).toHaveFocus();
    });
  });

  test("j/k walk the rows like the Table", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { boxes, dialog, user } = await openPicker();

      within(dialog).getByRole("searchbox").focus();
      await user.keyboard("{ArrowDown}j");

      expect(boxes[1]).toHaveFocus();

      await user.keyboard("k");

      expect(boxes[0]).toHaveFocus();
    });
  });

  test("space and Enter toggle the focused note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { boxes, dialog, user } = await openPicker();

      within(dialog).getByRole("searchbox").focus();
      await user.keyboard("{ArrowDown}");

      await user.keyboard(" ");

      expect(boxes[0]).toBeChecked();

      await user.keyboard(" ");

      expect(boxes[0]).not.toBeChecked();

      await user.keyboard("{Enter}");

      expect(boxes[0]).toBeChecked();
    });
  });

  test("the Home and End keys jump to the first and last rows", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { boxes, dialog, user } = await openPicker();

      within(dialog).getByRole("searchbox").focus();
      await user.keyboard("{ArrowDown}");

      expect(boxes[0]).toHaveFocus();

      await user.keyboard("{End}");

      expect(boxes.at(-1)).toHaveFocus();

      await user.keyboard("{Home}");

      expect(boxes[0]).toHaveFocus();
    });
  });

  test("page down and page up move by the visible page", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { boxes, dialog, user } = await openPicker();

      within(dialog).getByRole("searchbox").focus();
      await user.keyboard("{ArrowDown}");

      // `jsdom` has no layout, so the picker falls back to a five-row page.
      await user.keyboard("{PageDown}");

      expect(boxes[FALLBACK_PAGE_SIZE]).toHaveFocus();

      await user.keyboard("{PageUp}");

      expect(boxes[0]).toHaveFocus();
    });
  });

  test("skips rows that are already attached when walking", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { boxes, region, user } = await openEmbeddedPicker();

      focusPickerFilter(region);
      await user.keyboard("{ArrowDown}");

      expect(boxes[0]).toHaveFocus();

      await user.keyboard("{ArrowDown}");

      // The middle note is disabled ("Added"), so the cursor lands on the third.
      expect(boxes[1]).toBeDisabled();
      expect(boxes[2]).toHaveFocus();
    });
  });
});

describe("showcase note picker table header", () => {
  test("the header checkbox selects and clears the visible window", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { boxes, dialog, user } = await openPicker(),
        selectAll = within(dialog).getByRole<HTMLInputElement>("checkbox", {
          name: "Select all visible notes",
        });

      await user.click(selectAll);

      expect(selectAll).toBeChecked();

      for (const box of boxes) {
        expect(box).toBeChecked();
      }

      await user.click(selectAll);

      expect(selectAll).not.toBeChecked();

      for (const box of boxes) {
        expect(box).not.toBeChecked();
      }
    });
  });

  test("a partial pick leaves the header checkbox indeterminate", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { boxes, dialog, user } = await openPicker(),
        selectAll = within(dialog).getByRole<HTMLInputElement>("checkbox", {
          name: "Select all visible notes",
        });

      await user.click(boxes[0]);

      await waitFor(() => {
        expect(selectAll.indeterminate).toBe(true);
      });

      expect(selectAll).not.toBeChecked();
    });
  });
});

describe("showcase note picker shell", () => {
  test("the replace finder wears the Add dialog's shell and closes with X", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const onClose = vi.fn<() => void>(),
        user = userEvent.setup(),
        dialog = await openReplaceDialog(onClose);

      expect(dialog).toHaveClass(
        "showcase-manager",
        "showcase-add-dialog",
        "showcase-picker-dialog",
      );
      expect(
        within(dialog).getByRole("heading", {
          name: "Replace “Pick M5” with a note",
        }),
      ).toBeInTheDocument();
      expect(dialog.querySelector(".showcase-picker-body")).not.toBeNull();
      expect(
        within(dialog).queryByRole("checkbox", {
          name: "Select all visible notes",
        }),
      ).not.toBeInTheDocument();

      await user.click(
        within(dialog).getByRole("button", { name: "Close note picker" }),
      );

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  test("rows keep their columns aligned in the catalog finder", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { dialog } = await openPicker(
          {
            node: makeShowcaseNode({
              id: 10,
              name: "Pick M5",
              node_type: "catalog_entry",
            }),
            singleSelect: true,
          },
          "Replace note",
        ),
        rows = dialog.querySelectorAll(".showcase-note-row");

      expect(rows).toHaveLength(notes.length);

      for (const row of rows) {
        expect(row).toHaveClass("showcase-note-row--catalog");
        expect(row.querySelector(".showcase-note-row-catalog")).not.toBeNull();
        expect(
          row.querySelector(".showcase-note-row-collection"),
        ).not.toBeNull();
        expect(row.querySelector(".showcase-note-row-status")).not.toBeNull();
      }
    });
  });
});
