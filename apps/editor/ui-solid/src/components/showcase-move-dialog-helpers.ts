/* oxlint-disable eslint/max-lines-per-function, unicorn-js/consistent-arrow-return-style -- The showcase-move-dialog-helpers module keeps the ported React structure and co-located handlers. */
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

const { findNodeById: findNodeByIdSolid, findNodeIdPath: findNodeIdPathSolid } =
    showcaseTreeModule,
  destinationRowKindSolid = function destinationRowKindSolid(
    nodeSolid: DomainTypes.ShowcaseNode,
  ): string {
    if (nodeSolid.node_type === "category") {
      return "Category";
    }
    return "Grouping";
  },
  destinationRowWhySolid = function destinationRowWhySolid(
    isSelfSolid: boolean,
    isInsideSolid: boolean,
  ): string {
    if (isSelfSolid) {
      return "cannot move into itself";
    }
    if (isInsideSolid) {
      return "inside this item";
    }
    return "";
  },
  isDestinationDisabledSolid = function isDestinationDisabledSolid(
    isSelfSolid: boolean,
    isInsideSolid: boolean,
    sourceSolid: DomainTypes.ShowcaseNode,
  ): boolean {
    return isSelfSolid || isInsideSolid || sourceSolid.node_type === "category";
  },
  destinationRowSolid = function destinationRowSolid({
    depth: depthSolid,
    node: nodeSolid,
    nodes: nodesSolid,
    source: sourceSolid,
  }: DestinationRowOptions): MoveDestinationRow {
    const isSelfSolid = nodeSolid.id === sourceSolid.id,
      nodePathSolid = findNodeIdPathSolid(nodesSolid, nodeSolid.id),
      isInsideSolid =
        nodePathSolid.includes(sourceSolid.id) &&
        nodeSolid.id !== sourceSolid.id,
      isDisabledSolid = isDestinationDisabledSolid(
        isSelfSolid,
        isInsideSolid,
        sourceSolid,
      );

    return {
      depth: depthSolid,
      disabled: isDisabledSolid,
      id: nodeSolid.id,
      kind: destinationRowKindSolid(nodeSolid),
      name: nodeSolid.name,
      why: destinationRowWhySolid(isSelfSolid, isInsideSolid),
    };
  },
  rootDestinationRowSolid = function rootDestinationRowSolid(
    rowSolid: MoveDestinationRow,
    sourceSolid: DomainTypes.ShowcaseNode,
  ): MoveDestinationRow {
    if (rowSolid.id !== undefined) {
      return rowSolid;
    }

    let whyValueSolid = "";
    if (sourceSolid.node_type !== "category") {
      whyValueSolid = "needs a category or grouping";
    }

    return {
      ...rowSolid,
      disabled: sourceSolid.node_type !== "category",
      why: whyValueSolid,
    };
  },
  containerNodesSolid = function containerNodesSolid(
    levelSolid: readonly DomainTypes.ShowcaseNode[],
  ): readonly DomainTypes.ShowcaseNode[] {
    return levelSolid.filter(
      (entrySolid) =>
        entrySolid.node_type === "category" ||
        entrySolid.node_type === "grouping",
    );
  },
  walkDestinationRowsSolid = function walkDestinationRowsSolid(
    optionsSolid: DestinationWalkOptions,
  ): readonly MoveDestinationRow[] {
    const {
      depth: depthSolid,
      level: levelSolid,
      nodes: nodesSolid,
      source: sourceSolid,
    } = optionsSolid;
    if (!levelSolid) {
      return [];
    }
    return containerNodesSolid(levelSolid).flatMap((nodeSolid) => {
      const returnValueSolid = [
        destinationRowSolid({
          depth: depthSolid,
          node: nodeSolid,
          nodes: nodesSolid,
          source: sourceSolid,
        }),
        ...walkDestinationRowsSolid({
          depth: depthSolid + 1,
          level: nodeSolid.children,
          nodes: nodesSolid,
          source: sourceSolid,
        }),
      ];
      return returnValueSolid;
    });
  },
  destinationRowsSolid = function destinationRowsSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    sourceSolid: DomainTypes.ShowcaseNode,
  ): readonly MoveDestinationRow[] {
    const rootRowSolid: MoveDestinationRow = {
      depth: 0,
      id: undefined,
      kind: "Level",
      name: "Showcase (top level)",
    };
    return [
      rootRowSolid,
      ...walkDestinationRowsSolid({
        depth: 0,
        level: nodesSolid,
        nodes: nodesSolid,
        source: sourceSolid,
      }),
    ].map((rowSolid) => rootDestinationRowSolid(rowSolid, sourceSolid));
  },
  moveDialogNoteSolid = function moveDialogNoteSolid(
    sourceSolid: DomainTypes.ShowcaseNode,
  ): string {
    if (sourceSolid.node_type === "category") {
      return "A category placement stays at the top level.";
    }
    return "The card appends to the end of the chosen level.";
  },
  moveDialogCloseSolid = function moveDialogCloseSolid(
    isSavingSolid: boolean,
    onCloseSolid: () => void,
  ): () => void {
    if (isSavingSolid) {
      return (): void => undefined;
    }
    return onCloseSolid;
  },
  moveDialogSubmitLabelSolid = function moveDialogSubmitLabelSolid(
    isSavingSolid: boolean,
  ): string {
    if (isSavingSolid) {
      return "Moving…";
    }
    return "Move";
  },
  moveDestinationIdSolid = function moveDestinationIdSolid(
    dataSolid: Readonly<Pick<FormData, "get">>,
  ): number | undefined {
    const rawSolid = dataSolid.get("showcase-move-destination");
    if (rawSolid === "" || rawSolid === null) {
      return undefined;
    }
    return Number(rawSolid);
  },
  moveInsertPositionSolid = function moveInsertPositionSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    parentIdSolid: number | undefined,
    sourceIdSolid: number,
  ): number {
    if (parentIdSolid === undefined) {
      return 0;
    }
    const parentSolid = findNodeByIdSolid(nodesSolid, parentIdSolid);
    return (parentSolid?.children ?? []).filter(
      (childSolid) => childSolid.id !== sourceIdSolid,
    ).length;
  },
  resolveMoveTargetSolid = function resolveMoveTargetSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    sourceSolid: DomainTypes.ShowcaseNode,
    dataSolid: Readonly<Pick<FormData, "get">>,
  ): { parentId: number | undefined; position: number } {
    const parentIdSolid = moveDestinationIdSolid(dataSolid);
    return {
      parentId: parentIdSolid,
      position: moveInsertPositionSolid(
        nodesSolid,
        parentIdSolid,
        sourceSolid.id,
      ),
    };
  },
  reportMoveResultSolid = function reportMoveResultSolid(
    isMovedSolid: boolean,
    onCloseSolid: () => void,
    onFailureSolid: () => void,
  ): void {
    if (isMovedSolid) {
      onCloseSolid();
      return;
    }
    onFailureSolid();
  },
  failMoveSolid = function failMoveSolid(
    setSavingSolid: (isSavingSolid: boolean) => void,
    setErrorSolid: (error: string) => void,
  ): void {
    setSavingSolid(false);
    setErrorSolid("Could not move the item. The card stayed where it was.");
  },
  showcaseMoveDialogHelpersModuleSolid = {
    destinationRows: destinationRowsSolid,
    failMove: failMoveSolid,
    moveDialogClose: moveDialogCloseSolid,
    moveDialogNote: moveDialogNoteSolid,
    moveDialogSubmitLabel: moveDialogSubmitLabelSolid,
    reportMoveResult: reportMoveResultSolid,
    resolveMoveTarget: resolveMoveTargetSolid,
  };

export default showcaseMoveDialogHelpersModuleSolid;
