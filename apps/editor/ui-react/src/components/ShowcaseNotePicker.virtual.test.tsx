import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { MemoryRouter } from "react-router-dom";
import userEvent from "@testing-library/user-event";

vi.mock("../lib/api", () => ({
  getAllNotes: vi.fn(),
}));

const {
  ROW_HEIGHT,
  LARGE_LIST_SIZE,
  FIRST_LARGE_NOTE_ID,
  VISIBLE_ROW_COUNT,
  SELECTION_TEST_NOTE_ID,
  PREVIEW_ROW_COUNT,
  virtualWindow,
} = vi.hoisted(() => {
  const state: {
    start: number;
    end: number;
    scrollToIndex:
      | ((index: number, options?: { align?: string }) => void)
      | undefined;
  } = {
    end: 10,
    scrollToIndex: undefined,
    start: 0,
  };
  return {
    FIRST_LARGE_NOTE_ID: 100,
    LARGE_LIST_SIZE: 50,
    PREVIEW_ROW_COUNT: 3,
    ROW_HEIGHT: 64,
    SELECTION_TEST_NOTE_ID: 200,
    VISIBLE_ROW_COUNT: 10,
    virtualWindow: state,
  };
});

vi.mock("../lib/useVirtualizer", () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getTotalSize: () => count * ROW_HEIGHT,
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({
        end: (index + 1) * ROW_HEIGHT,
        index,
        key: index,
        size: ROW_HEIGHT,
        start: index * ROW_HEIGHT,
      })).filter(
        (item) =>
          item.index >= virtualWindow.start && item.index < virtualWindow.end,
      ),
    measureElement: () => {},
    scrollToIndex: (...args: [number, { align?: string }?]) =>
      virtualWindow.scrollToIndex?.(...args),
    scrollToOffset: () => {},
  }),
}));

import {
  makeCollection,
  makeImage,
  makeNote,
  makeShowcaseNode,
} from "../test/fixtures";
import type { Note } from "../types/domain";
import { ShowcaseNotePicker } from "./ShowcaseNotePicker";
import { getAllNotes } from "../lib/api";
import { showcasePickerFields } from "../lib/noteFields";

