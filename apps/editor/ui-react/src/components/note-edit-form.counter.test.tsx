import { beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { Note } from "../types/domain";
import NoteEditForm from "./note-edit-form";
import apiModule from "../lib/api";
import fixturesModule from "../test/fixtures";

let { getNote, getNotes, getTags } = apiModule,
  { makeNote } = fixturesModule;

vi.mock("../lib/api", () => ({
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
}));

vi.mock("../lib/collections", () => ({
  default: {
    useCollections: () => ({ collections: [{ id: 1, name: "Test" }] }),
  },
}));

const notePayload = function notePayload(): Note {
    return makeNote({ denomination: "5 Lei", id: 1 });
  },
  renderLoadedForm = async function renderLoadedForm(props = {}) {
    const result = render(
      <MemoryRouter>
        <NoteEditForm noteId={1} selectedCollectionId={1} {...props} />
      </MemoryRouter>,
    );

    await screen.findByLabelText("Denomination");
    return result;
  };

describe("the note editor position counter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getNote).mockResolvedValue({ note: notePayload() });
    vi.mocked(getNotes).mockResolvedValue({ notes: [] });
    vi.mocked(getTags).mockResolvedValue({ tags: [] });
  });

  test("sits in the header by default", async () => {
    expect.hasAssertions();

    const { container } = await renderLoadedForm();

    expect(container.querySelector(".note-counter")).not.toBeNull();
  });

  test("can be hidden where there is no table sequence", async () => {
    expect.hasAssertions();

    const { container } = await renderLoadedForm({ showCounter: false });

    expect(container.querySelector(".note-counter")).toBeNull();
    expect(container.querySelector(".note-editor-position")).toBeNull();
  });
});
