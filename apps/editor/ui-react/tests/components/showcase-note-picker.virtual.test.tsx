import { describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import ShowcaseNotePicker from "../../src/components/showcase-note-picker";
import apiModule from "../../src/lib/api";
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
        | ((index: number, options?: { readonly align?: string }) => void)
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
  }),
  requireHtmlElement = function requireHtmlElement(
    element: LockedElement | null | undefined,
  ): HTMLElement {
    if (!(element instanceof HTMLElement)) {
      throw new TypeError("expected HTMLElement");
    }

    return element;
  },
  virtualHeight = function virtualHeight(
    dialog: LockedHTMLElement,
  ): string | undefined {
    return dialog.querySelector<HTMLElement>(".showcase-picker-virtual")?.style
      .height;
  },
  hoverFirstThumb = async function hoverFirstThumb(
    user: ReturnType<typeof userEvent.setup>,
    dialog: LockedHTMLElement,
  ): Promise<void> {
    const thumbs = dialog.querySelectorAll(".showcase-note-row-thumb");

    await user.hover(thumbs[0]);
  };

vi.mock(
  "../../src/lib/use-virtualizer",
  (): {
    default: ({ count }: { readonly count: number }) => {
      getTotalSize: () => number;
      getVirtualItems: () => {
        end: number;
        index: number;
        key: number;
        size: number;
        start: number;
      }[];
      measureElement: () => void;
      scrollToIndex: (
        arguments__0: number,
        arguments__1?: { readonly align?: string },
      ) => void;
      scrollToOffset: () => void;
    };
  } => {
    const returnValue = {
      default: ({
        count,
      }: {
        readonly count: number;
      }): {
        getTotalSize: () => number;
        getVirtualItems: () => {
          end: number;
          index: number;
          key: number;
          size: number;
          start: number;
        }[];
        measureElement: () => void;
        scrollToIndex: (
          arguments__0: number,
          arguments__1?: { readonly align?: string },
        ) => void;
        scrollToOffset: () => void;
      } => {
        const returnValue = {
          getTotalSize: (): number => count * ROW_HEIGHT,
          getVirtualItems: (): {
            end: number;
            index: number;
            key: number;
            size: number;
            start: number;
          }[] => {
            const returnValue = Array.from({ length: count }, (_, index) => {
              const returnValue = {
                end: (index + 1) * ROW_HEIGHT,
                index,
                key: index,
                size: ROW_HEIGHT,
                start: index * ROW_HEIGHT,
              };
              return returnValue;
            }).filter((item: { readonly index: number }) => {
              const isReturnValue =
                item.index >= virtualWindow.start &&
                item.index < virtualWindow.end;
              return isReturnValue;
            });
            return returnValue;
          },
          measureElement: (): void => {},
          scrollToIndex: (
            ...arguments_: readonly [number, { readonly align?: string }?]
          ): void => {
            virtualWindow.scrollToIndex?.(...arguments_);
          },
          scrollToOffset: (): void => {},
        };
        return returnValue;
      },
    };
    return returnValue;
  },
);

