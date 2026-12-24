import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NoteEditForm from "../../src/components/note-edit-form";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import userEvent from "@testing-library/user-event";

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

const { createNote, getNote, getNotes, getTags, reorderNotes, updateNote } =
    apiModule,
  { makeNote } = fixturesModule,
  notePayload = function notePayload(
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({ denomination: "5 Lei", id: 1, ...overrides });
  },
  setupWriteMocks = function setupWriteMocks(): void {
    vi.mocked(reorderNotes).mockResolvedValue({ notes: [] });
    vi.mocked(createNote).mockImplementation(async (payload) => {
      await Promise.resolve();
      const returnValue = {
        note: notePayload({ ...payload, id: 2, tags: [] }),
      };
      return returnValue;
    });
    vi.mocked(updateNote).mockImplementation(async (_id, payload) => {
      await Promise.resolve();
      const returnValue = {
        note: notePayload({ ...payload, id: 1, tags: [] }),
      };
      return returnValue;
    });
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    vi.mocked(getNote).mockResolvedValue({ note: notePayload() });
    vi.mocked(getNotes).mockResolvedValue({ notes: [] });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
    setupWriteMocks();
  },
  renderForm = function renderForm(
    properties: Readonly<Partial<ComponentProps<typeof NoteEditForm>>>,
  ): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <NoteEditForm overlay selectedCollectionId={1} {...properties} />
      </MemoryRouter>,
    );
  },
  toggleOwnership = async function toggleOwnership(
    user: ReturnType<typeof userEvent.setup>,
    isAssertChecked: boolean,
  ): Promise<void> {
    const toggle = await screen.findByRole("checkbox", {
      name: "I own this note",
    });

    expect(toggle).not.toBeChecked();

    await user.click(toggle);

    if (isAssertChecked) {
      expect(toggle).toBeChecked();
    }
  },
  renderOwnershipForm = function renderOwnershipForm(
    noteId: number | undefined,
    onSaveSuccess: () => unknown,
  ): void {
    renderForm({
      noteId,
      onSaveSuccess: () => {
        onSaveSuccess();
      },
    });
  },
  runCreateToggle = async function runCreateToggle(): Promise<void> {
    const onSaveSuccess = vi.fn(),
      user = userEvent.setup();
    renderOwnershipForm(undefined, onSaveSuccess);

    await toggleOwnership(user, true);
    await user.click(screen.getByRole("button", { name: "Add" }));

    await waitFor(() => {
      expect(onSaveSuccess).toHaveBeenCalledTimes(1);
    });

    expect(createNote).toHaveBeenCalledWith(
      expect.objectContaining({ owned: true }),
      1,
    );
  },
  runCreateUnchanged = async function runCreateUnchanged(): Promise<void> {
    const onSaveSuccess = vi.fn(),
      user = userEvent.setup();
    renderOwnershipForm(undefined, onSaveSuccess);

    await screen.findByRole("checkbox", { name: "I own this note" });
    await user.click(screen.getByRole("button", { name: "Add" }));

    await waitFor(() => {
      expect(onSaveSuccess).toHaveBeenCalledTimes(1);
    });

    expect(createNote).toHaveBeenCalledWith(
      expect.objectContaining({ owned: false }),
      1,
    );
  },
  expectOwnedUpdateSaved =
    async function expectOwnedUpdateSaved(): Promise<void> {
      await waitFor(() => {
        expect(updateNote).toHaveBeenCalledTimes(1);
      });

      expect(updateNote).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ owned: true }),
        1,
      );
    },
  runEditFlip = async function runEditFlip(): Promise<void> {
    vi.mocked(getNote).mockResolvedValue({
      note: notePayload({ owned: false }),
    });
    const onSaveSuccess = vi.fn(),
      user = userEvent.setup();
    renderOwnershipForm(1, onSaveSuccess);

    await toggleOwnership(user, false);
    await user.click(screen.getByRole("button", { name: "Save" }));

    await expectOwnedUpdateSaved();
  };

describe("note editor ownership create toggle", () => {
  test("create mode starts unowned and submits the toggle value", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCreateToggle);
  });
});

describe("note editor ownership create unchanged", () => {
  test("create mode without a change submits unowned", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCreateUnchanged);
  });
});

describe("note editor ownership edit flip", () => {
  test("edit mode loads the note's owned flag and saves a flip", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runEditFlip);
  });
});
