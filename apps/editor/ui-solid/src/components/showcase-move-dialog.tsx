/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/no-adjacent-block-comments -- Move dialog owns the selected destination, saving state, error banner, and submit flow. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { Show, createMemo, createSignal } from "solid-js";
import type { JSX } from "@solidjs/web";
import domTypeGuards from "../lib/dom-guards";
import showcaseTreeModule from "../lib/showcase-tree";
import type DomainTypes from "../types/domain";
import ShowcaseDialog from "./showcase-dialog";
import showcaseMoveDialogHelpersModule from "./showcase-move-dialog-helpers";
import showcaseMoveDialogPartsModule from "./showcase-move-dialog-parts";
/* jscpd:ignore-start */
import type ShowcaseMoveDialogTypes from "./showcase-move-dialog.types";

type MoveDestinationRow = ShowcaseMoveDialogTypes["MoveDestinationRow"];

interface ShowcaseMoveDialogProperties {
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly onClose: () => void;
  readonly onMove: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean> | boolean;
  readonly source: DomainTypes.ShowcaseNode;
}

interface MoveDialogFields {
  readonly error: string;
  readonly saving: boolean;
  readonly setError: (value: string) => void;
  readonly setSaving: (isSaving: boolean) => void;
}

interface MoveDialogState {
  /* jscpd:ignore-end */
  readonly error: string;
  readonly handleSubmit: (event: LockedDOMFormEvent) => void;
  readonly note: string;
  readonly resolvedOnClose: () => void;
  readonly rows: readonly MoveDestinationRow[];
  readonly saving: boolean;
  readonly selected: MoveDestinationRow | undefined;
}

interface ShowcaseMoveDialogFormProperties {
  readonly error: string;
  readonly handleSubmit: (event: LockedDOMFormEvent) => void;
  readonly onClose: () => void;
  readonly rows: readonly MoveDestinationRow[];
  readonly saving: boolean;
  readonly selected: MoveDestinationRow | undefined;
}

interface ShowcaseMoveDialogErrorProperties {
  readonly error: string;
}

interface MoveTarget {
  readonly parentId: number | undefined;
  readonly position: number;
}

