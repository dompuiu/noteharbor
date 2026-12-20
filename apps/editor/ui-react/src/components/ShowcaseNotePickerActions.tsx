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
  const count =
    visibleCount === availableCount
      ? `${availableCount} notes`
      : `${visibleCount} of ${availableCount} notes`;

  return (
    <div className="showcase-picker-actions">
      {ready ? (
        <p
          className="muted showcase-picker-count"
          title="The selection carries across filter changes, so you can pick notes from several collections."
        >
          {count}
          {selectedCount ? ` · ${selectedCount} selected` : ""}
        </p>
      ) : (
        <span />
      )}
      <div className="showcase-picker-action-buttons">
        <button
          className={`button${singleSelect || embedded ? " button-primary" : ""}`}
          disabled={!selectedCount || busy}
          onClick={() => onAdd(false)}
          type="button"
        >
          {singleSelect
            ? "Use selected note"
            : `Add selected (${selectedCount})`}
        </button>
        {embedded || singleSelect ? null : (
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

      {addError ? (
        <p className="showcase-error" role="alert">
          {addError}
        </p>
      ) : null}
    </div>
  );
};
