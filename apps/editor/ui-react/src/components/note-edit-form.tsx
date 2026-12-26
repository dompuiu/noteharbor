"use no memo";

import type { JSX } from "react";
import ScrapeConflictOverlay from "./note-form/scrape-conflict-overlay";
import noteEditFormHelpersModule from "./note-edit-form-helpers";
import noteEditFormModelModule from "./note-edit-form-model";
import noteEditFormPartsModule from "./note-edit-form-parts";

type NoteEditFormProperties = Parameters<
  typeof noteEditFormModelModule.useNoteEditFormModel
>[0];

const { loadingScreen } = noteEditFormHelpersModule,
  { useNoteEditFormModel } = noteEditFormModelModule,
  { NoteEditFormImagePreviewSection, NoteEditFormPanel } =
    noteEditFormPartsModule,
  NoteEditForm = function NoteEditForm(
    properties: NoteEditFormProperties,
  ): JSX.Element {
    const model = useNoteEditFormModel(properties);
    if (model.editor.loading) {
      return loadingScreen(model.editor.isCreateMode);
    }
    return (
      <section className={model.wrapperClassName}>
        {model.editor.scrape.scrapeConflictOverlayOpen && (
          <ScrapeConflictOverlay scrape={model.editor.scrape} />
        )}
        <NoteEditFormPanel {...model} />
        <NoteEditFormImagePreviewSection {...model} />
      </section>
    );
  };

export default NoteEditForm;
