import type { Dispatch, SetStateAction } from "react";
import noteFormModule, { type NoteFormState } from "./note-form";

type NoteFieldChangeEvent = LockedReactChangeEvent<
  LockedHTMLInputElement | LockedHTMLTextAreaElement
>;

interface NoteFormFieldsOptions {
  readonly scrape: { readonly handleFieldEdited: (fieldName: string) => void };
  readonly setForm: Dispatch<SetStateAction<NoteFormState>>;
}

interface NoteFormFieldsHandlers {
  readonly handleFieldChange: (event: NoteFieldChangeEvent) => void;
  readonly handleOwnedChange: (isOwned: boolean) => void;
  readonly handleTagsChange: (tags: readonly string[]) => void;
}

const { isTextFieldName } = noteFormModule,
  handleNoteFieldChange = function handleNoteFieldChange(
    options: NoteFormFieldsOptions,
    event: NoteFieldChangeEvent,
  ): void {
    const { name, value } = event.target;

    if (!isTextFieldName(name)) {
      return;
    }
    options.setForm((current) => ({ ...current, [name]: value }));

    // Editing a harvested field makes the value the user's, not the page's:
    // Dropping it from the undo also drops its provenance mark.
    options.scrape.handleFieldEdited(name);
  },
  handleNoteOwnedChange = function handleNoteOwnedChange(
    options: NoteFormFieldsOptions,
    isOwned: boolean,
  ): void {
    options.setForm((current) => ({ ...current, owned: isOwned }));
  },
  handleNoteTagsChange = function handleNoteTagsChange(
    options: NoteFormFieldsOptions,
    tags: readonly string[],
  ): void {
    options.setForm((current) => ({ ...current, tags }));
  },
  createNoteFormFields = function createNoteFormFields(
    options: NoteFormFieldsOptions,
  ): NoteFormFieldsHandlers {
    return {
      handleFieldChange: (event): void => {
        handleNoteFieldChange(options, event);
      },
      handleOwnedChange: (isOwned): void => {
        handleNoteOwnedChange(options, isOwned);
      },
      handleTagsChange: (tags): void => {
        handleNoteTagsChange(options, tags);
      },
    };
  },
  noteFormFieldsModule = {
    createNoteFormFields,
  };

export default noteFormFieldsModule;
