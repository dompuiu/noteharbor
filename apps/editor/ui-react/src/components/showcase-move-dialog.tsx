import { type CSSProperties, type JSX, useState } from "react";
import type DomainTypes from "../types/domain";
import ShowcaseDialog from "./showcase-dialog";
import domTypeGuards from "../lib/dom-guards";
import showcaseTreeModule from "../lib/showcase-tree";

interface MoveDestinationRow {
  readonly id: number | undefined;
  readonly name: string | undefined;
  readonly depth: number;
  readonly kind: string;
  readonly disabled?: boolean;
  readonly why?: string;
}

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

const { findNodeById, findNodeIdPath, findParentId, showcaseNodeLabel } =
    showcaseTreeModule,
  destinationRowKind = function destinationRowKind(
    node: DomainTypes.ShowcaseNode,
  ): string {
    if (node.node_type === "category") {
      return "Category";
    }
    return "Grouping";
  },
  destinationRowWhy = function destinationRowWhy(
    isSelf: boolean,
    isInside: boolean,
  ): string {
    if (isSelf) {
      return "cannot move into itself";
    }
    if (isInside) {
      return "inside this item";
    }
    return "";
  },
  destinationRow = function destinationRow({
    depth,
    node,
    nodes,
    source,
  }: {
    readonly depth: number;
    readonly node: DomainTypes.ShowcaseNode;
    readonly nodes: readonly DomainTypes.ShowcaseNode[];
    readonly source: DomainTypes.ShowcaseNode;
  }): MoveDestinationRow {
    const isSelf = node.id === source.id,
      nodePath = findNodeIdPath(nodes, node.id),
      isInside = nodePath.includes(source.id) && node.id !== source.id,
      isWrongLevel = source.node_type === "category",
      disabled = isSelf || isInside || isWrongLevel;

    return {
      depth,
      disabled,
      id: node.id,
      kind: destinationRowKind(node),
      name: node.name,
      why: destinationRowWhy(isSelf, isInside),
    };
  },
  rootDestinationRow = function rootDestinationRow(
    row: MoveDestinationRow,
    source: DomainTypes.ShowcaseNode,
  ): MoveDestinationRow {
    if (row.id != undefined) {
      return row;
    }

    let whyValue = "";
    if (source.node_type !== "category") {
      whyValue = "needs a category or grouping";
    }

    return {
      ...row,
      disabled: source.node_type !== "category",
      why: whyValue,
    };
  },
  destinationRows = function destinationRows(
    nodes: readonly DomainTypes.ShowcaseNode[],
    source: DomainTypes.ShowcaseNode,
  ): readonly MoveDestinationRow[] {
    const rows: MoveDestinationRow[] = [
        {
          depth: 0,
          id: undefined,
          kind: "Level",
          name: "Showcase (top level)",
        },
      ],
      walk = (
        level: readonly DomainTypes.ShowcaseNode[] | undefined,
        depth: number,
      ): void => {
        if (!level) {
          return;
        }

        const containers = level.filter(
          (entry) =>
            entry.node_type === "category" || entry.node_type === "grouping",
        );

        for (const node of containers) {
          rows.push(destinationRow({ depth, node, nodes, source }));
          walk(node.children, depth + 1);
        }
      };

    walk(nodes, 0);

    return rows.map((row) => rootDestinationRow(row, source));
  },
  moveDialogNote = function moveDialogNote(
    source: DomainTypes.ShowcaseNode,
  ): string {
    if (source.node_type === "category") {
      return "A category placement stays at the top level.";
    }
    return "The card appends to the end of the chosen level.";
  },
  moveDialogClose = function moveDialogClose(
    isSaving: boolean,
    onClose: () => void,
  ): () => void {
    if (isSaving) {
      return () => {};
    }
    return onClose;
  },
  moveDialogSubmitLabel = function moveDialogSubmitLabel(
    isSaving: boolean,
  ): string {
    if (isSaving) {
      return "Moving…";
    }
    return "Move";
  },
  moveDestinationId = function moveDestinationId(
    data: Readonly<Pick<FormData, "get">>,
  ): number | undefined {
    const raw = data.get("showcase-move-destination");
    if (raw === "" || raw == undefined) {
      return undefined;
    }
    return Number(raw);
  },
  moveInsertPosition = function moveInsertPosition(
    nodes: readonly DomainTypes.ShowcaseNode[],
    parentId: number | undefined,
    sourceId: number,
  ): number {
    if (parentId == undefined) {
      return 0;
    }
    const parent = findNodeById(nodes, parentId);
    return (parent?.children ?? []).filter((child) => child.id !== sourceId)
      .length;
  },
  resolveMoveTarget = function resolveMoveTarget(
    nodes: readonly DomainTypes.ShowcaseNode[],
    source: DomainTypes.ShowcaseNode,
    data: Readonly<Pick<FormData, "get">>,
  ): { parentId: number | undefined; position: number } {
    const parentId = moveDestinationId(data);
    return {
      parentId,
      position: moveInsertPosition(nodes, parentId, source.id),
    };
  },
  reportMoveResult = function reportMoveResult(
    isMoved: boolean,
    onClose: () => void,
    onFailure: () => void,
  ): void {
    if (isMoved) {
      onClose();
      return;
    }
    onFailure();
  },
  failMove = function failMove(
    setSaving: (isSaving: boolean) => void,
    setError: (error: string) => void,
  ): void {
    setSaving(false);
    setError("Could not move the item. The card stayed where it was.");
  },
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
