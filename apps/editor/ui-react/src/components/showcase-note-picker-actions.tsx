"use no memo";

import type { JSX } from "react";

interface ShowcaseNotePickerActionsProperties {
  readonly addError: string;
  readonly availableCount: number;
  readonly busy: boolean;
  readonly embedded: boolean;
  readonly ready: boolean;
  readonly selectedCount: number;
  readonly singleSelect: boolean;
  readonly visibleCount: number;
  readonly onAdd: (isCloseAfter: boolean) => void;
}

interface PickerAddButtonProperties {
  readonly isCloseAfter: boolean;
  readonly properties: ShowcaseNotePickerActionsProperties;
}

interface PickerProperties {
  readonly properties: ShowcaseNotePickerActionsProperties;
}

// The picker footer: the count (with the selection carried across filters)
// And the add buttons.
const pickerCountText = function pickerCountText(
    visibleCount: number,
    availableCount: number,
  ): string {
    if (visibleCount === availableCount) {
      return `${availableCount} notes`;
    }
    return `${visibleCount} of ${availableCount} notes`;
  },
  pickerAddLabel = function pickerAddLabel(
    isSingleSelect: boolean,
    selectedCount: number,
  ): string {
    if (isSingleSelect) {
      return "Use selected note";
    }
    return `Add selected (${selectedCount})`;
  },
  pickerButtonClassName = function pickerButtonClassName(
    isSingleSelect: boolean,
    isEmbedded: boolean,
  ): string {
    if (isSingleSelect || isEmbedded) {
      return " button-primary";
    }
    return "";
  },
  actionButtonLabel = function actionButtonLabel(
    isCloseAfter: boolean,
    properties: ShowcaseNotePickerActionsProperties,
  ): string {
    if (isCloseAfter) {
      return "Add & close";
    }
    return pickerAddLabel(properties.singleSelect, properties.selectedCount);
  },
  actionButtonClassName = function actionButtonClassName(
    isCloseAfter: boolean,
    properties: ShowcaseNotePickerActionsProperties,
  ): string {
    if (isCloseAfter) {
      return "button button-primary";
    }
    return `button${pickerButtonClassName(
      properties.singleSelect,
      properties.embedded,
    )}`;
  },
  PickerCount = function PickerCount({
    properties,
  }: PickerProperties): JSX.Element {
    if (!properties.ready) {
      return <span />;
    }
    return (
      <p
        className="muted showcase-picker-count"
        title="The selection carries across filter changes, so you can pick notes from several collections."
      >
        {pickerCountText(properties.visibleCount, properties.availableCount)}
        {Boolean(properties.selectedCount) &&
          ` · ${properties.selectedCount} selected`}
      </p>
    );
  },
  PickerAddButton = function PickerAddButton({
    isCloseAfter,
    properties,
  }: PickerAddButtonProperties): JSX.Element {
    return (
      <button
        className={actionButtonClassName(isCloseAfter, properties)}
        disabled={!properties.selectedCount || properties.busy}
        onClick={() => {
          properties.onAdd(isCloseAfter);
        }}
        type="button"
      >
        {actionButtonLabel(isCloseAfter, properties)}
      </button>
    );
  },
  PickerAddError = function PickerAddError({
    properties,
  }: PickerProperties): JSX.Element | undefined {
    if (properties.addError === "") {
      return undefined;
    }
    return (
      <p className="showcase-error" role="alert">
        {properties.addError}
      </p>
    );
  },
  ShowcaseNotePickerActions = function ShowcaseNotePickerActions(
    properties: ShowcaseNotePickerActionsProperties,
  ): JSX.Element {
    return (
      <div className="showcase-picker-actions">
        <PickerCount properties={properties} />
        <div className="showcase-picker-action-buttons">
          <PickerAddButton isCloseAfter={false} properties={properties} />
          {!(properties.embedded || properties.singleSelect) && (
            <PickerAddButton isCloseAfter properties={properties} />
          )}
        </div>
        <PickerAddError properties={properties} />
      </div>
    );
  };

export default ShowcaseNotePickerActions;
