/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types -- The showcase-reorder-references module keeps the ported React structure and co-located handlers. */
import { createEffect, type Setter, onSettled } from "solid-js";
import type DomainTypes from "../types/domain";
import type ShowcaseReorderContext from "./showcase-reorder-context";
import showcaseReorderGeometryModule from "./showcase-reorder-geometry";

interface ShowcaseReorderReferencesOptions {
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly onDragState?: () => void;
  readonly setDrawerId: Setter<number | undefined>;
  readonly setDrawerTarget: Setter<ShowcaseReorderContext["drawerTarget"]>;
  readonly setSpringId: Setter<number | undefined>;
  readonly springId: number | undefined;
}

interface ShowcaseReorderReferences {
  readonly clearSpring: () => void;
  readonly clearSpringForNode: (nodeId: number) => void;
  readonly getLatestNodes: () => readonly DomainTypes.ShowcaseNode[];
  readonly startSpring: (nodeId: number) => void;
}

type SpringTimerReference = LockedReferenceObject<
  Readonly<ReturnType<typeof setTimeout>> | undefined
>;

interface SpringControllerContext {
  readonly setDrawerId: Setter<number | undefined>;
  readonly setDrawerTarget: Setter<ShowcaseReorderContext["drawerTarget"]>;
  readonly setSpringId: Setter<number | undefined>;
  readonly springId: number | undefined;
  readonly springTimer: SpringTimerReference;
}

const { SPRING_DELAY_MS: SPRING_DELAY_MSSolid } = showcaseReorderGeometryModule,
  clearSpringTimerSolid = function clearSpringTimerSolid(
    springTimerSolid: SpringTimerReference,
  ): void {
    const timerSolid = springTimerSolid.current;
    if (!timerSolid) {
      return;
    }
    clearTimeout(timerSolid);
    Reflect.set(springTimerSolid, "current", undefined);
  },
  createClearSpringSolid = function createClearSpringSolid(
    contextSolid: SpringControllerContext,
  ): () => void {
    return (): void => {
      clearSpringTimerSolid(contextSolid.springTimer);
      contextSolid.setSpringId(undefined);
    };
  },
  createClearSpringForNodeSolid = function createClearSpringForNodeSolid(
    contextSolid: SpringControllerContext,
  ): (nodeId: number) => void {
    return (nodeIdSolid: number): void => {
      if (contextSolid.springId === nodeIdSolid) {
        clearSpringTimerSolid(contextSolid.springTimer);
        contextSolid.setSpringId(undefined);
      }
      contextSolid.setDrawerTarget(undefined);
    };
  },
  startSpringTimerSolid = function startSpringTimerSolid(
    nodeIdSolid: number,
    contextSolid: SpringControllerContext,
  ): void {
    const {
        setDrawerId: setDrawerIdSolid,
        setSpringId: setSpringIdSolid,
        springTimer: springTimerSolid,
      } = contextSolid,
      timerSolid = setTimeout((): void => {
        Reflect.set(springTimerSolid, "current", undefined);
        setSpringIdSolid(undefined);
        setDrawerIdSolid(nodeIdSolid);
      }, SPRING_DELAY_MSSolid);
    Reflect.set(springTimerSolid, "current", timerSolid);
  },
  createStartSpringSolid = function createStartSpringSolid(
    contextSolid: SpringControllerContext,
  ): (nodeId: number) => void {
    return (nodeIdSolid: number): void => {
      const currentTimerSolid = contextSolid.springTimer.current;
      if (currentTimerSolid) {
        clearTimeout(currentTimerSolid);
      }
      // The open drawer stays put while the new spring fills. Swapping it the
      // Moment the pointer touches another card unmounts the rows the collector
      // May still be aiming at; the 450 ms timer is the only swap point.
      contextSolid.setDrawerTarget(undefined);
      contextSolid.setSpringId(nodeIdSolid);
      startSpringTimerSolid(nodeIdSolid, contextSolid);
    };
  },
  useSpringControllerContextSolid = function useSpringControllerContextSolid(
    optionsSolid: ShowcaseReorderReferencesOptions,
    springTimerSolid: SpringTimerReference,
  ): SpringControllerContext {
    return {
      setDrawerId: optionsSolid.setDrawerId,
      setDrawerTarget: optionsSolid.setDrawerTarget,
      setSpringId: optionsSolid.setSpringId,
      get springId(): number | undefined {
        return optionsSolid.springId;
      },
      springTimer: springTimerSolid,
    };
  },
  useShowcaseReorderReferencesSolid =
    function useShowcaseReorderReferencesSolid(
      optionsSolid: ShowcaseReorderReferencesOptions,
    ): ShowcaseReorderReferences {
      const springTimerReferenceSolid: SpringTimerReference = {
          current: undefined,
        },
        latestNodesReferenceSolid: LockedReferenceObject<
          readonly DomainTypes.ShowcaseNode[]
        > = { current: [] },
        contextSolid = useSpringControllerContextSolid(
          optionsSolid,
          springTimerReferenceSolid,
        );

      createEffect(
        () => optionsSolid.nodes,
        (nodesSolid): void => {
          Reflect.set(latestNodesReferenceSolid, "current", nodesSolid);
        },
      );

      onSettled((): (() => void) => {
        return (): void => {
          clearSpringTimerSolid(springTimerReferenceSolid);
          optionsSolid.onDragState?.();
        };
      });

      return {
        clearSpring: createClearSpringSolid(contextSolid),
        clearSpringForNode: createClearSpringForNodeSolid(contextSolid),
        getLatestNodes: (): readonly DomainTypes.ShowcaseNode[] =>
          latestNodesReferenceSolid.current,
        startSpring: createStartSpringSolid(contextSolid),
      };
    };

export default useShowcaseReorderReferencesSolid;
