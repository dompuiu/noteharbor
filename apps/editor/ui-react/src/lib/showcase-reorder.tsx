"use no memo";

import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseReorderContext from "./showcase-reorder-context";
import type ShowcaseReorderController from "./showcase-reorder-controller";
import createDragHandlers from "./showcase-reorder-drag";
import createDrawerHandlers from "./showcase-reorder-drawer";
import createDropHandlers from "./showcase-reorder-drop";
import showcaseReorderActionsModule from "./use-showcase-reorder-actions";
import showcaseReorderDropTargetDomModule from "./showcase-reorder-drop-target-dom";
import useShowcaseReorderReferences from "./showcase-reorder-references";

type ReorderDropTarget = NonNullable<ShowcaseReorderContext["dropTarget"]>;
type ReorderDrawerTarget = NonNullable<ShowcaseReorderContext["drawerTarget"]>;

interface ShowcaseDragState {
  readonly sourceId: number | undefined;
  readonly target: ReorderDropTarget | undefined;
  readonly drawerId: number | undefined;
  readonly drawerTarget: ReorderDrawerTarget | undefined;
  readonly springId: number | undefined;
}

interface UseShowcaseReorderOptions {
  readonly nodes: readonly DomainTypes.ShowcaseNode[];
  readonly onDragState?: (state?: ShowcaseDragState) => void;
  readonly onReorder?: (orderedIds: readonly number[]) => void;
  readonly onMove?: (sourceId: number, parentId: number, index: number) => void;
}

interface ShowcaseReorderStates {
  readonly draggedId: number | undefined;
  readonly drawerId: number | undefined;
  readonly drawerTarget: ReorderDrawerTarget | undefined;
  readonly dropTarget: ReorderDropTarget | undefined;
  readonly setDraggedId: Dispatch<SetStateAction<number | undefined>>;
  readonly setDrawerId: Dispatch<SetStateAction<number | undefined>>;
  readonly setDrawerTarget: Dispatch<
    SetStateAction<ReorderDrawerTarget | undefined>
  >;
  readonly setDropTarget: Dispatch<
    SetStateAction<ReorderDropTarget | undefined>
  >;
  readonly setSpringId: Dispatch<SetStateAction<number | undefined>>;
  readonly springId: number | undefined;
}

interface ShowcaseReorderReferenceMethods {
  readonly clearSpring: () => void;
  readonly clearSpringForNode: (nodeId: number) => void;
  readonly getLatestNodes: () => readonly DomainTypes.ShowcaseNode[];
  readonly startSpring: (nodeId: number) => void;
}

interface ShowcaseReorderSetup {
  readonly clear: () => void;
  readonly references: ShowcaseReorderReferenceMethods;
  readonly state: ShowcaseReorderStates;
}

