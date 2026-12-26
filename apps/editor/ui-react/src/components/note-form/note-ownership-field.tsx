"use no memo";

import type { JSX } from "react";
import noteFormModule from "../../lib/note-form";

interface NoteOwnershipFieldProperties {
  readonly owned: boolean;
  readonly onChange: (isOwned: boolean) => void;
}

interface OwnershipInputProperties {
  readonly hintId: string;
  readonly inputId: string;
  readonly onChange: (isOwned: boolean) => void;
  readonly owned: boolean;
}

const { fieldInputId } = noteFormModule,
  createOwnershipChangeHandler = function createOwnershipChangeHandler(
    onChange: (isOwned: boolean) => void,
  ): (event: LockedReactChangeEvent<LockedHTMLInputElement>) => void {
    return function handleOwnershipChange(
      event: LockedReactChangeEvent<LockedHTMLInputElement>,
    ): void {
      onChange(event.target.checked);
    };
  },
  OwnershipInput = function OwnershipInput(
    properties: OwnershipInputProperties,
  ): JSX.Element {
    return (
      <input
        aria-describedby={properties.hintId}
        checked={properties.owned}
        id={properties.inputId}
        name="owned"
        onChange={createOwnershipChangeHandler(properties.onChange)}
        type="checkbox"
      />
    );
  },
  OwnershipHint = function OwnershipHint({
    hintId,
  }: {
    readonly hintId: string;
  }): JSX.Element {
    return (
      <p className="muted field-checkbox-hint" id={hintId}>
        Ownership applies to the note across the library.
      </p>
    );
  },
  NoteOwnershipField = function NoteOwnershipField(
    properties: NoteOwnershipFieldProperties,
  ): JSX.Element {
    const ownedInputId = fieldInputId("owned"),
      ownedHintId = `${ownedInputId}-hint`;
    return (
      <div className="field-block full-span">
        <label className="field-checkbox" htmlFor={ownedInputId}>
          <OwnershipInput
            hintId={ownedHintId}
            inputId={ownedInputId}
            onChange={properties.onChange}
            owned={properties.owned}
          />
          <span>I own this note</span>
        </label>
        <OwnershipHint hintId={ownedHintId} />
      </div>
    );
  };

export default NoteOwnershipField;
