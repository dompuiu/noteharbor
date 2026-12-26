import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import NoteEditForm from "../../src/components/note-edit-form";
import apiModule from "../../src/lib/api";
import documentPositionModule from "../support/document-position";
import noteEditFormCreateModeSupport from "./note-edit-form.create-mode.support";
import runWithSetupModule from "../support/run-with-setup";

var { getNote } = apiModule;

const { NoteEditorRoute, firstNotePayload, requireElement, setupTest } =
    noteEditFormCreateModeSupport,
  { hasFollowingPosition } = documentPositionModule,
  renderCollectionRouteEditor = function renderCollectionRouteEditor(
    noteId?: number | string,
  ): ReturnType<typeof render> {
    return render(
      <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
        <NoteEditorRoute
          noteId={noteId}
          overlay
          path="/catalog/collections/:id/view"
          selectedCollectionId={1}
        />
      </MemoryRouter>,
    );
  },
  expectTitleAfterEyebrow = function expectTitleAfterEyebrow(
    eyebrow: LockedElement,
  ): void {
    const title = screen.getByRole("heading", {
      level: 1,
      name: "Add note",
    });

    expect(hasFollowingPosition(eyebrow.compareDocumentPosition(title))).toBe(
      true,
    );
  },
  expectCollectionEyebrowBeforeTitle =
    function expectCollectionEyebrowBeforeTitle(
      container: LockedHTMLElement,
    ): void {
      const eyebrow = requireElement(
        container.querySelector(
          ":scope .note-editor-title .collection-eyebrow",
        ),
      );

      expect(eyebrow).toHaveTextContent("Test");

      expectTitleAfterEyebrow(eyebrow);
    },
  renderBlankCollectionEditor =
    async function renderBlankCollectionEditor(): Promise<void> {
      renderCollectionRouteEditor();
      await screen.findByLabelText("Denomination");
    },
  runBlankFormUnderCollection =
    async function runBlankFormUnderCollection(): Promise<void> {
      // The table overlay passes noteId={undefined} for create while the URL holds
      // The collection id (/catalog/collections/:id/view). The form must not
      // Mistake that route param for a note id and load the first note.
      await renderBlankCollectionEditor();

      await expect(
        screen.findByRole("heading", { level: 1, name: "Add note" }),
      ).resolves.toBeInTheDocument();
      expect(getNote).not.toHaveBeenCalled();
      await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
        "",
      );
      // The destination Collection is part of creating a note too, not just
      // Editing one.
      expect(screen.getByRole("combobox", { name: "Collection" })).toHaveValue(
        "Test",
      );
    },
  runExplicitNoteEditing =
    async function runExplicitNoteEditing(): Promise<void> {
      renderCollectionRouteEditor(1);

      await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
        "FIRSTNOTE",
      );
      expect(
        screen.getByRole("heading", { level: 1, name: "FIRSTNOTE" }),
      ).toBeInTheDocument();
      expect(getNote).toHaveBeenCalledWith(1, 1);
    },
  runCollectionTitleCaption =
    async function runCollectionTitleCaption(): Promise<void> {
      const { container } = renderCollectionRouteEditor();

      await screen.findByLabelText("Denomination");

      expectCollectionEyebrowBeforeTitle(container);
    },
  runUntitledExistingNote =
    async function runUntitledExistingNote(): Promise<void> {
      vi.mocked(getNote).mockResolvedValue({
        note: { ...firstNotePayload(), denomination: "" },
      });

      renderCollectionRouteEditor(1);

      await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
        "",
      );
      expect(
        screen.getByRole("heading", { level: 1, name: "Untitled note" }),
      ).toBeInTheDocument();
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
        useCollections: (): { collections: { id: number; name: string }[] } => {
          const returnValue = {
            collections: [
              { id: 1, name: "Test" },
              { id: 2, name: "Second" },
            ],
          };
          return returnValue;
        },
      },
    };
    return returnValue;
  },
);

describe("note editor create mode blank route", () => {
  test("an explicit undefined noteId stays a blank form under a collection route", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runBlankFormUnderCollection);
  });
});

describe("note editor create mode note route", () => {
  test("an explicit note id still edits that note under a collection route", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runExplicitNoteEditing);
  });
});

describe("note editor create mode title caption", () => {
  test("captions the Display title with the Collection", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCollectionTitleCaption);
  });
});

describe("note editor create mode untitled note", () => {
  test("an existing note without a denomination titles as Untitled note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runUntitledExistingNote);
  });
});

describe("note editor create mode string note id", () => {
  test("a route note id string loads that note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      render(
        <MemoryRouter initialEntries={["/catalog/collections/1/view"]}>
          <NoteEditForm noteId="1" selectedCollectionId={1} />
        </MemoryRouter>,
      );

      await expect(screen.findByLabelText("Denomination")).resolves.toHaveValue(
        "FIRSTNOTE",
      );
      expect(getNote).toHaveBeenCalledWith(1, 1);
    });
  });
});
