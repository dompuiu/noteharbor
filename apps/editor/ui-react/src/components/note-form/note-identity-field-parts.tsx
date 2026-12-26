"use no memo";

import type { ChangeEventHandler, JSX, MouseEventHandler } from "react";
import noteFormModule, {
  type NoteFormState,
  type TextFieldName,
} from "../../lib/note-form";
import FieldLabel from "./field-label";

interface NoteIdentityFieldsProperties {
  readonly firstFieldRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly form: NoteFormState;
  readonly onChange: ChangeEventHandler<
    LockedHTMLInputElement | LockedHTMLTextAreaElement
  >;
  readonly onContextMenu: MouseEventHandler<
    LockedHTMLInputElement | LockedHTMLTextAreaElement
  >;
  readonly scrapedFieldSource: (fieldName: string) => string;
}

interface NoteNotesFieldProperties {
  readonly form: NoteFormState;
  readonly onChange: ChangeEventHandler<
    LockedHTMLInputElement | LockedHTMLTextAreaElement
  >;
  readonly onContextMenu: MouseEventHandler<
    LockedHTMLInputElement | LockedHTMLTextAreaElement
  >;
  readonly scrapedFieldSource: (fieldName: string) => string;
}

interface IdentityFieldProperties {
  readonly field: NoteIdentityFieldsProperties;
  readonly label: string;
  readonly name: TextFieldName;
}

interface IdentityFieldLabelProperties {
  readonly htmlFor: string;
  readonly label: string;
  readonly scrapedFrom: string;
  readonly sourceId: string;
}

interface IdentityFieldInputProperties {
  readonly describedBy: string | undefined;
  readonly field: NoteIdentityFieldsProperties;
  readonly inputId: string;
  readonly name: TextFieldName;
}

interface IdentityTextInputProperties {
  readonly describedBy: string | undefined;
  readonly field: NoteIdentityFieldsProperties;
  readonly inputId: string;
  readonly name: TextFieldName;
}

interface IdentityFieldView {
  readonly input: IdentityFieldInputProperties;
  readonly label: IdentityFieldLabelProperties;
}

interface NotesTextareaProperties extends NoteNotesFieldProperties {
  readonly describedBy: string | undefined;
}

interface NoteNotesFieldView {
  readonly describedBy: string | undefined;
  readonly inputId: string;
  readonly labelProperties: IdentityFieldLabelProperties;
  readonly scrapedFrom: string;
}

