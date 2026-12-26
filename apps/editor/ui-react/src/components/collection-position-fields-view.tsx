"use no memo";

import type { JSX, ReactNode } from "react";
import type CollectionPositionFieldsTypes from "./collection-position-fields.types";
import type { PositionMode } from "../lib/note-form";
import PositionPicker from "./position-picker";
import SelectField from "./select-field";
import collectionPositionFieldsModelModule from "./collection-position-fields-model";

type CollectionCheckboxProperties =
  CollectionPositionFieldsTypes["CollectionCheckboxProperties"];
type CollectionPositionFieldsProperties =
  CollectionPositionFieldsTypes["CollectionPositionFieldsProperties"];
type CollectionSelectBlockProperties =
  CollectionPositionFieldsTypes["CollectionSelectBlockProperties"];
type PositionContentProperties =
  CollectionPositionFieldsTypes["PositionContentProperties"];
type PositionFieldsContentOptions =
  CollectionPositionFieldsTypes["PositionFieldsContentOptions"];

const {
    createCheckboxHandler,
    createCollectionSelectHandler,
    useCollectionPositionModel,
  } = collectionPositionFieldsModelModule,
  isPositionMode = function isPositionMode(
    value: string | number,
  ): value is PositionMode {
    if (typeof value !== "string") {
      return false;
    }
    return ["keep", "start", "end", "before", "after"].includes(value);
  },
  PositionSelectField = function PositionSelectField({
    options,
  }: PositionContentProperties): JSX.Element {
    return (
      <SelectField
        ariaLabel="Position in collection"
        listboxLabel={undefined}
        onChange={(value) => {
          if (isPositionMode(value)) {
            options.onPositionModeChange(value);
          }
        }}
        options={options.positionOptions}
        value={options.positionMode}
      />
    );
  },
  PositionReferenceWarning = function PositionReferenceWarning({
    options,
  }: PositionContentProperties): JSX.Element | undefined {
    if (
      !options.positionNeedsReference ||
      options.positionReferenceId !== undefined
    ) {
      return undefined;
    }
    return (
      <p className="error-text">Select a reference note from the list below.</p>
    );
  },
  PositionReferencePicker = function PositionReferencePicker({
    options,
  }: PositionContentProperties): JSX.Element | undefined {
    if (!options.positionNeedsReference) {
      return undefined;
    }
    return (
      <PositionPicker
        key={options.positionMode}
        notes={options.positionNotes}
        onSelect={(id) => {
          options.onPositionReferenceChange(id);
        }}
        selectedId={options.positionReferenceId}
      />
    );
  },
  PositionEmptyMessage = function PositionEmptyMessage({
    options,
  }: PositionContentProperties): JSX.Element | undefined {
    if (
      options.emptyPositionMessage === undefined ||
      options.emptyPositionMessage.length === 0
    ) {
      return undefined;
    }
    return (
      <p className="muted field-block full-span">
        {options.emptyPositionMessage}
      </p>
    );
  },
  PositionNotesContent = function PositionNotesContent({
    options,
  }: PositionContentProperties): JSX.Element | undefined {
    if (options.positionNotes.length === 0) {
      return <PositionEmptyMessage options={options} />;
    }
    return (
      <div className="field-block full-span">
        <span>Position in collection</span>
        <PositionSelectField options={options} />
        <PositionReferenceWarning options={options} />
        <PositionReferencePicker options={options} />
      </div>
    );
  },
  NoCollectionPositionMessage =
    function NoCollectionPositionMessage(): JSX.Element {
      return (
        <p className="muted field-block full-span">
          Select a collection to set the note’s position and save.
        </p>
      );
    },
  PositionErrorMessage = function PositionErrorMessage({
    message,
  }: {
    readonly message: string;
  }): JSX.Element {
    return <p className="error-text field-block full-span">{message}</p>;
  },
  positionStatusMessage = function positionStatusMessage(
    options: PositionFieldsContentOptions,
  ): JSX.Element | undefined {
    if (!options.hasCollection) {
      return <NoCollectionPositionMessage />;
    }
    if (options.positionLoading) {
      return <p className="muted field-block full-span">Loading notes…</p>;
    }
    if (options.positionError) {
      return <PositionErrorMessage message={options.positionError} />;
    }
    return undefined;
  },
  positionFieldsContent = function positionFieldsContent(
    options: PositionFieldsContentOptions,
  ): ReactNode {
    const status = positionStatusMessage(options);
    if (status !== undefined) {
      return status;
    }
    return <PositionNotesContent options={options} />;
  },
  CollectionSelectBlock = function CollectionSelectBlock({
    collectionOptions,
    properties,
  }: CollectionSelectBlockProperties): JSX.Element {
    return (
      <div className="field-block full-span">
        <span>Collection</span>
        <SelectField
          ariaLabel="Collection"
          listboxLabel={undefined}
          onChange={createCollectionSelectHandler(
            properties.onCollectionChange,
          )}
          options={collectionOptions}
          placeholder="Select a collection"
          value={properties.selectedCollectionId ?? ""}
        />
      </div>
    );
  },
  CollectionPositionCheckbox = function CollectionPositionCheckbox(
    options: CollectionCheckboxProperties,
  ): JSX.Element {
    const change = createCheckboxHandler(options.onShowCollectionAfterChange);
    return (
      <label className="field-checkbox full-span" htmlFor={options.checkboxId}>
        <input
          checked={options.showCollectionAfter}
          disabled={!options.isChoosingDifferentCollection}
          id={options.checkboxId}
          onChange={change}
          type="checkbox"
        />
        <span>
          Show {options.selectedCollectionName} after {options.showAfterAction}
        </span>
      </label>
    );
  },
  CollectionPositionFields = function CollectionPositionFields(
    properties: CollectionPositionFieldsProperties,
  ): JSX.Element {
    type CollectionPositionModel =
      CollectionPositionFieldsTypes["CollectionPositionModel"];
    const model: CollectionPositionModel =
      useCollectionPositionModel(properties);
    return (
      <>
        <CollectionSelectBlock
          collectionOptions={model.collectionOptions}
          properties={properties}
        />
        {positionFieldsContent(model.contentOptions)}
        <CollectionPositionCheckbox {...model.checkboxOptions} />
      </>
    );
  },
  collectionPositionFieldsViewModule = {
    CollectionPositionFields,
  };

export default collectionPositionFieldsViewModule;
