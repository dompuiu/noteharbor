import { type Dispatch, type SetStateAction, useEffect, useRef } from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseReorderContext from "./showcase-reorder-context";
import showcaseReorderGeometryModule from "./showcase-reorder-geometry";

const { SPRING_DELAY_MS } = showcaseReorderGeometryModule,
  useShowcaseReorderReferences = function useShowcaseReorderReferences({
    nodes,
    onDragState,
    setDrawerId,
    setDrawerTarget,
    setSpringId,
    springId,
  }: {
    readonly nodes: readonly DomainTypes.ShowcaseNode[];
    readonly onDragState?: () => void;
    readonly setDrawerId: Dispatch<SetStateAction<number | undefined>>;
    readonly setDrawerTarget: Dispatch<
      SetStateAction<ShowcaseReorderContext["drawerTarget"]>
    >;
    readonly setSpringId: Dispatch<SetStateAction<number | undefined>>;
    readonly springId: number | undefined;
  }): {
    clearSpring: () => void;
    clearSpringForNode: (nodeId: number) => void;
    getLatestNodes: () => readonly DomainTypes.ShowcaseNode[];
    startSpring: (nodeId: number) => void;
  } {
    const springTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined,
      ),
      latestNodes = useRef(nodes),
      clearSpring = function clearSpring(): void {
        if (springTimer.current) {
          clearTimeout(springTimer.current);
          springTimer.current = undefined;
        }
        setSpringId(undefined);
      },
      clearSpringForNode = function clearSpringForNode(nodeId: number): void {
        if (springId === nodeId) {
          clearSpring();
        }
        setDrawerTarget(undefined);
      },
      startSpring = function startSpring(nodeId: number): void {
        if (springTimer.current) {
          clearTimeout(springTimer.current);
        }
        // The open drawer stays put while the new spring fills. Swapping it the
        // Moment the pointer touches another card unmounts the rows the collector
        // May still be aiming at; the 450 ms timer is the only swap point.
        setDrawerTarget(undefined);
        setSpringId(nodeId);
        springTimer.current = setTimeout(() => {
          springTimer.current = undefined;
          setSpringId(undefined);
          setDrawerId(nodeId);
        }, SPRING_DELAY_MS);
      },
      getLatestNodes =
        function getLatestNodes(): readonly DomainTypes.ShowcaseNode[] {
          return latestNodes.current;
        };

    useEffect(() => {
      latestNodes.current = nodes;
    }, [nodes]);

    useEffect(() => {
      const returnValue = (): void => {
        if (springTimer.current) {
          clearTimeout(springTimer.current);
        }
        onDragState?.();
      };
      return returnValue;
    }, [onDragState]);

    return { clearSpring, clearSpringForNode, getLatestNodes, startSpring };
  };

export default useShowcaseReorderReferences;
