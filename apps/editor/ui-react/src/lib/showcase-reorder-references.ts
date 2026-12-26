"use no memo";

import { type Dispatch, type SetStateAction, useEffect, useRef } from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseReorderContext from "./showcase-reorder-context";
import showcaseReorderGeometryModule from "./showcase-reorder-geometry";

interface ShowcaseReorderReferencesOptions {
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly onDragState?: () => void;
  readonly setDrawerId: Dispatch<SetStateAction<number | undefined>>;
  readonly setDrawerTarget: Dispatch<
    SetStateAction<ShowcaseReorderContext["drawerTarget"]>
  >;
  readonly setSpringId: Dispatch<SetStateAction<number | undefined>>;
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
  readonly setDrawerId: Dispatch<SetStateAction<number | undefined>>;
  readonly setDrawerTarget: Dispatch<
    SetStateAction<ShowcaseReorderContext["drawerTarget"]>
  >;
  readonly setSpringId: Dispatch<SetStateAction<number | undefined>>;
  readonly springId: number | undefined;
  readonly springTimer: SpringTimerReference;
}

const { SPRING_DELAY_MS } = showcaseReorderGeometryModule,
  clearSpringTimer = function clearSpringTimer(
    springTimer: SpringTimerReference,
  ): void {
    if (!springTimer.current) {
      return;
    }
    clearTimeout(springTimer.current);
    Reflect.set(springTimer, "current", undefined);
  },
  createClearSpring = function createClearSpring(
    context: SpringControllerContext,
  ): () => void {
    return (): void => {
      clearSpringTimer(context.springTimer);
      context.setSpringId(undefined);
    };
  },
  createClearSpringForNode = function createClearSpringForNode(
    context: SpringControllerContext,
  ): (nodeId: number) => void {
    return (nodeId: number): void => {
      if (context.springId === nodeId) {
        clearSpringTimer(context.springTimer);
        context.setSpringId(undefined);
      }
      context.setDrawerTarget(undefined);
    };
  },
  startSpringTimer = function startSpringTimer(
    nodeId: number,
    context: SpringControllerContext,
  ): void {
    const { setDrawerId, setSpringId, springTimer } = context;
    Reflect.set(
      springTimer,
      "current",
      setTimeout(() => {
        Reflect.set(springTimer, "current", undefined);
        setSpringId(undefined);
        setDrawerId(nodeId);
      }, SPRING_DELAY_MS),
    );
  },
  createStartSpring = function createStartSpring(
    context: SpringControllerContext,
  ): (nodeId: number) => void {
    return (nodeId: number): void => {
      const currentTimer = context.springTimer.current;

      if (currentTimer) {
        clearTimeout(currentTimer);
      }
      // The open drawer stays put while the new spring fills. Swapping it the
      // Moment the pointer touches another card unmounts the rows the collector
      // May still be aiming at; the 450 ms timer is the only swap point.
      context.setDrawerTarget(undefined);
      context.setSpringId(nodeId);
      startSpringTimer(nodeId, context);
    };
  },
  createDragStateCleanup = function createDragStateCleanup(
    onDragState: (() => void) | undefined,
    springTimer: SpringTimerReference,
  ): () => void {
    return (): void => {
      clearSpringTimer(springTimer);
      onDragState?.();
    };
  },
  useSpringControllerContext = function useSpringControllerContext(
    options: ShowcaseReorderReferencesOptions,
    springTimer: SpringTimerReference,
  ): SpringControllerContext {
    return {
      setDrawerId: options.setDrawerId,
      setDrawerTarget: options.setDrawerTarget,
      setSpringId: options.setSpringId,
      springId: options.springId,
      springTimer,
    };
  },
  useLatestNodesReference = function useLatestNodesReference(
    latestNodes: LockedReferenceObject<readonly DomainTypes.ShowcaseNode[]>,
    nodes: readonly DomainTypes.ShowcaseNode[],
  ): void {
    useEffect(() => {
      Reflect.set(latestNodes, "current", nodes);
    }, [latestNodes, nodes]);
  },
  useDragStateCleanup = function useDragStateCleanup(
    springTimer: SpringTimerReference,
    onDragState: (() => void) | undefined,
  ): void {
    useEffect(
      () => createDragStateCleanup(onDragState, springTimer),
      [onDragState, springTimer],
    );
  },
  useShowcaseReorderReferences = function useShowcaseReorderReferences(
    options: ShowcaseReorderReferencesOptions,
  ): ShowcaseReorderReferences {
    const springTimerReference = useRef<
        ReturnType<typeof setTimeout> | undefined
      >(undefined),
      latestNodesReference = useRef(options.nodes),
      context = useSpringControllerContext(options, springTimerReference);

    useLatestNodesReference(latestNodesReference, options.nodes);
    useDragStateCleanup(springTimerReference, options.onDragState);

    return {
      clearSpring: createClearSpring(context),
      clearSpringForNode: createClearSpringForNode(context),
      getLatestNodes: (): readonly DomainTypes.ShowcaseNode[] =>
        latestNodesReference.current,
      startSpring: createStartSpring(context),
    };
  };

export default useShowcaseReorderReferences;
