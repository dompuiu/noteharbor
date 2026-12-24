import noteIdentityFieldPartsModule from "./note-identity-field-parts";
import noteUrlFieldModule from "./note-url-field";

const { NoteIdentityFields, NoteNotesField } = noteIdentityFieldPartsModule,
  { NoteUrlField } = noteUrlFieldModule,
  noteIdentityFieldsModule = {
    NoteIdentityFields,
    NoteNotesField,
    NoteUrlField,
  };

export default noteIdentityFieldsModule;
