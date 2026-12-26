"use no memo";

import type UseNoteFormModelTypes from "./use-note-form-model-types";
import type UseNoteFormResult from "./use-note-form-types";
import noteFormActionsModule from "./use-note-form-actions";
import noteFormModelModule from "./use-note-form-model";
import noteFormResultModule from "./use-note-form-result";

type UseNoteFormOptions = UseNoteFormModelTypes["UseNoteFormOptions"];

const { createNoteFormResult } = noteFormResultModule,
  { useNoteFormHandlers } = noteFormActionsModule,
  {
    createEditorSnapshot,
    useNoteFormEffects,
    useNoteFormResources,
    useNoteFormSetup,
  } = noteFormModelModule,
  useNoteForm = function useNoteForm(
    options: UseNoteFormOptions,
  ): UseNoteFormResult {
    const setup = useNoteFormSetup(options),
      resources = useNoteFormResources(setup),
      editorSnapshot = createEditorSnapshot(setup, resources),
      dirtyState = useNoteFormEffects(editorSnapshot, setup, resources),
      handlers = useNoteFormHandlers(setup, resources, {
        dirtyState,
        editorSnapshot,
      });
    return {
      ...createNoteFormResult({ dirtyState, handlers, setup }),
      firstFieldRef: setup.firstFieldReference,
      formElementRef: setup.formElementReference,
      images: resources.images,
      placement: resources.placement,
      scrape: resources.scrape,
    };
  };

export default useNoteForm;