{
  const { makeCollection, makeImage, makeNote, makeShowcaseNode } =
      fixturesModule,
    { getAllNotes } = apiModule,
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
      return render(
        <MemoryRouter>
          <ShowcaseNotePicker
            collections={collections}
            node={makeShowcaseNode({ children: [], id: 10, name: "Group" })}
            onAdd={vi.fn()}
            onClose={(): void => {}}
            {...properties}
          />
        </MemoryRouter>,
      );
    },
    largeNotes = function largeNotes(): readonly DomainTypes.Note[] {
      return Array.from({ length: LARGE_LIST_SIZE }, (_, index) =>
        note(FIRST_LARGE_NOTE_ID + index),
      );
    },
    noteWithFullImage = function noteWithFullImage(
      id: number,
    ): DomainTypes.Note {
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
    selectFirstRowInPicker =
      async function selectFirstRowInPicker(): Promise<void> {
        renderPicker();

        const user = userEvent.setup(),
          dialog = await screen.findByRole("dialog", { name: "Add notes" }),
          first = within(dialog)
            .getAllByRole("checkbox")
            .find((box: LockedHTMLElement) =>
              box.closest(".showcase-note-row"),
            );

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
    setupTest = function setupTest(): void {
      vi.clearAllMocks();
      virtualWindow.start = 0;
      virtualWindow.end = 10;
      virtualWindow.scrollToIndex =
        vi.fn<(index: number, options?: { readonly align?: string }) => void>();
    };

  describe("showcase note picker thumbnails and virtualization", () => {
    test("renders a thumbnail per note and a placeholder when there is no image", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getAllNotes).mockResolvedValue({
          notes: [note(1), note(2, { images: [] })],
        });

        const dialog = await renderAndOpenPicker();
        {
          const images = dialog.querySelectorAll(
            ":scope .showcase-note-row-thumb-frame img",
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
    });

    test("only mounts the virtual window for a large list", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getAllNotes).mockResolvedValue({ notes: largeNotes() });

        const dialog = await renderAndOpenPicker();

        await expect(
          within(dialog).findByText("50 notes"),
        ).resolves.toBeInTheDocument();
        expect(
          within(dialog)
            .getAllByRole("checkbox")
            .filter((box: LockedHTMLElement) =>
              box.closest(".showcase-note-row"),
            ),
        ).toHaveLength(VISIBLE_ROW_COUNT);
        expect(virtualHeight(dialog)).toBe(`${LARGE_LIST_SIZE * ROW_HEIGHT}px`);

        virtualWindow.start = 10;
        virtualWindow.end = 20;
      });
    });

    test("selection accumulates and Add selected stays enabled in the virtual window", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getAllNotes).mockResolvedValue({
          notes: Array.from({ length: 12 }, (_, index) =>
            note(SELECTION_TEST_NOTE_ID + index),
          ),
        });

        await selectFirstRowInPicker();
      });
    });

    test("hovering a thumbnail shows the full-size preview and hides it after", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getAllNotes).mockResolvedValue({
          notes: [noteWithFullImage(1)],
        });

        const dialog = await renderAndOpenPicker();

        expect(
          dialog.querySelector(":scope .showcase-thumb-preview img"),
        ).toBeNull();

        await hoverThumbPreview(dialog);

        expect(
          dialog.querySelector(":scope .showcase-thumb-preview img"),
        ).toBeNull();
      });
    });

    test("keyboard focus does not open the thumbnail preview", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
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
          const dialog = await screen.findByRole("dialog", {
            name: "Add notes",
          });
          within(dialog).getByRole("searchbox").focus();
          await user.keyboard("{ArrowDown}");

          expect(
            within(dialog)
              .getAllByRole("checkbox")
              .find((box: LockedHTMLElement) =>
                box.closest(".showcase-note-row"),
              ),
          ).toHaveFocus();
          expect(
            dialog.querySelector(":scope .showcase-thumb-preview img"),
          ).toBeNull();
        }
      });
    });

    test("the row with the open preview lifts above sibling rows", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getAllNotes).mockResolvedValue({
          notes: [
            noteWithFullImage(1),
            noteWithFullImage(2),
            noteWithFullImage(PREVIEW_ROW_COUNT),
          ],
        });

        const user = userEvent.setup(),
          dialog = await renderAndOpenPicker();

        await hoverFirstThumb(user, dialog);

        {
          const rows = dialog.querySelectorAll<HTMLElement>(
            ".showcase-picker-virtual-row",
          );

          expect(rows).toHaveLength(PREVIEW_ROW_COUNT);
          expect(rows[0].style.zIndex).toBe("10");
          expect(rows[1].style.zIndex).toBe("");
          expect(rows[2].style.zIndex).toBe("");
        }
      });
    });

    test("a note without images has no hover preview", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getAllNotes).mockResolvedValue({
          notes: [note(2, { images: [] })],
        });
        const user = userEvent.setup();

        renderPicker();

        {
          const dialog = await screen.findByRole("dialog", {
            name: "Add notes",
          });
          {
            const thumb = requireHtmlElement(
              dialog.querySelector(".showcase-note-row-thumb"),
            );
            await user.hover(thumb);
          }

          expect(dialog.querySelector(".showcase-thumb-preview")).toBeNull();
        }
      });
    });

    test("the End key scrolls an unmounted row into the virtual window", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getAllNotes).mockResolvedValue({ notes: largeNotes() });

        const user = userEvent.setup(),
          dialog = await renderAndOpenPicker();

        within(dialog).getByRole("searchbox").focus();
        await user.keyboard("{ArrowDown}{End}");

        expect(virtualWindow.scrollToIndex).toHaveBeenCalledWith(
          LARGE_LIST_SIZE - 1,
          {
            align: "auto",
          },
        );
      });
    });

    test("escape dismisses the picker", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getAllNotes).mockResolvedValue({ notes: [note(1)] });
        const onClose = vi.fn((): void => {});
        {
          const user = userEvent.setup();

          renderPicker({ onClose });

          await screen.findByRole("dialog", { name: "Add notes" });
          await user.keyboard("{Escape}");
        }

        expect(onClose).toHaveBeenCalledTimes(1);
      });
    });

    test("clicking the backdrop dismisses the picker but clicking inside does not", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, async () => {
        vi.mocked(getAllNotes).mockResolvedValue({ notes: [note(1)] });

        const onClose = vi.fn((): void => {}),
          user = userEvent.setup(),
          dialog = await renderAndOpenPicker({ onClose });

        await user.click(
          within(dialog).getByRole("checkbox", {
            name: "Select all visible notes",
          }),
        );

        expect(onClose).not.toHaveBeenCalled();

        await user.click(requireHtmlElement(dialog.parentElement));

        expect(onClose).toHaveBeenCalledTimes(1);
      });
    });
  });
}
