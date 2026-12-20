interface ShowcaseNotePickerActionsProps {
  addError: string;
  availableCount: number;
  busy: boolean;
  embedded: boolean;
  ready: boolean;
  selectedCount: number;
  singleSelect: boolean;
  visibleCount: number;
  onAdd: (closeAfter: boolean) => void;
}

// The picker footer: the count (with the selection carried across filters)
// And the add buttons.
export const ShowcaseNotePickerActions = function ShowcaseNotePickerActions({
  addError,
  availableCount,
  busy,
  embedded,
  ready,
  selectedCount,
  singleSelect,
  visibleCount,
  onAdd,
}: ShowcaseNotePickerActionsProps) {
  let count, content, resolvedClassName, content2;
  if (visibleCount === availableCount) {
    count = `${availableCount} notes`;
  } else {
    count = `${visibleCount} of ${availableCount} notes`;
  }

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
  } else {
    content = <span />;
  }

  if (singleSelect || embedded) {
    resolvedClassName = " button-primary";
  } else {
    resolvedClassName = "";
  }

  if (singleSelect) {
    content2 = "Use selected note";
  } else {
    content2 = `Add selected (${selectedCount})`;
  }
  return (
    <div className="showcase-picker-actions">
      {content}
      <div className="showcase-picker-action-buttons">
        <button
          className={`button${resolvedClassName}`}
          disabled={!selectedCount || busy}
          onClick={() => onAdd(false)}
          type="button"
        >
          {content2}
        </button>
        {!(embedded || singleSelect) && (
          <button
            className="button button-primary"
            disabled={!selectedCount || busy}
            onClick={() => onAdd(true)}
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
