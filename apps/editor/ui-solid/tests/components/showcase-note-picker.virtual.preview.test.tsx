import { describe, expect, test, vi } from "vitest";
import { screen, within } from "../support/solid-testing-library";
import apiModule from "../../src/lib/api";
import domTypeGuards from "../../src/lib/dom-guards";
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
  } = pickerSupportModule,
  frontThumbnail = makeImage({
    localPath: "/api/images/notes/1/front-thumbnail.jpg",
    type: "front",
    variant: "thumbnail",
  }),
  frontFull = makeImage({
    localPath: "/api/images/notes/1/front-full.jpg",
    type: "front",
    variant: "full",
  }),
  checkKeyboardRowHasNoPreview = function checkKeyboardRowHasNoPreview(
    dialog: LockedHTMLElement,
  ): void {
    expect(
      within(domTypeGuards.requireHTMLElement(dialog))
        .getAllByRole("checkbox")
        .find((box: LockedHTMLElement) => box.closest(".showcase-note-row")),
    ).toHaveFocus();
    expect(
      dialog.querySelector(":scope .showcase-thumb-preview img"),
    ).toBeNull();
  },
  checkPreviewZIndex = function checkPreviewZIndex(
    dialog: LockedHTMLElement,
  ): void {
    const rows = dialog.querySelectorAll<HTMLElement>(
      ".showcase-picker-virtual-row",
    );

    expect(rows).toHaveLength(PREVIEW_ROW_COUNT);
    expect(rows[0].style.zIndex).toBe("10");
    expect(rows[1].style.zIndex).toBe("");
    expect(rows[2].style.zIndex).toBe("");
  },
  hoverThumbScenario = async function hoverThumbScenario(): Promise<void> {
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
  },
  keyboardPreviewScenario =
    async function keyboardPreviewScenario(): Promise<void> {
      vi.mocked(getAllNotes).mockResolvedValue({
        notes: [note(1, { images: [frontThumbnail, frontFull] }), note(2)],
      });
      const user = userEvent.setup();

      renderPicker();
      {
        const dialog = await screen.findByRole("dialog", { name: "Add notes" });
        within(dialog).getByRole("searchbox").focus();
        await user.keyboard("{ArrowDown}");

        checkKeyboardRowHasNoPreview(dialog);
      }
    },
  previewLiftScenario = async function previewLiftScenario(): Promise<void> {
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

    checkPreviewZIndex(dialog);
  },
  noImagePreviewScenario =
    async function noImagePreviewScenario(): Promise<void> {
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
    },
  registerHoverTests = function registerHoverTests(): void {
    test("hovering a thumbnail shows the full-size preview and hides it after", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, hoverThumbScenario);
    });

    test("keyboard focus does not open the thumbnail preview", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, keyboardPreviewScenario);
    });
  },
  registerLiftTests = function registerLiftTests(): void {
    test("the row with the open preview lifts above sibling rows", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, previewLiftScenario);
    });

    test("a note without images has no hover preview", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, noImagePreviewScenario);
    });
  };

describe("showcase note picker thumbnails and virtualization", () => {
  registerHoverTests();
  registerLiftTests();
});
