"use no memo";

import {
  type Dispatch,
  type SetStateAction,
  useEffect,
  useEffectEvent,
  useState,
} from "react";
import type DomainTypes from "../types/domain";
import type ShowcaseReorderContext from "./showcase-reorder-context";
import type ShowcaseReorderController from "./showcase-reorder-controller";
import createDragHandlers from "./showcase-reorder-drag";
import createDrawerHandlers from "./showcase-reorder-drawer";
import createDropHandlers from "./showcase-reorder-drop";
import showcaseReorderActionsModule from "./use-showcase-reorder-actions";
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

interface ShowcaseReorderControllerState {
  readonly clear: () => void;
  readonly draggedId: number | undefined;
  readonly drawerId: number | undefined;
  readonly drawerTarget: ReorderDrawerTarget | undefined;
  readonly dropTarget: ReorderDropTarget | undefined;
  readonly springId: number | undefined;
}

// Drag state for one level. HTML5 `draggable`, `dataTransfer`, and the order
// Targets mirror the old reorder hook; a container's middle adds a spring that
// Opens its children as precise drop rows, and the owner applies the move.
const useShowcaseReorderStates =
    function useShowcaseReorderStates(): ShowcaseReorderStates {
      const [draggedId, setDraggedId] = useState<number | undefined>(),
        [dropTarget, setDropTarget] = useState<ReorderDropTarget | undefined>(),
        [drawerId, setDrawerId] = useState<number | undefined>(),
        [springId, setSpringId] = useState<number | undefined>(),
        [drawerTarget, setDrawerTarget] = useState<ReorderDrawerTarget>();

      return {
        draggedId,
        drawerId,
        drawerTarget,
        dropTarget,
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
    state: ShowcaseReorderStates,
  ): ShowcaseDragState {
    return {
      drawerId: state.drawerId,
      drawerTarget: state.drawerTarget,
      sourceId: state.draggedId,
      springId: state.springId,
      target: state.dropTarget,
    };
  },
  useShowcaseDragStateEffect = function useShowcaseDragStateEffect(
    state: ShowcaseReorderStates,
    onDragState: ((state?: ShowcaseDragState) => void) | undefined,
  ): void {
    const notifyDragState = useEffectEvent(() => {
      onDragState?.(buildDragState(state));
    });

    useEffect(() => {
      notifyDragState();
    }, [
      state.draggedId,
      state.dropTarget,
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
  watchShowcaseEscape = function watchShowcaseEscape(
    state: ShowcaseReorderStates,
    clear: () => void,
  ): () => void {
    const handleKeyDown = function handleKeyDown(
      event: LockedDOMKeyboardEvent,
    ): void {
      handleShowcaseEscapeKey(event, state, clear);
    };

    if (state.draggedId !== undefined) {
      addEventListener("keydown", handleKeyDown);
    }
    return (): void => {
      removeEventListener("keydown", handleKeyDown);
    };
  },
  useShowcaseEscapeEffect = function useShowcaseEscapeEffect(
    state: ShowcaseReorderStates,
    clear: () => void,
  ): void {
    const startWatching = useEffectEvent(() =>
      watchShowcaseEscape(state, clear),
    );

    useEffect(() => startWatching(), [clear, state.draggedId, state.drawerId]);
  },
  useShowcaseReorderSetup = function useShowcaseReorderSetup(
    options: UseShowcaseReorderOptions,
  ): ShowcaseReorderSetup {
    const state = useShowcaseReorderStates(),
      references = useShowcaseReorderBindings(options, state),
      clear = createShowcaseClear(state, references.clearSpring);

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
  buildShowcaseControllerState = function buildShowcaseControllerState(
    state: ShowcaseReorderStates,
    clear: () => void,
  ): ShowcaseReorderControllerState {
    return {
      clear,
      draggedId: state.draggedId,
      drawerId: state.drawerId,
      drawerTarget: state.drawerTarget,
      dropTarget: state.dropTarget,
      springId: state.springId,
    };
  },
  buildShowcaseReorderActions = function buildShowcaseReorderActions(
    context: ShowcaseReorderContext,
  ): ShowcaseReorderController["actions"] {
    return {
      clear: context.clear,
      ...createDragHandlers(context),
      ...createDropHandlers(context),
      ...createDrawerHandlers(context),
    };
  },
  { useReorderActions } = showcaseReorderActionsModule,
  useShowcaseReorder = function useShowcaseReorder(
    options: UseShowcaseReorderOptions,
  ): ShowcaseReorderController {
    const setup = useShowcaseReorderSetup(options),
      context = buildShowcaseReorderContext(options, setup),
      actions = useReorderActions(buildShowcaseReorderActions(context));
    return {
      ...buildShowcaseControllerState(setup.state, setup.clear),
      ...actions,
      actions,
    };
  };

export default useShowcaseReorder;
