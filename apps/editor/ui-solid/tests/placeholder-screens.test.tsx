/* oxlint-disable eslint/max-lines-per-function -- Placeholder screen cases share render helpers. */
import { describe, expect, test } from "vitest";
import { render, screen } from "@solidjs/testing-library";
import AllNotesScreen from "../src/components/all-notes-screen";
import CollectionScreen from "../src/components/collection-screen";
import ImportScreen from "../src/components/import-screen";
import NoteEditForm from "../src/components/note-edit-form";
import ShowcaseScreen from "../src/components/showcase-screen";

const NOTE_ID = 7,
  COLLECTION_ID = 3,
  runPlaceholderRender = function runPlaceholderRender(): void {
    render(() => {
      const screens = (
        <>
          <AllNotesScreen />
          <CollectionScreen mode="view" />
          <ImportScreen />
          <ShowcaseScreen />
        </>
      );
      return screens;
    });

    expect(screen.getByText("All notes screen")).toBeInTheDocument();
    expect(screen.getByText("Collection view screen")).toBeInTheDocument();
    expect(screen.getByText("Import and export screen")).toBeInTheDocument();
    expect(screen.getByText("Showcase screen")).toBeInTheDocument();
  },
  runNoteFormRender = function runNoteFormRender(): void {
    render(() => {
      const form = (
        <NoteEditForm noteId={NOTE_ID} selectedCollectionId={COLLECTION_ID} />
      );
      return form;
    });

    expect(screen.getByText("Note editor screen")).toHaveAttribute(
      "data-note-id",
      String(NOTE_ID),
    );

    render(() => <NoteEditForm />);

    expect(screen.getAllByText("Note editor screen")).toHaveLength(2);
    expect(screen.getAllByText("Note editor screen")[1]).toHaveAttribute(
      "data-note-id",
      "new",
    );
  };

describe("route screen placeholders", () => {
  test("render their named screens", () => {
    expect.hasAssertions();

    runPlaceholderRender();
  });

  test("render note editor ids and selected collections", () => {
    expect.hasAssertions();

    runNoteFormRender();
  });
});
