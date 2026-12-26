import type DomainTypes from "../types/domain";
import type ShowcaseMoveDialogTypes from "./showcase-move-dialog.types";
import showcaseTreeModule from "../lib/showcase-tree";

type MoveDestinationRow = ShowcaseMoveDialogTypes["MoveDestinationRow"];

interface DestinationRowOptions {
  readonly depth: number;
  readonly node: DomainTypes.ShowcaseNode;
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly source: DomainTypes.ShowcaseNode;
}

interface DestinationWalkOptions {
  readonly depth: number;
  readonly level: readonly DomainTypes.ShowcaseNode[] | undefined;
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly source: DomainTypes.ShowcaseNode;
}

const { findNodeById, findNodeIdPath } = showcaseTreeModule,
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
  isDestinationDisabled = function isDestinationDisabled(
    isSelf: boolean,
    isInside: boolean,
    source: DomainTypes.ShowcaseNode,
  ): boolean {
    return isSelf || isInside || source.node_type === "category";
  },
  destinationRow = function destinationRow({
    depth,
    node,
    nodes,
    source,
  }: DestinationRowOptions): MoveDestinationRow {
    const isSelf = node.id === source.id,
      nodePath = findNodeIdPath(nodes, node.id),
      isInside = nodePath.includes(source.id) && node.id !== source.id,
      isDisabled = isDestinationDisabled(isSelf, isInside, source);

    return {
      depth,
      disabled: isDisabled,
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
    if (row.id !== undefined) {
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
  containerNodes = function containerNodes(
    level: readonly DomainTypes.ShowcaseNode[],
  ): readonly DomainTypes.ShowcaseNode[] {
    return level.filter(
      (entry) =>
        entry.node_type === "category" || entry.node_type === "grouping",
    );
  },
  walkDestinationRows = function walkDestinationRows(
    options: DestinationWalkOptions,
  ): readonly MoveDestinationRow[] {
    const { depth, level, nodes, source } = options;
    if (!level) {
      return [];
    }
    return containerNodes(level).flatMap((node) => {
      const returnValue = [
        destinationRow({ depth, node, nodes, source }),
        ...walkDestinationRows({
          depth: depth + 1,
          level: node.children,
          nodes,
          source,
        }),
      ];
      return returnValue;
    });
  },
  destinationRows = function destinationRows(
    nodes: readonly DomainTypes.ShowcaseNode[],
    source: DomainTypes.ShowcaseNode,
  ): readonly MoveDestinationRow[] {
    const rootRow: MoveDestinationRow = {
      depth: 0,
      id: undefined,
      kind: "Level",
      name: "Showcase (top level)",
    };
    return [
      rootRow,
      ...walkDestinationRows({ depth: 0, level: nodes, nodes, source }),
    ].map((row) => rootDestinationRow(row, source));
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
      return (): void => undefined;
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
    if (raw === "" || raw === null) {
      return undefined;
    }
    return Number(raw);
  },
  moveInsertPosition = function moveInsertPosition(
    nodes: readonly DomainTypes.ShowcaseNode[],
    parentId: number | undefined,
    sourceId: number,
  ): number {
    if (parentId === undefined) {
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
  showcaseMoveDialogHelpersModule = {
    destinationRows,
    failMove,
    moveDialogClose,
    moveDialogNote,
    moveDialogSubmitLabel,
    reportMoveResult,
    resolveMoveTarget,
  };

export default showcaseMoveDialogHelpersModule;
