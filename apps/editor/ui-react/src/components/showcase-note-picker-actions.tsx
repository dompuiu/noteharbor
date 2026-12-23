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
  ShowcaseNotePickerActions = function ShowcaseNotePickerActions({
    addError,
    availableCount,
    busy,
    embedded,
    ready,
    selectedCount,
    singleSelect,
    visibleCount,
    onAdd,
  }: ShowcaseNotePickerActionsProperties): JSX.Element {
    const count = pickerCountText(visibleCount, availableCount),
      resolvedClassName = pickerButtonClassName(singleSelect, embedded),
      content2 = pickerAddLabel(singleSelect, selectedCount);

    let content = <span />;
    if (ready) {
      content = (
        <p
          className="muted showcase-picker-count"
          title="The selection carries across filter changes, so you can pick notes from several collections."
        >
          {count}
          {Boolean(selectedCount) && ` · ${selectedCount} selected`}
        </p>
      );
    }

    return (
      <div className="showcase-picker-actions">
        {content}
        <div className="showcase-picker-action-buttons">
          <button
            className={`button${resolvedClassName}`}
            disabled={!selectedCount || busy}
            onClick={() => {
              onAdd(false);
            }}
            type="button"
          >
            {content2}
          </button>
          {!(embedded || singleSelect) && (
            <button
              className="button button-primary"
              disabled={!selectedCount || busy}
              onClick={() => {
                onAdd(true);
              }}
              type="button"
            >
              Add &amp; close
            </button>
          )}
        </div>

        {Boolean(addError) && (
          <p className="showcase-error" role="alert">
            {addError}
          </p>
        )}
      </div>
    );
  };

export default ShowcaseNotePickerActions;
