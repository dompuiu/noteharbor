"use no memo";

import type { CSSProperties, JSX } from "react";
import type ShowcaseMoveDialogTypes from "./showcase-move-dialog.types";
import showcaseMoveDialogHelpersModule from "./showcase-move-dialog-helpers";

type MoveDestinationRow = ShowcaseMoveDialogTypes["MoveDestinationRow"];

interface MoveDestinationOptionProperties {
  readonly row: MoveDestinationRow;
  readonly selectedId: number | undefined;
}

interface MoveDestinationListProperties {
  readonly rows: readonly MoveDestinationRow[];
  readonly selectedId: number | undefined;
}

interface MoveDestinationReasonProperties {
  readonly why: string | undefined;
}

interface MoveDestinationInputProperties {
  readonly row: MoveDestinationRow;
  readonly selectedId: number | undefined;
}

interface MoveDialogActionsProperties {
  readonly onClose: () => void;
  readonly saving: boolean;
  readonly selected: MoveDestinationRow | undefined;
}

interface MoveDialogCloseProperties {
  readonly onClose: () => void;
  readonly saving: boolean;
}

interface MoveDialogSubmitProperties {
  readonly saving: boolean;
  readonly selected: MoveDestinationRow | undefined;
}

const { moveDialogSubmitLabel } = showcaseMoveDialogHelpersModule,
  moveOptionClassName = function moveOptionClassName(
    row: MoveDestinationRow,
  ): string {
    if (row.disabled === true) {
      return "showcase-move-option showcase-move-option--disabled";
    }
    return "showcase-move-option";
  },
  moveOptionStyle = function moveOptionStyle(
    row: MoveDestinationRow,
  ): CSSProperties & Readonly<Record<string, string | number>> {
    return {
      "--showcase-move-depth": row.depth,
    };
  },
  MoveDestinationOptionInput = function MoveDestinationOptionInput({
    row,
    selectedId,
  }: MoveDestinationInputProperties): JSX.Element {
    return (
      <input
        autoFocus={row.id === selectedId}
        defaultChecked={row.id === selectedId}
        disabled={row.disabled}
        name="showcase-move-destination"
        type="radio"
        value={row.id ?? ""}
      />
    );
  },
  MoveDestinationReason = function MoveDestinationReason({
    why,
  }: MoveDestinationReasonProperties): JSX.Element | undefined {
    if (why === undefined || why === "") {
      return undefined;
    }
    return <span className="showcase-move-why">{why}</span>;
  },
  MoveDestinationOption = function MoveDestinationOption({
    row,
    selectedId,
  }: MoveDestinationOptionProperties): JSX.Element {
    return (
      <label className={moveOptionClassName(row)} style={moveOptionStyle(row)}>
        <MoveDestinationOptionInput row={row} selectedId={selectedId} />
        <span className="showcase-move-name">{row.name}</span>
        <MoveDestinationReason why={row.why} />
        <span className="showcase-move-kind">{row.kind}</span>
      </label>
    );
  },
  renderDestinationRow = function renderDestinationRow(
    row: MoveDestinationRow,
    selectedId: number | undefined,
  ): JSX.Element {
    const returnValue = (
      <MoveDestinationOption
        key={row.id ?? "root"}
        row={row}
        selectedId={selectedId}
      />
    );
    return returnValue;
  },
  MoveDestinationList = function MoveDestinationList({
    rows,
    selectedId,
  }: MoveDestinationListProperties): JSX.Element {
    return (
      <div
        aria-label="Destination"
        className="showcase-move-list"
        role="radiogroup"
      >
        {rows.map((row) => {
          const returnValue = renderDestinationRow(row, selectedId);
          return returnValue;
        })}
      </div>
    );
  },
  MoveDialogCloseButton = function MoveDialogCloseButton({
    onClose,
    saving,
  }: MoveDialogCloseProperties): JSX.Element {
    return (
      <button
        className="button"
        disabled={saving}
        onClick={onClose}
        type="button"
      >
        Cancel
      </button>
    );
  },
  MoveDialogSubmitButton = function MoveDialogSubmitButton({
    saving,
    selected,
  }: MoveDialogSubmitProperties): JSX.Element {
    const content = moveDialogSubmitLabel(saving);
    return (
      <button
        className="button button-primary"
        disabled={saving || !selected}
        type="submit"
      >
        {content}
      </button>
    );
  },
  MoveDialogActions = function MoveDialogActions({
    onClose,
    saving,
    selected,
  }: MoveDialogActionsProperties): JSX.Element {
    return (
      <div className="showcase-move-actions">
        <MoveDialogCloseButton onClose={onClose} saving={saving} />
        <MoveDialogSubmitButton saving={saving} selected={selected} />
      </div>
    );
  },
  showcaseMoveDialogPartsModule = {
    MoveDestinationList,
    MoveDialogActions,
  };

export default showcaseMoveDialogPartsModule;