{
  let note = function note(id: number, overrides: Partial<Note> = {}): Note {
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
    renderPicker = function renderPicker(
      props: Partial<ComponentProps<typeof ShowcaseNotePicker>> = {},
    ) {
      return render(
        <MemoryRouter>
          <ShowcaseNotePicker
            collections={collections}
            node={makeShowcaseNode({ children: [], id: 10, name: "Group" })}
            onAdd={vi.fn()}
            onClose={vi.fn()}
            {...props}
          />
        </MemoryRouter>,
      );
    },
    requireHtmlElement = function requireHtmlElement(
      element: Element | null | undefined,
    ): HTMLElement {
      if (!(element instanceof HTMLElement)) {
        throw new TypeError("expected HTMLElement");
      }

      return element;
    };

  const collections = [makeCollection({ id: 1, name: "Kingdom" })];

  beforeEach(() => {
    vi.clearAllMocks();
    virtualWindow.start = 0;
    virtualWindow.end = 10;
    virtualWindow.scrollToIndex =
      vi.fn<(index: number, options?: { align?: string }) => void>();
  });

  describe("ShowcaseNotePicker thumbnails and virtualization", () => {
    test("renders a thumbnail per note and a placeholder when there is no image", async () => {
      expect.hasAssertions();

      vi.mocked(getAllNotes).mockResolvedValue({
        notes: [note(1), note(2, { images: [] })],
      });

      renderPicker();

      const dialog = await screen.findByRole("dialog", { name: "Add notes" });
      {
        const images = dialog.querySelectorAll(
          ".showcase-note-row-thumb-frame img",
        );

        expect(images).toHaveLength(1);
        expect(images[0]).toHaveAttribute(
          "src",
          "/api/images/notes/1/front-thumbnail.jpg?v=rev1",
        );
        expect(images[0]).toHaveAttribute("loading", "lazy");
      }

      expect(
        dialog.querySelector(".showcase-note-row-thumb-empty")?.textContent,
      ).toBe("No image");
      expect(getAllNotes).toHaveBeenCalledWith(
        collections,
        showcasePickerFields,
      );
    });

    test("only mounts the virtual window for a large list", async () => {
      expect.hasAssertions();

      const notes = Array.from({ length: LARGE_LIST_SIZE }, (_, index) =>
        note(FIRST_LARGE_NOTE_ID + index),
      );
      vi.mocked(getAllNotes).mockResolvedValue({ notes });

      renderPicker();

      {
        const dialog = await screen.findByRole("dialog", { name: "Add notes" });

        expect(await within(dialog).findByText("50 notes")).toBeInTheDocument();
        expect(
          within(dialog)
            .getAllByRole("checkbox")
            .filter((box) => box.closest(".showcase-note-row")),
        ).toHaveLength(VISIBLE_ROW_COUNT);

        {
          const virtual = dialog.querySelector<HTMLElement>(
            ".showcase-picker-virtual",
          );

          expect(virtual?.style.height).toBe(
            `${LARGE_LIST_SIZE * ROW_HEIGHT}px`,
          );
        }
      }

      virtualWindow.start = 10;
      virtualWindow.end = 20;
    });

    test("selection accumulates and Add selected stays enabled in the virtual window", async () => {
      expect.hasAssertions();

      const notes = Array.from({ length: 12 }, (_, index) =>
        note(SELECTION_TEST_NOTE_ID + index),
      );
      vi.mocked(getAllNotes).mockResolvedValue({ notes });
      {
        const user = userEvent.setup();

        renderPicker();

        {
          const dialog = await screen.findByRole("dialog", {
            name: "Add notes",
          });
          {
            const first = within(dialog)
              .getAllByRole("checkbox")
              .find((box) => box.closest(".showcase-note-row"));
            await user.click(requireHtmlElement(first ?? undefined));
          }

          expect(
            within(dialog).getByRole("button", { name: "Add selected (1)" }),
          ).toBeInTheDocument();
        }
      }
    });

    test("hovering a thumbnail shows the full-size preview and hides it after", async () => {
      expect.hasAssertions();

      vi.mocked(getAllNotes).mockResolvedValue({
        notes: [
          note(1, {
            images: [
              makeImage({
                localPath: "/api/images/notes/1/front-thumbnail.jpg",
                type: "front",
                variant: "thumbnail",
              }),
              makeImage({
                localPath: "/api/images/notes/1/front-full.jpg",
                type: "front",
                variant: "full",
              }),
            ],
          }),
        ],
      });
      const user = userEvent.setup();

      renderPicker();

      {
        const dialog = await screen.findByRole("dialog", { name: "Add notes" });

        expect(dialog.querySelector(".showcase-thumb-preview img")).toBeNull();

        {
          const thumb = requireHtmlElement(
            dialog.querySelector(".showcase-note-row-thumb"),
          );

          expect(thumb).not.toBeNull();

          await user.hover(thumb);

          {
            const preview = dialog.querySelector(".showcase-thumb-preview img");

            expect(preview).toHaveAttribute(
              "src",
              "/api/images/notes/1/front-full.jpg?v=rev1",
            );
          }

          await user.unhover(thumb);
        }

        expect(dialog.querySelector(".showcase-thumb-preview img")).toBeNull();
      }
    });

    test("keyboard focus does not open the thumbnail preview", async () => {
      expect.hasAssertions();

      vi.mocked(getAllNotes).mockResolvedValue({
        notes: [
          note(1, {
            images: [
              makeImage({
                localPath: "/api/images/notes/1/front-thumbnail.jpg",
                type: "front",
                variant: "thumbnail",
              }),
              makeImage({
                localPath: "/api/images/notes/1/front-full.jpg",
                type: "front",
                variant: "full",
              }),
            ],
          }),
          note(2),
        ],
      });
      const user = userEvent.setup();

      renderPicker();

      {
        const dialog = await screen.findByRole("dialog", { name: "Add notes" });
        within(dialog).getByRole("searchbox").focus();
        await user.keyboard("{ArrowDown}");

        expect(
          within(dialog)
            .getAllByRole("checkbox")
            .find((box) => box.closest(".showcase-note-row")),
        ).toHaveFocus();
        expect(dialog.querySelector(".showcase-thumb-preview img")).toBeNull();
      }
    });

    test("the row with the open preview lifts above sibling rows", async () => {
      expect.hasAssertions();

      const withFull = (id: number) =>
        note(id, {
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
      vi.mocked(getAllNotes).mockResolvedValue({
        notes: [withFull(1), withFull(2), withFull(PREVIEW_ROW_COUNT)],
      });
      {
        const user = userEvent.setup();

        renderPicker();

        {
          const dialog = await screen.findByRole("dialog", {
            name: "Add notes",
          });
          {
            const thumbs = dialog.querySelectorAll(".showcase-note-row-thumb");
            await user.hover(thumbs[0]);
          }

          {
            const rows = dialog.querySelectorAll<HTMLElement>(
              ".showcase-picker-virtual-row",
            );

            expect(rows).toHaveLength(PREVIEW_ROW_COUNT);
            expect(rows[0].style.zIndex).toBe("10");
            expect(rows[1].style.zIndex).toBe("");
            expect(rows[2].style.zIndex).toBe("");
          }
        }
      }
    });

    test("a note without images has no hover preview", async () => {
      expect.hasAssertions();

      vi.mocked(getAllNotes).mockResolvedValue({
        notes: [note(2, { images: [] })],
      });
      const user = userEvent.setup();

      renderPicker();

      {
        const dialog = await screen.findByRole("dialog", { name: "Add notes" });
        {
          const thumb = requireHtmlElement(
            dialog.querySelector(".showcase-note-row-thumb"),
          );
          await user.hover(thumb);
        }

        expect(dialog.querySelector(".showcase-thumb-preview")).toBeNull();
      }
    });

    test("End scrolls an unmounted row into the virtual window", async () => {
      expect.hasAssertions();

      const notes = Array.from({ length: LARGE_LIST_SIZE }, (_, index) =>
        note(FIRST_LARGE_NOTE_ID + index),
      );
      vi.mocked(getAllNotes).mockResolvedValue({ notes });
      {
        const user = userEvent.setup();

        renderPicker();

        {
          const dialog = await screen.findByRole("dialog", {
            name: "Add notes",
          });
          within(dialog).getByRole("searchbox").focus();
        }
        await user.keyboard("{ArrowDown}{End}");
      }

      expect(virtualWindow.scrollToIndex).toHaveBeenCalledWith(
        LARGE_LIST_SIZE - 1,
        {
          align: "auto",
        },
      );
    });

    test("Escape dismisses the picker", async () => {
      expect.hasAssertions();

      vi.mocked(getAllNotes).mockResolvedValue({ notes: [note(1)] });
      const onClose = vi.fn();
      {
        const user = userEvent.setup();

        renderPicker({ onClose });

        await screen.findByRole("dialog", { name: "Add notes" });
        await user.keyboard("{Escape}");
      }

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    test("clicking the backdrop dismisses the picker but clicking inside does not", async () => {
      expect.hasAssertions();

      vi.mocked(getAllNotes).mockResolvedValue({ notes: [note(1)] });
      const onClose = vi.fn();
      {
        const user = userEvent.setup();

        renderPicker({ onClose });

        {
          const dialog = await screen.findByRole("dialog", {
            name: "Add notes",
          });
          await user.click(
            within(dialog).getByRole("checkbox", {
              name: "Select all visible notes",
            }),
          );

          expect(onClose).not.toHaveBeenCalled();

          await user.click(requireHtmlElement(dialog.parentElement));
        }
      }

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
}
