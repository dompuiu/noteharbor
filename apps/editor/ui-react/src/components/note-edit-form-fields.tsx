"use no memo";

import type { ComponentProps, JSX } from "react";
import noteEditFormSectionsModule from "./note-edit-form-sections";

type NoteEditorFormFieldsProperties = Parameters<
  typeof noteEditFormSectionsModule.NoteIdentitySection
>[0];
type FormAttributes = Omit<ComponentProps<"form">, "children" | "ref">;

const {
    NoteIdentitySection,
    NoteImagesSection,
    NoteNotesSection,
    NoteOwnershipSection,
    NotePositionSection,
    NoteTagsSectionView,
    NoteUrlSection,
  } = noteEditFormSectionsModule,
  createFormSubmitHandler = function createFormSubmitHandler(
    handleSubmit: (
      event: LockedReactFormEvent<LockedHTMLFormElement>,
    ) => Promise<void>,
  ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => void {
    return function handleFormSubmit(
      event: LockedReactFormEvent<LockedHTMLFormElement>,
    ): void {
      void handleSubmit(event);
    };
  },
  createFormElementReferenceSetter = function createFormElementReferenceSetter(
    reference: LockedReferenceObject<LockedHTMLFormElement | null>,
  ): (element: LockedHTMLFormElement | null) => void {
    return function setFormElement(
      element: LockedHTMLFormElement | null,
    ): void {
      Reflect.set(reference, "current", element);
    };
  },
  buildFormAttributes = function buildFormAttributes(
    editor: NoteEditorFormFieldsProperties["editor"],
  ): FormAttributes {
    return {
      "aria-busy": editor.saving || undefined,
      autoComplete: "off",
      id: "edit-note-form",
      onSubmit: createFormSubmitHandler(editor.handleSubmit),
    };
  },
  NoteEditorFormFields = function NoteEditorFormFields(
    properties: NoteEditorFormFieldsProperties,
  ): JSX.Element {
    return (
      <form
        className="form-grid"
        {...buildFormAttributes(properties.editor)}
        ref={createFormElementReferenceSetter(properties.editor.formElementRef)}
      >
        <NoteIdentitySection {...properties} />
        <NoteUrlSection {...properties} />
        <NoteNotesSection {...properties} />
        <NoteOwnershipSection {...properties} />
        <NoteImagesSection {...properties} />
        <NoteTagsSectionView {...properties} />
        <NotePositionSection {...properties} />
      </form>
    );
  };

export default NoteEditorFormFields;
