import type { JSX } from "react";
import noteFormModule from "../../lib/note-form";

interface NoteOwnershipFieldProperties {
  readonly owned: boolean;
  readonly onChange: (isOwned: boolean) => void;
}

const { fieldInputId } = noteFormModule,
  NoteOwnershipField = function NoteOwnershipField({
    owned,
    onChange,
  }: NoteOwnershipFieldProperties): JSX.Element {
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
            onChange={(
              event: LockedReactChangeEvent<LockedHTMLInputElement>,
            ) => {
              onChange(event.target.checked);
            }}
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
