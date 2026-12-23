import { type JSX, useState } from "react";
import type DomainTypes from "../types/domain";
import ShowcaseDialog from "./showcase-dialog";
import domTypeGuards from "../lib/dom-guards";
import showcaseMoveDialogHelpersModule from "./showcase-move-dialog-helpers";
import showcaseMoveDialogPartsModule from "./showcase-move-dialog-parts";
import showcaseTreeModule from "../lib/showcase-tree";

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
  // The keyboard and single-pointer path for nesting. It lists every container
  // In the tree, disables the destinations the server would refuse, and appends
  // To the chosen level. Dragging can only reach the cards on screen; this dialog
  // Reaches the rest.
  ShowcaseMoveDialog = function ShowcaseMoveDialog({
    nodes,
    onClose,
    onMove,
    source,
  }: ShowcaseMoveDialogProperties): JSX.Element {
    const [error, setError] = useState(""),
      [saving, setSaving] = useState(false),
      rows = destinationRows(nodes, source),
      currentParent = findParentId(nodes, source.id),
      selected =
        rows.find((row) => row.id === currentParent && row.disabled !== true) ??
        rows.find((row) => row.disabled !== true),
      note = moveDialogNote(source),
      resolvedOnClose = moveDialogClose(saving, onClose),
      handleSubmit = async function handleSubmit(
        event: LockedReactFormEvent<LockedHTMLFormElement>,
      ): Promise<void> {
        event.preventDefault();

        if (saving) {
          return;
        }

        const data = new FormData(
            domTypeGuards.requireHTMLFormElement(event.currentTarget),
          ),
          { parentId, position } = resolveMoveTarget(nodes, source, data);

        setSaving(true);
        setError("");

        {
          const moved = await onMove(source.id, parentId, position);
          reportMoveResult(moved, onClose, () => {
            failMove(setSaving, setError);
          });
        }
      };

    return (
      <ShowcaseDialog
        onClose={resolvedOnClose}
        subtitle={note}
        title={`Move “${showcaseNodeLabel(source)}” into…`}
      >
        <form
          className="showcase-move-form"
          onSubmit={(event: LockedReactFormEvent<LockedHTMLFormElement>) => {
            void handleSubmit(event);
          }}
        >
          <MoveDestinationList rows={rows} selectedId={selected?.id} />

          {Boolean(error) && (
            <p className="showcase-move-error" role="alert">
              {error}
            </p>
          )}

          <MoveDialogActions
            onClose={onClose}
            saving={saving}
            selected={selected}
          />
        </form>
      </ShowcaseDialog>
    );
  };

export default ShowcaseMoveDialog;
