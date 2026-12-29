/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports -- Picker footer renders the selection count and add buttons with their error line. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";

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
const pickerCountTextSolid = function pickerCountTextSolid(
    visibleCount: number,
    availableCount: number,
  ): string {
    if (visibleCount === availableCount) {
      return `${availableCount} notes`;
    }
    return `${visibleCount} of ${availableCount} notes`;
  },
  pickerSelectedSuffixSolid = function pickerSelectedSuffixSolid(
    selectedCount: number,
  ): string {
    if (selectedCount > 0) {
      return ` · ${selectedCount} selected`;
    }
    return "";
  },
  pickerAddLabelSolid = function pickerAddLabelSolid(
    isSingleSelect: boolean,
    selectedCount: number,
  ): string {
    if (isSingleSelect) {
      return "Use selected note";
    }
    return `Add selected (${selectedCount})`;
  },
  pickerButtonClassNameSolid = function pickerButtonClassNameSolid(
    isSingleSelect: boolean,
    isEmbedded: boolean,
  ): string {
    if (isSingleSelect || isEmbedded) {
      return " button-primary";
    }
    return "";
  },
  actionButtonLabelSolid = function actionButtonLabelSolid(
    isCloseAfter: boolean,
    properties: ShowcaseNotePickerActionsProperties,
  ): string {
    if (isCloseAfter) {
      return "Add & close";
    }
    return pickerAddLabelSolid(
      properties.singleSelect,
      properties.selectedCount,
    );
  },
  actionButtonClassNameSolid = function actionButtonClassNameSolid(
    isCloseAfter: boolean,
    properties: ShowcaseNotePickerActionsProperties,
  ): string {
    if (isCloseAfter) {
      return "button button-primary";
    }
    return `button${pickerButtonClassNameSolid(
      properties.singleSelect,
      properties.embedded,
    )}`;
  },
  PickerCount = function PickerCount(
    properties: PickerProperties,
  ): JSX.Element {
    return (
      <Show when={properties.properties.ready} fallback={<span />}>
        <p
          class="muted showcase-picker-count"
          title="The selection carries across filter changes, so you can pick notes from several collections."
        >
          {pickerCountTextSolid(
            properties.properties.visibleCount,
            properties.properties.availableCount,
          )}
          {pickerSelectedSuffixSolid(properties.properties.selectedCount)}
        </p>
      </Show>
    );
  },
  PickerAddButton = function PickerAddButton(
    properties: PickerAddButtonProperties,
  ): JSX.Element {
    return (
      <button
        class={actionButtonClassNameSolid(
          properties.isCloseAfter,
          properties.properties,
        )}
        disabled={
          !properties.properties.selectedCount || properties.properties.busy
        }
        onClick={() => {
          properties.properties.onAdd(properties.isCloseAfter);
        }}
        type="button"
      >
        {actionButtonLabelSolid(properties.isCloseAfter, properties.properties)}
      </button>
    );
  },
  PickerAddError = function PickerAddError(
    properties: PickerProperties,
  ): JSX.Element {
    return (
      <Show when={properties.properties.addError !== ""}>
        <p class="showcase-error" role="alert">
          {properties.properties.addError}
        </p>
      </Show>
    );
  },
  ShowcaseNotePickerActions = function ShowcaseNotePickerActions(
    properties: ShowcaseNotePickerActionsProperties,
  ): JSX.Element {
    return (
      <div class="showcase-picker-actions">
        <PickerCount properties={properties} />
        <div class="showcase-picker-action-buttons">
          <PickerAddButton isCloseAfter={false} properties={properties} />
          <Show when={!(properties.embedded || properties.singleSelect)}>
            <PickerAddButton isCloseAfter properties={properties} />
          </Show>
        </div>
        <PickerAddError properties={properties} />
      </div>
    );
  };

export default ShowcaseNotePickerActions;
