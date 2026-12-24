import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type DomainTypes from "../../src/types/domain";
import { MemoryRouter } from "react-router-dom";
import NoteEditForm from "../../src/components/note-edit-form";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";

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

const { getNote, getNotes, getTags } = apiModule,
  { makeNote } = fixturesModule,
  notePayload = function notePayload(): DomainTypes.Note {
    return makeNote({ denomination: "5 Lei", id: 1 });
  },
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    vi.mocked(getNote).mockResolvedValue({ note: notePayload() });
    vi.mocked(getNotes).mockResolvedValue({ notes: [] });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
  },
  renderLoadedForm = async function renderLoadedForm(
    properties = {},
  ): Promise<ReturnType<typeof render>> {
    const result = render(
      <MemoryRouter>
        <NoteEditForm noteId={1} selectedCollectionId={1} {...properties} />
      </MemoryRouter>,
    );

    await screen.findByLabelText("Denomination");
    return result;
  };

describe("note counter position header", () => {
  test("sits in the header by default", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await renderLoadedForm();

      expect(container.querySelector(".note-counter")).not.toBeNull();
    });
  });
});

describe("note counter position hidden", () => {
  test("can be hidden where there is no table sequence", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const { container } = await renderLoadedForm({ showCounter: false });

      expect(container.querySelector(".note-counter")).toBeNull();
      expect(container.querySelector(".note-editor-position")).toBeNull();
    });
  });
});
