import { type CSSProperties, type FormEvent, useState } from "react";
import type DomainTypes from "../types/domain";
import ShowcaseDialog from "./showcase-dialog";
import showcaseTreeModule from "../lib/showcase-tree";

interface MoveDestinationRow {
  id: number | undefined;
  name: string | undefined;
  depth: number;
  kind: string;
  disabled?: boolean;
  why?: string;
}

interface ShowcaseMoveDialogProperties {
  nodes: DomainTypes.ShowcaseNode[];
  onClose: () => void;
  onMove: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean> | boolean;
  source: DomainTypes.ShowcaseNode;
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
    depth: number;
    node: DomainTypes.ShowcaseNode;
    nodes: DomainTypes.ShowcaseNode[];
    source: DomainTypes.ShowcaseNode;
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

    let whyValue;
    if (source.node_type === "category") {
      whyValue = "";
    } else {
      whyValue = "needs a category or grouping";
    }

    return {
      ...row,
      disabled: source.node_type !== "category",
      why: whyValue,
    };
  },
  destinationRows = function destinationRows(
    nodes: DomainTypes.ShowcaseNode[],
    source: DomainTypes.ShowcaseNode,
  ): MoveDestinationRow[] {
    const rows: MoveDestinationRow[] = [
        {
          depth: 0,
          id: undefined,
          kind: "Level",
          name: "Showcase (top level)",
        },
      ],
      walk = (level: DomainTypes.ShowcaseNode[] | undefined, depth: number) => {
        if (!level) {
          return;
        }

        for (const node of level) {
          if (node.node_type !== "category" && node.node_type !== "grouping") {
            continue;
          }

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
    data: FormData,
  ): number | undefined {
    const raw = data.get("showcase-move-destination");
    if (raw === "" || raw == undefined) {
      return undefined;
    }
    return Number(raw);
  },
  moveInsertPosition = function moveInsertPosition(
    nodes: DomainTypes.ShowcaseNode[],
    parentId: number | undefined,
    sourceId: number,
  ): number {
    let parent;
    if (parentId == undefined) {
      parent = undefined;
    } else {
      parent = findNodeById(nodes, parentId);
    }
    return (parent?.children ?? []).filter((child) => child.id !== sourceId)
      .length;
  },
  resolveMoveTarget = function resolveMoveTarget(
    nodes: DomainTypes.ShowcaseNode[],
    source: DomainTypes.ShowcaseNode,
    data: FormData,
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
    row: MoveDestinationRow;
    selectedId: number | undefined;
  }) {
    let resolvedClassName;
    if (row.disabled) {
      resolvedClassName = " showcase-move-option--disabled";
    } else {
      resolvedClassName = "";
    }
    return (
      <label
        className={`showcase-move-option${resolvedClassName}`}
        style={{ "--showcase-move-depth": row.depth } as CSSProperties}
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
    rows: MoveDestinationRow[];
    selectedId: number | undefined;
  }) {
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
    onClose: () => void;
    saving: boolean;
    selected: MoveDestinationRow | undefined;
  }) {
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
  }: ShowcaseMoveDialogProperties) {
    const [error, setError] = useState(""),
      [saving, setSaving] = useState(false),
      rows = destinationRows(nodes, source),
      currentParent = findParentId(nodes, source.id),
      selected =
        rows.find((row) => row.id === currentParent && !row.disabled) ??
        rows.find((row) => !row.disabled),
      note = moveDialogNote(source),
      resolvedOnClose = moveDialogClose(saving, onClose),
      handleSubmit = async function handleSubmit(
        event: FormEvent<HTMLFormElement>,
      ) {
        event.preventDefault();

        if (saving) {
          return;
        }

        const data = new FormData(event.currentTarget),
          { parentId, position } = resolveMoveTarget(nodes, source, data);

        setSaving(true);
        setError("");

        {
          const moved = await onMove(source.id, parentId, position);
          reportMoveResult(moved, onClose, () => failMove(setSaving, setError));
        }
      };

    return (
      <ShowcaseDialog
        onClose={resolvedOnClose}
        subtitle={note}
        title={`Move “${showcaseNodeLabel(source)}” into…`}
      >
        <form className="showcase-move-form" onSubmit={handleSubmit}>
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
