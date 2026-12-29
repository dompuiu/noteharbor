/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- Move dialog parts keep the destination options, reasons, and action buttons together. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import showcaseMoveDialogHelpersModule from "./showcase-move-dialog-helpers";
/* jscpd:ignore-start */
import type ShowcaseMoveDialogTypes from "./showcase-move-dialog.types";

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
  /* jscpd:ignore-end */
  moveOptionClassNameSolid = function moveOptionClassNameSolid(
    row: MoveDestinationRow,
  ): string {
    if (row.disabled === true) {
      return "showcase-move-option showcase-move-option--disabled";
    }
    return "showcase-move-option";
  },
  moveOptionStyleSolid = function moveOptionStyleSolid(
    row: MoveDestinationRow,
  ): JSX.CSSProperties {
    return { "--showcase-move-depth": row.depth };
  },
  MoveDestinationOptionInputSolid = function MoveDestinationOptionInputSolid(
    properties: MoveDestinationInputProperties,
  ): JSX.Element {
    return (
      <input
        autofocus={properties.row.id === properties.selectedId}
        defaultChecked={properties.row.id === properties.selectedId}
        disabled={properties.row.disabled}
        name="showcase-move-destination"
        type="radio"
        value={properties.row.id ?? ""}
      />
    );
  },
  MoveDestinationReasonSolid = function MoveDestinationReasonSolid(
    properties: MoveDestinationReasonProperties,
  ): JSX.Element {
    return (
      <Show when={properties.why !== undefined && properties.why !== ""}>
        <span class="showcase-move-why">{properties.why}</span>
      </Show>
    );
  },
  MoveDestinationOptionSolid = function MoveDestinationOptionSolid(
    properties: MoveDestinationOptionProperties,
  ): JSX.Element {
    return (
      <label
        class={moveOptionClassNameSolid(properties.row)}
        style={moveOptionStyleSolid(properties.row)}
      >
        <MoveDestinationOptionInputSolid
          row={properties.row}
          selectedId={properties.selectedId}
        />
        <span class="showcase-move-name">{properties.row.name}</span>
        <MoveDestinationReasonSolid why={properties.row.why} />
        <span class="showcase-move-kind">{properties.row.kind}</span>
      </label>
    );
  },
  MoveDestinationListSolid = function MoveDestinationListSolid(
    properties: MoveDestinationListProperties,
  ): JSX.Element {
    return (
      <div
        aria-label="Destination"
        class="showcase-move-list"
        role="radiogroup"
      >
        <For each={properties.rows} keyed={(row) => String(row.id ?? "root")}>
          {(row) => {
            return (
              <MoveDestinationOptionSolid
                row={row()}
                selectedId={properties.selectedId}
              />
            );
          }}
        </For>
      </div>
    );
  },
  MoveDialogCloseButtonSolid = function MoveDialogCloseButtonSolid(
    properties: MoveDialogCloseProperties,
  ): JSX.Element {
    return (
      <button
        class="button"
        disabled={properties.saving}
        onClick={(): void => {
          properties.onClose();
        }}
        type="button"
      >
        Cancel
      </button>
    );
  },
  MoveDialogSubmitButtonSolid = function MoveDialogSubmitButtonSolid(
    properties: MoveDialogSubmitProperties,
  ): JSX.Element {
    return (
      <button
        class="button button-primary"
        disabled={properties.saving || !properties.selected}
        type="submit"
      >
        {moveDialogSubmitLabel(properties.saving)}
      </button>
    );
  },
  MoveDialogActionsSolid = function MoveDialogActionsSolid(
    properties: MoveDialogActionsProperties,
  ): JSX.Element {
    return (
      <div class="showcase-move-actions">
        <MoveDialogCloseButtonSolid
          onClose={properties.onClose}
          saving={properties.saving}
        />
        <MoveDialogSubmitButtonSolid
          saving={properties.saving}
          selected={properties.selected}
        />
      </div>
    );
  },
  showcaseMoveDialogPartsModuleSolid = {
    MoveDestinationList: MoveDestinationListSolid,
    MoveDialogActions: MoveDialogActionsSolid,
  };

export default showcaseMoveDialogPartsModuleSolid;
