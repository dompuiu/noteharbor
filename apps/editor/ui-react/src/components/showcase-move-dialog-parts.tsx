import type { CSSProperties, JSX } from "react";
import type ShowcaseMoveDialogTypes from "./showcase-move-dialog.types";
import showcaseMoveDialogHelpersModule from "./showcase-move-dialog-helpers";

type MoveDestinationRow = ShowcaseMoveDialogTypes["MoveDestinationRow"];

const { moveDialogSubmitLabel } = showcaseMoveDialogHelpersModule,
  MoveDestinationOption = function MoveDestinationOption({
    row,
    selectedId,
  }: {
    readonly row: MoveDestinationRow;
    readonly selectedId: number | undefined;
  }): JSX.Element {
    let resolvedClassName = "";
    if (row.disabled === true) {
      resolvedClassName = " showcase-move-option--disabled";
    }
    const optionStyle: CSSProperties &
      Readonly<Record<string, string | number>> = {
      "--showcase-move-depth": row.depth,
    };
    return (
      <label
        className={`showcase-move-option${resolvedClassName}`}
        style={optionStyle}
      >
        <input
          autoFocus={row.id === selectedId}
          defaultChecked={row.id === selectedId}
          disabled={row.disabled}
          name="showcase-move-destination"
          type="radio"
          value={row.id ?? ""}
        />
        <span className="showcase-move-name">{row.name}</span>
        {Boolean(row.why) && (
          <span className="showcase-move-why">{row.why}</span>
        )}
        <span className="showcase-move-kind">{row.kind}</span>
      </label>
    );
  },
  MoveDestinationList = function MoveDestinationList({
    rows,
    selectedId,
  }: {
    readonly rows: readonly MoveDestinationRow[];
    readonly selectedId: number | undefined;
  }): JSX.Element {
    return (
      <div
        aria-label="Destination"
        className="showcase-move-list"
        role="radiogroup"
      >
        {rows.map((row) => {
          const returnValue = (
            <MoveDestinationOption
              key={row.id ?? "root"}
              row={row}
              selectedId={selectedId}
            />
          );
          return returnValue;
        })}
      </div>
    );
  },
  MoveDialogActions = function MoveDialogActions({
    onClose,
    saving,
    selected,
  }: {
    readonly onClose: () => void;
    readonly saving: boolean;
    readonly selected: MoveDestinationRow | undefined;
  }): JSX.Element {
    const content = moveDialogSubmitLabel(saving);
    return (
      <div className="showcase-move-actions">
        <button
          className="button"
          disabled={saving}
          onClick={onClose}
          type="button"
        >
          Cancel
        </button>
        <button
          className="button button-primary"
          disabled={saving || !selected}
          type="submit"
        >
          {content}
        </button>
      </div>
    );
  },
  showcaseMoveDialogPartsModule = {
    MoveDestinationList,
    MoveDialogActions,
  };

export default showcaseMoveDialogPartsModule;
