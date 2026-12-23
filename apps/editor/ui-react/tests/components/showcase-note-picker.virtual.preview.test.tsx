import { describe, expect, test, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import pickerSupportModule from "./showcase-note-picker.virtual.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";
import virtualWindowModule from "./showcase-note-picker.virtual-window";

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      getAllNotes: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualWindowData } =
    await import("./showcase-note-picker.virtual-window");

  return { default: virtualWindowData.virtualizer };
});

const { getAllNotes } = apiModule,
  { PREVIEW_ROW_COUNT } = virtualWindowModule,
  { makeImage } = fixturesModule,
  {
    hoverFirstThumb,
    hoverThumbPreview,
    note,
    noteWithFullImage,
    renderAndOpenPicker,
    renderPicker,
    requireHtmlElement,
    setupTest,
  } = pickerSupportModule;

describe("showcase note picker thumbnails and virtualization", () => {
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
});
