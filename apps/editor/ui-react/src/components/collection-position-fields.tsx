import { type JSX, type ReactNode, useId } from "react";
import type DomainTypes from "../types/domain";
import PositionPicker from "./position-picker";
import SelectField from "./select-field";
// eslint-disable-next-line unicorn/prefer-export-from -- needsPositionReference is used locally and re-exported
import noteFormModule, { type PositionMode } from "../lib/note-form";

// SelectField is still untyped, so its `options` default narrows that prop to
// `never[]`. Keep the real option shapes here and pin the boundary until the
// Field itself carries types.
interface SelectFieldOption {
  readonly label: string;
  readonly value: number | string;
}

// The destination Collection, the position inside it, and the
// "show it after saving/moving" choice. Both surfaces that put a note
// Somewhere else — the Note editor and the Table screen's Move dialog —
// Read and write the same three decisions, so they share one field group
// Instead of drifting apart.
//
// The component owns no state: the caller decides when the surface opens (and
// Therefore when the checkbox's default returns).
interface CollectionPositionFieldsProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly currentCollectionId: number | undefined;
  readonly emptyPositionMessage?: string;
  readonly onCollectionChange: (collectionId: number) => void;
  readonly onPositionModeChange: (mode: PositionMode) => void;
  readonly onPositionReferenceChange: (id: number | undefined) => void;
  readonly onShowCollectionAfterChange: (isChecked: boolean) => void;
  readonly positionError?: string;
  readonly positionLoading?: boolean;
  readonly positionMode: PositionMode;
  readonly positionNotes: readonly DomainTypes.Note[];
  readonly positionReferenceId: number | undefined;
  readonly selectedCollectionId: number | undefined;
  readonly showAfterAction: string;
  readonly showCollectionAfter: boolean;
  readonly showKeepPosition?: boolean;
}

interface PositionFieldsContentOptions {
  readonly emptyPositionMessage: string | undefined;
  readonly hasCollection: boolean;
  readonly onPositionModeChange: (mode: PositionMode) => void;
  readonly onPositionReferenceChange: (id: number | undefined) => void;
  readonly positionError: string;
  readonly positionLoading: boolean;
  readonly positionMode: PositionMode;
  readonly positionNeedsReference: boolean;
  readonly positionNotes: readonly DomainTypes.Note[];
  readonly positionOptions: readonly SelectFieldOption[];
  readonly positionReferenceId: number | undefined;
}

const { needsPositionReference } = noteFormModule,
  isPositionMode = function isPositionMode(
    value: string | number,
  ): value is PositionMode {
    if (typeof value !== "string") {
      return false;
    }
    return ["keep", "start", "end", "before", "after"].includes(value);
  },
  positionOptionsFor = function positionOptionsFor(
    isShowKeepPosition: boolean,
  ): readonly SelectFieldOption[] {
    const keepOptions: SelectFieldOption[] = [];
    if (isShowKeepPosition) {
      keepOptions.push({ label: "Keep current position", value: "keep" });
    }
    return [
      ...keepOptions,
      { label: "Start of collection", value: "start" },
      { label: "End of collection", value: "end" },
      { label: "Before a note...", value: "before" },
      { label: "After a note...", value: "after" },
    ];
  },
  positionNotesContent = function positionNotesContent(
    options: PositionFieldsContentOptions,
  ): ReactNode {
    const {
      emptyPositionMessage,
      onPositionModeChange,
      onPositionReferenceChange,
      positionMode,
      positionNeedsReference,
      positionNotes,
      positionOptions,
      positionReferenceId,
    } = options;
    if (positionNotes.length > 0) {
      return (
        <div className="field-block full-span">
          <span>Position in collection</span>
          <SelectField
            ariaLabel="Position in collection"
            listboxLabel={undefined}
            onChange={(value) => {
              if (isPositionMode(value)) {
                onPositionModeChange(value);
              }
            }}
            options={positionOptions}
            value={positionMode}
          />
          {positionNeedsReference && positionReferenceId === undefined && (
            <p className="error-text">
              Select a reference note from the list below.
            </p>
          )}
          {positionNeedsReference && (
            <PositionPicker
              key={positionMode}
              notes={positionNotes}
              onSelect={(id) => {
                onPositionReferenceChange(id);
              }}
              selectedId={positionReferenceId}
            />
          )}
        </div>
      );
    }
    if (emptyPositionMessage !== undefined && emptyPositionMessage.length > 0) {
      return (
        <p className="muted field-block full-span">{emptyPositionMessage}</p>
      );
    }
    return undefined;
  },
  positionFieldsContent = function positionFieldsContent(
    options: PositionFieldsContentOptions,
  ): ReactNode {
    const { hasCollection, positionError, positionLoading } = options;
    if (!hasCollection) {
      return (
        <p className="muted field-block full-span">
          Select a collection to set the note’s position and save.
        </p>
      );
    }
    if (positionLoading) {
      return <p className="muted field-block full-span">Loading notes…</p>;
    }
    if (positionError) {
      return (
        <p className="error-text field-block full-span">{positionError}</p>
      );
    }
    return positionNotesContent(options);
  },
  CollectionPositionFields = function CollectionPositionFields({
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
  }: CollectionPositionFieldsProperties): JSX.Element {
    const checkboxId = useId(),
      targetCollection =
        collections.find(
          (collection) => collection.id === selectedCollectionId,
        ) ?? undefined,
      hasCollection =
        selectedCollectionId !== undefined &&
        String(selectedCollectionId) !== "",
      isChoosingDifferentCollection =
        hasCollection && selectedCollectionId !== currentCollectionId,
      positionNeedsReference = needsPositionReference(positionMode),
      collectionOptions: SelectFieldOption[] = collections.map((collection) => {
        const returnValue = {
          label: collection.name,
          value: collection.id,
        };
        return returnValue;
      }),
      positionOptions = positionOptionsFor(showKeepPosition),
      content = positionFieldsContent({
        emptyPositionMessage,
        hasCollection,
        onPositionModeChange,
        onPositionReferenceChange,
        positionError,
        positionLoading,
        positionMode,
        positionNeedsReference,
        positionNotes,
        positionOptions,
        positionReferenceId,
      });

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
            disabled={!isChoosingDifferentCollection}
            id={checkboxId}
            onChange={(
              event: LockedReactChangeEvent<LockedHTMLInputElement>,
            ) => {
              onShowCollectionAfterChange(event.target.checked);
            }}
            type="checkbox"
          />
          <span>
            Show {targetCollection?.name ?? "the collection"} after{" "}
            {showAfterAction}
          </span>
        </label>
      </>
    );
  },
  collectionPositionFieldsModule = {
    CollectionPositionFields,
    needsPositionReference,
  };

export default collectionPositionFieldsModule;