const {
    destinationRows,
    failMove,
    moveDialogClose,
    moveDialogNote,
    reportMoveResult,
    resolveMoveTarget,
  } = showcaseMoveDialogHelpersModule,
  { MoveDestinationList, MoveDialogActions } = showcaseMoveDialogPartsModule,
  { findParentId, showcaseNodeLabel } = showcaseTreeModule,
  useMoveDialogFieldsSolid =
    function useMoveDialogFieldsSolid(): MoveDialogFields {
      const [error, setErrorSignal] = createSignal(""),
        [saving, setSavingSignal] = createSignal(false);
      return {
        get error(): string {
          return error();
        },
        get saving(): boolean {
          return saving();
        },
        setError: function setError(value: string): void {
          setErrorSignal(value);
        },
        setSaving: function setSaving(isSaving: boolean): void {
          setSavingSignal(isSaving);
        },
      };
    },
  selectedDestinationSolid = function selectedDestinationSolid(
    rows: readonly MoveDestinationRow[],
    currentParent: number | undefined,
  ): MoveDestinationRow | undefined {
    return (
      rows.find((row) => row.id === currentParent && row.disabled !== true) ??
      rows.find((row) => row.disabled !== true)
    );
  },
  selectedForSolid = function selectedForSolid(
    rows: readonly MoveDestinationRow[],
    properties: ShowcaseMoveDialogProperties,
  ): MoveDestinationRow | undefined {
    const currentParent = findParentId(properties.nodes, properties.source.id);
    return selectedDestinationSolid(rows, currentParent);
  },
  moveRequestDataSolid = function moveRequestDataSolid(
    event: LockedDOMFormEvent,
  ): FormData {
    return new FormData(
      domTypeGuards.requireHTMLFormElement(event.currentTarget),
    );
  },
  moveToTargetSolid = async function moveToTargetSolid(
    properties: ShowcaseMoveDialogProperties,
    fields: MoveDialogFields,
    target: MoveTarget,
  ): Promise<void> {
    const { onClose, onMove, source } = properties,
      { setError, setSaving } = fields;
    setSaving(true);
    setError("");
    {
      const moved = await onMove(source.id, target.parentId, target.position);
      reportMoveResult(moved, onClose, () => {
        failMove(setSaving, setError);
      });
    }
  },
  submitMoveSolid = async function submitMoveSolid(
    properties: ShowcaseMoveDialogProperties,
    fields: MoveDialogFields,
    event: LockedDOMFormEvent,
  ): Promise<void> {
    const { nodes, source } = properties,
      { saving } = fields;
    event.preventDefault();
    if (saving) {
      return;
    }
    await moveToTargetSolid(
      properties,
      fields,
      resolveMoveTarget(nodes, source, moveRequestDataSolid(event)),
    );
  },
  createSubmitHandlerSolid = function createSubmitHandlerSolid(
    properties: ShowcaseMoveDialogProperties,
    fields: MoveDialogFields,
  ): (event: LockedDOMFormEvent) => void {
    return (event): void => {
      void submitMoveSolid(properties, fields, event);
    };
  },
  useMoveDialogStateSolid = function useMoveDialogStateSolid(
    properties: ShowcaseMoveDialogProperties,
  ): MoveDialogState {
    const fields = useMoveDialogFieldsSolid(),
      rows = createMemo(() =>
        destinationRows(properties.nodes, properties.source),
      ),
      selected = createMemo(() => selectedForSolid(rows(), properties)),
      handleSubmit = createSubmitHandlerSolid(properties, fields);
    return {
      get error(): string {
        return fields.error;
      },
      handleSubmit,
      get note(): string {
        return moveDialogNote(properties.source);
      },
      get resolvedOnClose(): () => void {
        return moveDialogClose(fields.saving, properties.onClose);
      },
      get rows(): readonly MoveDestinationRow[] {
        return rows();
      },
      get saving(): boolean {
        return fields.saving;
      },
      get selected(): MoveDestinationRow | undefined {
        return selected();
      },
    };
  },
  ShowcaseMoveDialogErrorSolid = function ShowcaseMoveDialogErrorSolid(
    properties: ShowcaseMoveDialogErrorProperties,
  ): JSX.Element {
    return (
      <Show when={properties.error !== ""}>
        <p class="showcase-move-error" role="alert">
          {properties.error}
        </p>
      </Show>
    );
  },
  ShowcaseMoveDialogFormSolid = function ShowcaseMoveDialogFormSolid(
    properties: ShowcaseMoveDialogFormProperties,
  ): JSX.Element {
    return (
      <form
        class="showcase-move-form"
        onSubmit={(event): void => {
          properties.handleSubmit(event);
        }}
      >
        <MoveDestinationList
          rows={properties.rows}
          selectedId={properties.selected?.id}
        />
        <ShowcaseMoveDialogErrorSolid error={properties.error} />
        <MoveDialogActions
          onClose={properties.onClose}
          saving={properties.saving}
          selected={properties.selected}
        />
      </form>
    );
  },
  // The keyboard and single-pointer path for nesting. It lists every container
  // In the tree, disables the destinations the server would refuse, and appends
  // To the chosen level. Dragging can only reach the cards on screen; this dialog
  // Reaches the rest.
  ShowcaseMoveDialog = function ShowcaseMoveDialog(
    properties: ShowcaseMoveDialogProperties,
  ): JSX.Element {
    const stateSolid = useMoveDialogStateSolid(properties);
    return (
      <ShowcaseDialog
        onClose={stateSolid.resolvedOnClose}
        subtitle={stateSolid.note}
        title={`Move “${showcaseNodeLabel(properties.source)}” into…`}
      >
        <ShowcaseMoveDialogFormSolid
          error={stateSolid.error}
          handleSubmit={stateSolid.handleSubmit}
          onClose={properties.onClose}
          rows={stateSolid.rows}
          saving={stateSolid.saving}
          selected={stateSolid.selected}
        />
      </ShowcaseDialog>
    );
  };

export default ShowcaseMoveDialog;