const { NOTE_FIELD_LABELS, NOTE_TEXT_FIELD_NAMES, fieldInputId } =
    noteFormModule,
  IDENTITY_FIELDS = NOTE_TEXT_FIELD_NAMES.filter(
    (name) => name !== "url" && name !== "notes",
  ).map((name: TextFieldName): readonly [TextFieldName, string] => {
    const returnValue: readonly [TextFieldName, string] = [
      name,
      NOTE_FIELD_LABELS[name],
    ];
    return returnValue;
  }),
  resolveAriaDescribedby = function resolveAriaDescribedby(
    scrapedFrom: string,
    sourceId: string,
  ): string | undefined {
    if (scrapedFrom.length > 0) {
      return sourceId;
    }
    return undefined;
  },
  createIdentityInputReferenceSetter =
    function createIdentityInputReferenceSetter(
      name: TextFieldName,
      firstFieldReference: LockedReferenceObject<LockedHTMLInputElement | null>,
    ): (element: LockedHTMLInputElement | null) => void {
      return function setIdentityInputReference(
        element: LockedHTMLInputElement | null,
      ): void {
        if (name === "denomination") {
          Reflect.set(firstFieldReference, "current", element);
        }
      };
    },
  IdentityFieldLabel = function IdentityFieldLabel(
    properties: IdentityFieldLabelProperties,
  ): JSX.Element {
    return (
      <FieldLabel
        htmlFor={properties.htmlFor}
        label={properties.label}
        scrapedFrom={properties.scrapedFrom}
        sourceId={properties.sourceId}
      />
    );
  },
  IdentityTextInput = function IdentityTextInput(
    properties: IdentityTextInputProperties,
  ): JSX.Element {
    return (
      <input
        aria-describedby={properties.describedBy}
        autoComplete="off"
        data-note-editor-context-field="true"
        id={properties.inputId}
        name={properties.name}
        onChange={properties.field.onChange}
        onContextMenu={properties.field.onContextMenu}
        ref={createIdentityInputReferenceSetter(
          properties.name,
          properties.field.firstFieldRef,
        )}
        value={properties.field.form[properties.name]}
      />
    );
  },
  buildIdentityFieldInputProperties =
    function buildIdentityFieldInputProperties(
      properties: IdentityFieldProperties,
      inputId: string,
      describedBy: string | undefined,
    ): IdentityFieldInputProperties {
      return {
        describedBy,
        field: properties.field,
        inputId,
        name: properties.name,
      };
    },
  buildIdentityFieldView = function buildIdentityFieldView(
    properties: IdentityFieldProperties,
  ): IdentityFieldView {
    const inputId = fieldInputId(properties.name),
      sourceId = `${inputId}-source`,
      scrapedFrom = properties.field.scrapedFieldSource(properties.name);
    return {
      input: buildIdentityFieldInputProperties(
        properties,
        inputId,
        resolveAriaDescribedby(scrapedFrom, sourceId),
      ),
      label: {
        htmlFor: inputId,
        label: properties.label,
        scrapedFrom,
        sourceId,
      },
    };
  },
  IdentityField = function IdentityField(
    properties: IdentityFieldProperties,
  ): JSX.Element {
    const view = buildIdentityFieldView(properties);
    return (
      <div className="field-block">
        <IdentityFieldLabel {...view.label} />
        <IdentityTextInput {...view.input} />
      </div>
    );
  },
  NoteIdentityFields = function NoteIdentityFields(
    properties: NoteIdentityFieldsProperties,
  ): JSX.Element {
    return (
      <>
        {IDENTITY_FIELDS.map(([name, label]) => {
          const returnValue = (
            <IdentityField
              field={properties}
              key={name}
              label={label}
              name={name}
            />
          );
          return returnValue;
        })}
      </>
    );
  },
  createNotesFieldView = function createNotesFieldView(
    properties: NoteNotesFieldProperties,
  ): NoteNotesFieldView {
    const inputId = fieldInputId("notes"),
      sourceId = `${inputId}-source`,
      scrapedFrom = properties.scrapedFieldSource("notes");
    return {
      describedBy: resolveAriaDescribedby(scrapedFrom, sourceId),
      inputId,
      labelProperties: {
        htmlFor: inputId,
        label: "Notes",
        scrapedFrom,
        sourceId,
      },
      scrapedFrom,
    };
  },
  NotesTextarea = function NotesTextarea(
    properties: NotesTextareaProperties,
  ): JSX.Element {
    return (
      <textarea
        aria-describedby={properties.describedBy}
        autoComplete="off"
        className="note-textarea"
        data-note-editor-context-field="true"
        id={fieldInputId("notes")}
        name="notes"
        onChange={properties.onChange}
        onContextMenu={properties.onContextMenu}
        rows={4}
        value={properties.form.notes}
      />
    );
  },
  NoteNotesField = function NoteNotesField(
    properties: NoteNotesFieldProperties,
  ): JSX.Element {
    const view = createNotesFieldView(properties);
    return (
      <div className="field-block full-span">
        <FieldLabel {...view.labelProperties} />
        <NotesTextarea {...properties} describedBy={view.describedBy} />
      </div>
    );
  },
  noteIdentityFieldPartsModule = {
    NoteIdentityFields,
    NoteNotesField,
  };

export default noteIdentityFieldPartsModule;
