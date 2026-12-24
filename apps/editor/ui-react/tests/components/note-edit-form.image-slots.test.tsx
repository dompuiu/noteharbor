import { describe, expect, test, vi } from "vitest";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import imageSlotsSupport from "./note-edit-form.image-slots.support";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const { getNote } = apiModule,
  { makeImage } = fixturesModule,
  {
    SLOT_LABELS,
    assertFrontImageMarkedForDeletion,
    assertStoredFrontFullImage,
    deleteFrontFullImageFromMenu,
    notePayload,
    renderForm,
    renderFormWithFrontFullImage,
    setupTest,
    undoFrontFullImageDelete,
  } = imageSlotsSupport,
  mockFrontFullImageNote = function mockFrontFullImageNote(): void {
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
  runImageSlotGroups = async function runImageSlotGroups(): Promise<void> {
    await renderForm();

    expect(
      screen.getByRole("group", { name: "Note images" }),
    ).toBeInTheDocument();

    for (const label of SLOT_LABELS) {
      expect(
        screen.getByRole("group", { name: `${label} image` }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: `Choose or drop ${label} image` }),
      ).toBeInTheDocument();
    }
  },
  runSecondaryActionsMenu =
    async function runSecondaryActionsMenu(): Promise<void> {
      await renderFormWithFrontFullImage();

      expect(
        screen.queryByRole("button", { name: "Delete image" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Choose file" }),
      ).not.toBeInTheDocument();
      // Empty slots have nothing to clear, delete, or undo, so they carry no
      // Menu at all; only the slot with a stored image does.
      expect(
        screen.getAllByRole("button", { name: / image actions$/ }),
      ).toHaveLength(1);
    },
  expectSlotMenuStates = async function expectSlotMenuStates(): Promise<void> {
    await expect(
      screen.findByRole("menuitem", {
        name: "Clear new file for Front full image",
      }),
    ).resolves.toBeDisabled();
    expect(
      screen.getByRole("menuitem", { name: "Delete Front full image" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("menuitem", {
        name: "Undo delete of Front full image",
      }),
    ).toBeDisabled();
  },
  runSlotMenuActions = async function runSlotMenuActions(): Promise<void> {
    const user = userEvent.setup();
    await renderFormWithFrontFullImage();

    await user.click(
      screen.getByRole("button", { name: "Front full image actions" }),
    );

    await expectSlotMenuStates();
  },
  runDeleteUndo = async function runDeleteUndo(): Promise<void> {
    const user = userEvent.setup();
    await renderFormWithFrontFullImage();

    assertStoredFrontFullImage();
    await deleteFrontFullImageFromMenu(user);
    assertFrontImageMarkedForDeletion();

    await undoFrontFullImageDelete(user);

    expect(
      screen.getByRole("img", { name: "Front full image preview" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Will delete")).not.toBeInTheDocument();
  },
  runThumbnailToggle = async function runThumbnailToggle(): Promise<void> {
    const user = userEvent.setup();
    mockFrontFullImageNote();
    await renderForm();

    {
      const checkbox = screen.getByRole("checkbox", {
        name: "Generate thumbnail",
      });

      expect(checkbox).not.toBeChecked();

      await user.click(checkbox);

      expect(checkbox).toBeChecked();
    }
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

describe("note editor image slots group", () => {
  test("names the Note images group and gives each slot one dropzone action", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runImageSlotGroups);
  });
});

describe("note editor image slots menu visibility", () => {
  test("keeps the four secondary actions behind a menu named for its slot", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runSecondaryActionsMenu);
  });
});

describe("note editor image slots menu actions", () => {
  test("the slot menu exposes its secondary actions with inactive ones disabled", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runSlotMenuActions);
  });
});

describe("note editor image slots delete undo", () => {
  test("deletes and undoes a stored image from the slot menu", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDeleteUndo);
  });
});

describe("note editor image slots thumbnail toggle", () => {
  test("the Generate thumbnail checkbox stays inline and toggles", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runThumbnailToggle);
  });
});
