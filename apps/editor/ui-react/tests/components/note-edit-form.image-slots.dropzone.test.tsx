import { describe, expect, test, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import apiModule from "../../src/lib/api";
import dropzoneSupport from "./note-edit-form.image-slots.dropzone-support";
import fixturesModule from "../support/fixtures";
import imageSlotsSupport from "./note-edit-form.image-slots.support";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

const { getNote } = apiModule,
  { makeImage } = fixturesModule,
  {
    assertDragOverDoesNotArmClick,
    assertDropzoneSelectionAndPaste,
    assertEnterAndSpaceOpenPicker,
    assertLeavingDropzoneDropsSelection,
    assertSecondSlotSelectsWithoutPicker,
    expectNewImageReady,
    mockImageClick,
    pasteFrontImage,
  } = dropzoneSupport,
  { notePayload, renderForm, setupTest } = imageSlotsSupport,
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
  runFirstClickFilledSlot =
    async function runFirstClickFilledSlot(): Promise<void> {
      const user = userEvent.setup();
      mockFrontFullImage();
      await renderForm();

      {
        const dropzone = screen.getByRole("button", {
          name: "Choose or drop Front full image",
        });
        await user.click(dropzone);

        // The solid selected edge is the only feedback a filled slot can show.
        expect(dropzone).toHaveClass("image-dropzone--active");
        expect(dropzone).toHaveFocus();
      }
    },
  runDroppedFile = async function runDroppedFile(): Promise<void> {
    await renderForm();

    fireEvent.drop(
      screen.getByRole("button", { name: "Choose or drop Back full image" }),
      {
        dataTransfer: {
          files: [new File(["bytes"], "back.jpg", { type: "image/jpeg" })],
        },
      },
    );

    await expectNewImageReady();
  },
  runPastedScreenshot = async function runPastedScreenshot(): Promise<void> {
    await renderForm();
    pasteFrontImage(
      screen.getByRole("button", { name: "Choose or drop Front full image" }),
    );

    await expectNewImageReady();
  };

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock(
  "../../src/lib/collections",
  (): {
    default: {
      useCollections: () => { collections: { id: number; name: string }[] };
    };
  } => {
    const returnValue = {
      default: {
        useCollections: (): {
          collections: { id: number; name: string }[];
        } => ({ collections: [{ id: 1, name: "Test" }] }),
      },
    };
    return returnValue;
  },
);

describe("note editor dropzone slot select", () => {
  test("a click on another slot selects it without opening its picker", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        click = mockImageClick();
      await renderForm();

      await assertSecondSlotSelectsWithoutPicker(user, click);

      click.mockRestore();
    });
  });
});

describe("note editor dropzone drag arm", () => {
  test("dragging a file over a slot does not arm its next click", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        click = mockImageClick();
      await renderForm();

      await assertDragOverDoesNotArmClick(user, click);

      click.mockRestore();
    });
  });
});

describe("note editor dropzone leave", () => {
  test("leaving a selected dropzone drops the selection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        click = mockImageClick();
      await renderForm();

      await assertLeavingDropzoneDropsSelection(user, click);

      click.mockRestore();
    });
  });
});

describe("note editor dropzone picker keys", () => {
  test("the Enter key, Space, and a click on the already-selected dropzone open its file picker", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        click = mockImageClick();
      await renderForm();

      await assertEnterAndSpaceOpenPicker(user, click);

      click.mockRestore();
    });
  });
});

describe("note editor dropzone paste arm", () => {
  test("a first click selects a dropzone for pasting and a second opens its file picker", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup(),
        click = mockImageClick();
      await renderForm();

      await assertDropzoneSelectionAndPaste(user, click);

      click.mockRestore();
    });
  });
});

describe("note editor dropzone filled slot", () => {
  test("a first click selects a slot that already has a picture", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runFirstClickFilledSlot);
  });
});

describe("note editor dropzone drop file", () => {
  test("a dropped file becomes the slot's pending image", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDroppedFile);
  });
});

describe("note editor dropzone paste image", () => {
  test("a pasted screenshot becomes the slot's pending image", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runPastedScreenshot);
  });
});
