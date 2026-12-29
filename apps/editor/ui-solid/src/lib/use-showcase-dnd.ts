/* oxlint-disable eslint/max-lines-per-function, eslint/one-var, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- The use-showcase-dnd module keeps the ported React structure and co-located handlers. */
import type DomainTypes from "../types/domain";
import reactiveModule from "./reactive";
import showcaseScreenModule, { type DragState } from "./showcase-screen";
import showcaseTreeModule from "./showcase-tree";

interface UseShowcaseDndOptions {
  readonly nodesRef: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>;
  readonly onMoveNode: (
    sourceId: number,
    parentId: number | undefined,
    position: number,
  ) => Promise<boolean> | undefined;
}

interface ShowcaseDndResult {
  readonly dragState: () => DragState | undefined;
  readonly getSnapshot: () => DragState | undefined;
  readonly handleDragState: (next: unknown) => void;
  readonly handleDropAtLevel: (levelId?: number) => void;
  readonly subscribe: (listener: () => void) => () => void;
}

const { findNodeById: findNodeByIdSolid, isDragState: isDragStateSolid } =
    showcaseScreenModule,
  { appendPositionFor: appendPositionForSolid } = showcaseTreeModule,
  {
    createDragStore: createDragStoreSolid,
    createExternalStore: createExternalStoreSolid,
  } = reactiveModule,
  resolveDragStateSolid = function resolveDragStateSolid(
    nextSolid?: unknown,
  ): DragState | undefined {
    if (isDragStateSolid(nextSolid)) {
      return nextSolid;
    }
    return undefined;
  },
  appendDropPositionSolid = function appendDropPositionSolid(
    nodesSolid: readonly DomainTypes.ShowcaseNode[],
    levelIdSolid: number | undefined,
    sourceIdSolid: number,
  ): number {
    if (levelIdSolid === undefined) {
      return appendPositionForSolid(nodesSolid, sourceIdSolid);
    }
    const levelSolid = findNodeByIdSolid(nodesSolid, levelIdSolid),
      siblingsSolid = levelSolid?.children ?? [];
    return appendPositionForSolid(siblingsSolid, sourceIdSolid);
  },
  useShowcaseDndSolid = function useShowcaseDndSolid(
    optionsSolid: UseShowcaseDndOptions,
  ): ShowcaseDndResult {
    const storeSolid = createDragStoreSolid<DragState>(),
      dragStateSignalSolid = createExternalStoreSolid<DragState | undefined>(
        storeSolid,
      );
    const handleDragStateSolid = function handleDragStateSolid(
        nextSolid: unknown,
      ): void {
        storeSolid.setSnapshot(resolveDragStateSolid(nextSolid));
      },
      handleDropAtLevelSolid = function handleDropAtLevelSolid(
        levelIdSolid?: number,
      ): void {
        const dragStateSolid = storeSolid.getSnapshot();
        if (dragStateSolid?.sourceId === undefined) {
          return;
        }
        storeSolid.setSnapshot(undefined);
        void optionsSolid.onMoveNode(
          dragStateSolid.sourceId,
          levelIdSolid,
          appendDropPositionSolid(
            optionsSolid.nodesRef.current,
            levelIdSolid,
            dragStateSolid.sourceId,
          ),
        );
      };

    return {
      dragState: dragStateSignalSolid,
      getSnapshot: storeSolid.getSnapshot,
      handleDragState: handleDragStateSolid,
      handleDropAtLevel: handleDropAtLevelSolid,
      subscribe: storeSolid.subscribe,
    };
  };

export default useShowcaseDndSolid;
