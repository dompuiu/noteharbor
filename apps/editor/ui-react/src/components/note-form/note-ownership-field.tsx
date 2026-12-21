import noteFormModule from "../../lib/note-form";

interface NoteOwnershipFieldProperties {
  owned: boolean;
  onChange: (isOwned: boolean) => void;
}

const { fieldInputId } = noteFormModule,
  NoteOwnershipField = function NoteOwnershipField({
    owned,
    onChange,
  }: NoteOwnershipFieldProperties) {
    const ownedInputId = fieldInputId("owned"),
      ownedHintId = `${ownedInputId}-hint`;

    return (
      <div className="field-block full-span">
        {/* Ownership belongs to the Note itself, not to any one Showcase,
          so the label says nothing about where it appears. */}
        <label className="field-checkbox" htmlFor={ownedInputId}>
          <input
            aria-describedby={ownedHintId}
            checked={owned}
            id={ownedInputId}
            name="owned"
            onChange={(event) => onChange(event.target.checked)}
            type="checkbox"
          />
          <span>I own this note</span>
        </label>
        <p className="muted field-checkbox-hint" id={ownedHintId}>
          Ownership applies to the note across the library.
        </p>
      </div>
    );
  };

export default NoteOwnershipField;
