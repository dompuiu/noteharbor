import type { Dispatch, SetStateAction } from "react";
import noteFormModule, { type NoteFormState } from "./note-form";

interface NoteFormFieldsOptions {
  readonly scrape: { readonly handleFieldEdited: (fieldName: string) => void };
  readonly setForm: Dispatch<SetStateAction<NoteFormState>>;
}

interface NoteFormFieldsHandlers {
  readonly handleFieldChange: (
    event: LockedReactChangeEvent<
      LockedHTMLInputElement | LockedHTMLTextAreaElement
    >,
  ) => void;
  readonly handleOwnedChange: (isOwned: boolean) => void;
  readonly handleTagsChange: (tags: readonly string[]) => void;
}

const { isTextFieldName } = noteFormModule,
  createNoteFormFields = function createNoteFormFields({
    scrape,
    setForm,
  }: NoteFormFieldsOptions): NoteFormFieldsHandlers {
    const handleFieldChange = function handleFieldChange(
        event: LockedReactChangeEvent<
          LockedHTMLInputElement | LockedHTMLTextAreaElement
        >,
      ): void {
        const { name, value } = event.target;

        if (!isTextFieldName(name)) {
          return;
        }

        setForm((current) => ({ ...current, [name]: value }));

        // Editing a harvested field makes the value the user's, not the page's:
        // Dropping it from the undo also drops its provenance mark.
        scrape.handleFieldEdited(name);
      },
      handleOwnedChange = function handleOwnedChange(isOwned: boolean): void {
        setForm((current) => ({ ...current, owned: isOwned }));
      },
      handleTagsChange = function handleTagsChange(
        tags: readonly string[],
      ): void {
        setForm((current) => ({ ...current, tags }));
      };

    return {
      handleFieldChange,
      handleOwnedChange,
      handleTagsChange,
    };
  },
  noteFormFieldsModule = {
    createNoteFormFields,
  };

export default noteFormFieldsModule;