const { resolveDropTarget, syncDropTargetDom } =
    showcaseReorderDropTargetDomModule,
  // oxlint-disable-next-line max-lines-per-function -- coordinates ref + React state for drop target sync
  useDropTargetState = function useDropTargetState(
    onChange: LockedReferenceObject<(() => void) | undefined>,
  ): {
    readonly dropTarget: ReorderDropTarget | undefined;
    readonly dropTargetReference: LockedReferenceObject<
      ReorderDropTarget | undefined
    >;
    readonly setDropTarget: Dispatch<
      SetStateAction<ReorderDropTarget | undefined>
    >;
  } {
    const [dropTarget, setDropTarget] = useState<
        ReorderDropTarget | undefined
      >(),
      dropTargetReference = useRef<ReorderDropTarget | undefined>(undefined),
      updateDropTarget = (
        value: SetStateAction<ReorderDropTarget | undefined>,
      ): void => {
        const next = resolveDropTarget(value, dropTargetReference.current);
        if (
          dropTargetReference.current?.nodeId === next?.nodeId &&
          dropTargetReference.current?.placement === next?.placement
        ) {
          return;
        }
        syncDropTargetDom(dropTargetReference.current, next);
        Reflect.set(dropTargetReference, "current", next);
        setDropTarget(next);
        onChange.current?.();
      };
    return { dropTarget, dropTargetReference, setDropTarget: updateDropTarget };
  },
  // oxlint-disable-next-line max-lines-per-function -- bundles drag/drop state refs and setters
  useShowcaseReorderStates = function useShowcaseReorderStates(
    onDropTargetChange: LockedReferenceObject<(() => void) | undefined>,
  ): ShowcaseReorderStates & {
    readonly dropTargetReference: LockedReferenceObject<
      ReorderDropTarget | undefined
    >;
  } {
    const [draggedId, setDraggedId] = useState<number | undefined>(),
      { dropTarget, dropTargetReference, setDropTarget } =
        useDropTargetState(onDropTargetChange),
      [drawerId, setDrawerId] = useState<number | undefined>(),
      [springId, setSpringId] = useState<number | undefined>(),
      [drawerTarget, setDrawerTarget] = useState<ReorderDrawerTarget>();
    return {
      draggedId,
      drawerId,
      drawerTarget,
      dropTarget,
      dropTargetReference,
      setDraggedId,
      setDrawerId,
      setDrawerTarget,
      setDropTarget,
      setSpringId,
      springId,
    };
  },
  useShowcaseReorderBindings = function useShowcaseReorderBindings(
    options: UseShowcaseReorderOptions,
    state: ShowcaseReorderStates,
  ): ShowcaseReorderReferenceMethods {
    return useShowcaseReorderReferences({
      nodes: options.nodes,
      onDragState: options.onDragState,
      setDrawerId: state.setDrawerId,
      setDrawerTarget: state.setDrawerTarget,
      setSpringId: state.setSpringId,
      springId: state.springId,
    });
  },
  buildDragState = function buildDragState(
    state: ShowcaseReorderStates & {
      readonly dropTargetReference?: LockedReferenceObject<
        ReorderDropTarget | undefined
      >;
    },
  ): ShowcaseDragState {
    return {
      drawerId: state.drawerId,
      drawerTarget: state.drawerTarget,
      sourceId: state.draggedId,
      springId: state.springId,
      target: state.dropTargetReference?.current ?? state.dropTarget,
    };
  },
  // oxlint-disable-next-line max-lines-per-function -- effect reports drag state changes to parent
  useShowcaseDragStateEffect = function useShowcaseDragStateEffect(
    state: ShowcaseReorderStates & {
      readonly dropTargetReference: LockedReferenceObject<
        ReorderDropTarget | undefined
      >;
    },
    onDragState: ((state?: ShowcaseDragState) => void) | undefined,
  ): void {
    const notifyDragState = useEffectEvent(() => {
      onDragState?.(buildDragState(state));
    });
    useEffect(() => {
      notifyDragState();
    }, [
      state.draggedId,
      state.drawerId,
      state.drawerTarget,
      state.springId,
      onDragState,
    ]);
  },
  createShowcaseClear = function createShowcaseClear(
    state: ShowcaseReorderStates,
    clearSpring: () => void,
  ): () => void {
    return (): void => {
      clearSpring();
      state.setDraggedId(undefined);
      state.setDropTarget(undefined);
      state.setDrawerId(undefined);
      state.setDrawerTarget(undefined);
    };
  },
  // Escape steps out one layer at a time: the open drawer first (the drag goes
  // On), then the drag itself. The browser still ends the native drag, but
  // Nothing is left armed in the canvas.
  handleShowcaseEscapeKey = function handleShowcaseEscapeKey(
    event: LockedDOMKeyboardEvent,
    state: ShowcaseReorderStates,
    clear: () => void,
  ): void {
    if (event.key !== "Escape") {
      return;
    }
    event.preventDefault();
    if (state.drawerId !== undefined) {
      state.setDrawerId(undefined);
      state.setDrawerTarget(undefined);
      state.setDropTarget(undefined);
      return;
    }
    clear();
  },
  useShowcaseEscapeEffect = function useShowcaseEscapeEffect(
    state: ShowcaseReorderStates,
    clear: () => void,
  ): void {
    const startWatching = useEffectEvent(() => {
      const handleKeyDown = (event: LockedDOMKeyboardEvent): void => {
        handleShowcaseEscapeKey(event, state, clear);
      };
      if (state.draggedId !== undefined) {
        addEventListener("keydown", handleKeyDown);
      }
      return (): void => {
        removeEventListener("keydown", handleKeyDown);
      };
    });
    useEffect(() => startWatching(), [clear, state.draggedId, state.drawerId]);
  },
  useShowcaseReorderSetup = function useShowcaseReorderSetup(
    options: UseShowcaseReorderOptions,
  ): ShowcaseReorderSetup {
    const onDropTargetChange = useRef<(() => void) | undefined>(undefined),
      state = useShowcaseReorderStates(onDropTargetChange),
      references = useShowcaseReorderBindings(options, state),
      clear = createShowcaseClear(state, references.clearSpring);

    useLayoutEffect(() => {
      onDropTargetChange.current = (): void => {
        options.onDragState?.(buildDragState(state));
      };
    });

    useShowcaseDragStateEffect(state, options.onDragState);
    useShowcaseEscapeEffect(state, clear);

    return { clear, references, state };
  },
  buildShowcaseReorderContext = function buildShowcaseReorderContext(
    options: UseShowcaseReorderOptions,
    setup: ShowcaseReorderSetup,
  ): ShowcaseReorderContext {
    const { references, state } = setup;
    return {
      ...state,
      clear: setup.clear,
      clearDropTarget: (): void => {
        state.setDropTarget((): undefined => undefined);
      },
      clearSpring: references.clearSpring,
      clearSpringForNode: references.clearSpringForNode,
      getLatestNodes: references.getLatestNodes,
      onMove: options.onMove,
      onReorder: options.onReorder,
      startSpring: references.startSpring,
    };
  },
  { useReorderActions } = showcaseReorderActionsModule,
  // oxlint-disable-next-line max-lines-per-function -- composes setup/context/actions
  useShowcaseReorder = function useShowcaseReorder(
    options: UseShowcaseReorderOptions,
  ): ShowcaseReorderController {
    const setup = useShowcaseReorderSetup(options),
      context = buildShowcaseReorderContext(options, setup),
      actions = useReorderActions({
        clear: context.clear,
        ...createDragHandlers(context),
        ...createDropHandlers(context),
        ...createDrawerHandlers(context),
      });
    return {
      draggedId: setup.state.draggedId,
      drawerId: setup.state.drawerId,
      drawerTarget: setup.state.drawerTarget,
      dropTarget: setup.state.dropTarget,
      springId: setup.state.springId,
      ...actions,
      actions,
    };
  };

export default useShowcaseReorder;
