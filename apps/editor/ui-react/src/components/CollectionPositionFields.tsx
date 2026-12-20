import type { Collection, Note } from "../types/domain";
import type { PositionMode } from "../lib/noteForm";
import { PositionPicker } from "./PositionPicker";
import type { ChangeEvent as ReactChangeEvent } from "react";
import { SelectField } from "./SelectField";
import { useId } from "react";
// eslint-disable-next-line unicorn/prefer-export-from -- needsPositionReference is used locally and re-exported
import { needsPositionReference } from "../lib/noteForm";

export type { PositionMode } from "../lib/noteForm";

// SelectField is still untyped, so its `options` default narrows that prop to
// `never[]`. Keep the real option shapes here and pin the boundary until the
// Field itself carries types.
interface SelectFieldOption {
  label: string;
  value: number | string;
}

// The destination Collection, the position inside it, and the
// "show it after saving/moving" choice. Both surfaces that put a note
// Somewhere else — the Note editor and the Table screen's Move dialog —
// Read and write the same three decisions, so they share one field group
// Instead of drifting apart.
//
// The component owns no state: the caller decides when the surface opens (and
// Therefore when the checkbox's default returns).
interface CollectionPositionFieldsProps {
  collections: Collection[];
  currentCollectionId: number | undefined;
  emptyPositionMessage?: string;
  onCollectionChange: (collectionId: number) => void;
  onPositionModeChange: (mode: PositionMode) => void;
  onPositionReferenceChange: (id: number | undefined) => void;
  onShowCollectionAfterChange: (checked: boolean) => void;
  positionError?: string;
  positionLoading?: boolean;
  positionMode: PositionMode;
  positionNotes: Note[];
  positionReferenceId: number | undefined;
  selectedCollectionId: number | undefined;
  showAfterAction: string;
  showCollectionAfter: boolean;
  showKeepPosition?: boolean;
}

const CollectionPositionFields = function CollectionPositionFields({
  collections,
  currentCollectionId,
  emptyPositionMessage,
  onCollectionChange,
  onPositionModeChange,
  onPositionReferenceChange,
  onShowCollectionAfterChange,
  positionError = "",
  positionLoading = false,
  positionMode,
  positionNotes,
  positionReferenceId,
  selectedCollectionId,
  showAfterAction,
  showCollectionAfter,
  showKeepPosition = false,
}: CollectionPositionFieldsProps) {
  const checkboxId = useId(),
    targetCollection =
      collections.find(
        (collection) => collection.id === selectedCollectionId,
      ) ?? undefined,
    hasCollection =
      selectedCollectionId != undefined && String(selectedCollectionId) !== "",
    choosingDifferentCollection =
      hasCollection && selectedCollectionId !== currentCollectionId,
    positionNeedsReference = needsPositionReference(positionMode),
    collectionOptions: SelectFieldOption[] = collections.map((collection) => ({
      label: collection.name,
      value: collection.id,
    }));
  let positionOptions: SelectFieldOption[],
    value2: SelectFieldOption[],
    content;

  if (showKeepPosition) {
    value2 = [{ label: "Keep current position", value: "keep" }];
  } else {
    value2 = [];
  }
  positionOptions = [
    ...value2,
    { label: "Start of collection", value: "start" },
    { label: "End of collection", value: "end" },
    { label: "Before a note...", value: "before" },
    { label: "After a note...", value: "after" },
  ];

  if (!hasCollection) {
    content = (
      <p className="muted field-block full-span">
        Select a collection to set the note’s position and save.
      </p>
    );
  } else if (positionLoading) {
    content = <p className="muted field-block full-span">Loading notes…</p>;
  } else if (positionError) {
    content = (
      <p className="error-text field-block full-span">{positionError}</p>
    );
  } else if (positionNotes.length > 0) {
    content = (
      <div className="field-block full-span">
        <span>Position in collection</span>
        <SelectField
          ariaLabel="Position in collection"
          listboxLabel={undefined}
          onChange={(value) => {
            if (typeof value === "string") {
              onPositionModeChange(value as PositionMode);
            }
          }}
          options={positionOptions}
          value={positionMode}
        />
        {Boolean(
          positionNeedsReference && positionReferenceId == undefined,
        ) && (
          <p className="error-text">
            Select a reference note from the list below.
          </p>
        )}
        {Boolean(positionNeedsReference) && (
          <PositionPicker
            key={positionMode}
            notes={positionNotes}
            onSelect={(id) => onPositionReferenceChange(id)}
            selectedId={positionReferenceId}
          />
        )}
      </div>
    );
  } else if (emptyPositionMessage) {
    content = (
      <p className="muted field-block full-span">{emptyPositionMessage}</p>
    );
  } else {
    content = undefined;
  }
  return (
    <>
      <div className="field-block full-span">
        <span>Collection</span>
        <SelectField
          ariaLabel="Collection"
          listboxLabel={undefined}
          onChange={(value) => {
            if (typeof value === "number") {
              onCollectionChange(value);
            }
          }}
          options={collectionOptions}
          placeholder="Select a collection"
          value={selectedCollectionId ?? ""}
        />
      </div>
      {content}
      <label className="field-checkbox full-span" htmlFor={checkboxId}>
        <input
          checked={showCollectionAfter}
          disabled={!choosingDifferentCollection}
          id={checkboxId}
          onChange={(event: ReactChangeEvent<HTMLInputElement>) =>
            onShowCollectionAfterChange(event.target.checked)
          }
          type="checkbox"
        />
        <span>
          Show {targetCollection?.name ?? "the collection"} after{" "}
          {showAfterAction}
        </span>
      </label>
    </>
  );
};

export { CollectionPositionFields, needsPositionReference };
