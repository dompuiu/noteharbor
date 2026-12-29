import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import pickerSupportModule from "./showcase-note-picker.virtual.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";
import virtualWindowModule from "./showcase-note-picker.virtual-window";
import { within } from "../support/solid-testing-library";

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
  {
    LARGE_LIST_SIZE,
    ROW_HEIGHT,
    SELECTION_TEST_NOTE_ID,
    VISIBLE_ROW_COUNT,
    virtualWindow,
  } = virtualWindowModule,
  {
    collections,
    largeNotes,
    note,
    renderAndOpenPicker,
    selectFirstRowInPicker,
    setupTest,
    showcasePickerFields,
    virtualHeight,
  } = pickerSupportModule,
  checkThumbnailImages = function checkThumbnailImages(
    dialog: LockedHTMLElement,
  ): void {
    const images = dialog.querySelectorAll(
      ":scope .showcase-note-row-thumb-frame img",
    );

    expect(images).toHaveLength(1);
    expect(images[0]).toHaveAttribute(
      "src",
      "/api/images/notes/1/front-thumbnail.jpg?v=rev1",
    );
    expect(images[0]).toHaveAttribute("loading", "lazy");
  },
  thumbnailScenario = async function thumbnailScenario(): Promise<void> {
    vi.mocked(getAllNotes).mockResolvedValue({
      notes: [note(1), note(2, { images: [] })],
    });

    const dialog = await renderAndOpenPicker();

    checkThumbnailImages(dialog);

    expect(
      dialog.querySelector(".showcase-note-row-thumb-empty")?.textContent,
    ).toBe("No image");
    expect(getAllNotes).toHaveBeenCalledWith(collections, showcasePickerFields);
  },
  largeWindowScenario = async function largeWindowScenario(): Promise<void> {
    vi.mocked(getAllNotes).mockResolvedValue({ notes: largeNotes() });

    const dialog = await renderAndOpenPicker();

    await expect(
      within(dialog).findByText("50 notes"),
    ).resolves.toBeInTheDocument();
    expect(
      within(dialog)
        .getAllByRole("checkbox")
        .filter((box: LockedHTMLElement) => box.closest(".showcase-note-row")),
    ).toHaveLength(VISIBLE_ROW_COUNT);
    expect(virtualHeight(dialog)).toBe(`${LARGE_LIST_SIZE * ROW_HEIGHT}px`);

    virtualWindow.start = 10;
    virtualWindow.end = 20;
  },
  accumulationScenario = async function accumulationScenario(): Promise<void> {
    vi.mocked(getAllNotes).mockResolvedValue({
      notes: Array.from({ length: 12 }, (_, index) =>
        note(SELECTION_TEST_NOTE_ID + index),
      ),
    });

    await selectFirstRowInPicker();
  },
  endKeyScenario = async function endKeyScenario(): Promise<void> {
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
  },
  registerRenderTests = function registerRenderTests(): void {
    test("renders a thumbnail per note and a placeholder when there is no image", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, thumbnailScenario);
    });

    test("only mounts the virtual window for a large list", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, largeWindowScenario);
    });
  },
  registerWindowTests = function registerWindowTests(): void {
    test("selection accumulates and Add selected stays enabled in the virtual window", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, accumulationScenario);
    });

    test("the End key scrolls an unmounted row into the virtual window", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, endKeyScenario);
    });
  };

describe("showcase note picker thumbnails and virtualization", () => {
  registerRenderTests();
  registerWindowTests();
});
