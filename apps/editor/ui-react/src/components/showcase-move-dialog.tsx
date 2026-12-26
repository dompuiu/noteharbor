"use no memo";

import { type JSX, useState } from "react";
import type DomainTypes from "../types/domain";
import ShowcaseDialog from "./showcase-dialog";
import type ShowcaseMoveDialogTypes from "./showcase-move-dialog.types";
import domTypeGuards from "../lib/dom-guards";
import showcaseMoveDialogHelpersModule from "./showcase-move-dialog-helpers";
import showcaseMoveDialogPartsModule from "./showcase-move-dialog-parts";
import showcaseTreeModule from "../lib/showcase-tree";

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

interface MoveDialogView {
  readonly rows: readonly MoveDestinationRow[];
  readonly selected: MoveDestinationRow | undefined;
}

interface MoveDialogState extends MoveDialogView {
  readonly error: string;
  readonly handleSubmit: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => void;
  readonly note: string;
  readonly resolvedOnClose: () => void;
  readonly saving: boolean;
}

interface ShowcaseMoveDialogFormProperties {
  readonly error: string;
  readonly handleSubmit: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => void;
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
  useMoveDialogFields = function useMoveDialogFields(): MoveDialogFields {
    const [error, setError] = useState(""),
      [saving, setSaving] = useState(false);
    return { error, saving, setError, setSaving };
  },
  selectedDestination = function selectedDestination(
    rows: readonly MoveDestinationRow[],
    currentParent: number | undefined,
  ): MoveDestinationRow | undefined {
    return (
      rows.find((row) => row.id === currentParent && row.disabled !== true) ??
      rows.find((row) => row.disabled !== true)
    );
  },
  selectedFor = function selectedFor(
    rows: readonly MoveDestinationRow[],
    properties: ShowcaseMoveDialogProperties,
  ): MoveDestinationRow | undefined {
    const currentParent = findParentId(properties.nodes, properties.source.id);
    return selectedDestination(rows, currentParent);
  },
  moveRequestData = function moveRequestData(
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ): FormData {
    return new FormData(
      domTypeGuards.requireHTMLFormElement(event.currentTarget),
    );
  },
  moveToTarget = async function moveToTarget(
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
  submitMove = async function submitMove(
    properties: ShowcaseMoveDialogProperties,
    fields: MoveDialogFields,
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ): Promise<void> {
    const { nodes, source } = properties,
      { saving } = fields;
    event.preventDefault();
    if (saving) {
      return;
    }
    await moveToTarget(
      properties,
      fields,
      resolveMoveTarget(nodes, source, moveRequestData(event)),
    );
  },
  createSubmitHandler = function createSubmitHandler(
    properties: ShowcaseMoveDialogProperties,
    fields: MoveDialogFields,
  ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => void {
    return (event): void => {
      void submitMove(properties, fields, event);
    };
  },
  moveDialogState = function moveDialogState(
    properties: ShowcaseMoveDialogProperties,
    fields: MoveDialogFields,
    view: MoveDialogView,
  ): MoveDialogState {
    return {
      error: fields.error,
      handleSubmit: createSubmitHandler(properties, fields),
      note: moveDialogNote(properties.source),
      resolvedOnClose: moveDialogClose(fields.saving, properties.onClose),
      rows: view.rows,
      saving: fields.saving,
      selected: view.selected,
    };
  },
  useMoveDialogState = function useMoveDialogState(
    properties: ShowcaseMoveDialogProperties,
  ): MoveDialogState {
    const fields = useMoveDialogFields(),
      rows = destinationRows(properties.nodes, properties.source),
      selected = selectedFor(rows, properties);
    return moveDialogState(properties, fields, { rows, selected });
  },
  ShowcaseMoveDialogError = function ShowcaseMoveDialogError({
    error,
  }: ShowcaseMoveDialogErrorProperties): JSX.Element | undefined {
    if (!error) {
      return undefined;
    }
    return (
      <p className="showcase-move-error" role="alert">
        {error}
      </p>
    );
  },
  ShowcaseMoveDialogForm = function ShowcaseMoveDialogForm({
    error,
    handleSubmit,
    onClose,
    rows,
    saving,
    selected,
  }: ShowcaseMoveDialogFormProperties): JSX.Element {
    return (
      <form className="showcase-move-form" onSubmit={handleSubmit}>
        <MoveDestinationList rows={rows} selectedId={selected?.id} />
        <ShowcaseMoveDialogError error={error} />
        <MoveDialogActions
          onClose={onClose}
          saving={saving}
          selected={selected}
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
    const state = useMoveDialogState(properties);
    return (
      <ShowcaseDialog
        onClose={state.resolvedOnClose}
        subtitle={state.note}
        title={`Move “${showcaseNodeLabel(properties.source)}” into…`}
      >
        <ShowcaseMoveDialogForm {...state} onClose={properties.onClose} />
      </ShowcaseDialog>
    );
  };

export default ShowcaseMoveDialog;
