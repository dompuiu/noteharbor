/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/no-ternary, eslint/one-var, eslint/sort-imports, eslint/sort-keys, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style, unicorn/consistent-function-scoping, unicorn/no-useless-undefined -- The showcase-reorder module keeps the ported React structure and co-located handlers. */
import {
  type Accessor,
  createEffect,
  createSignal,
  type Setter,
} from "solid-js";
import type DomainTypes from "../types/domain";
import type ShowcaseReorderContext from "./showcase-reorder-context";
import type ShowcaseReorderController from "./showcase-reorder-controller";
import createDragHandlers from "./showcase-reorder-drag";
import createDrawerHandlers from "./showcase-reorder-drawer";
import createDropHandlers from "./showcase-reorder-drop";
import showcaseReorderDropTargetDomModule from "./showcase-reorder-drop-target-dom";
import useShowcaseReorderReferences from "./showcase-reorder-references";
import showcaseReorderActionsModule from "./use-showcase-reorder-actions";

type ReorderDropTarget = NonNullable<ShowcaseReorderContext["dropTarget"]>;
type ReorderDrawerTarget = NonNullable<ShowcaseReorderContext["drawerTarget"]>;
type NodesSource =
  | readonly DomainTypes.ShowcaseNode[]
  | (() => readonly DomainTypes.ShowcaseNode[]);

interface ShowcaseDragState {
  readonly sourceId: number | undefined;
  readonly target: ReorderDropTarget | undefined;
  readonly drawerId: number | undefined;
  readonly drawerTarget: ReorderDrawerTarget | undefined;
  readonly springId: number | undefined;
}

interface UseShowcaseReorderOptions {
  readonly nodes: NodesSource;
  readonly onDragState?: (state?: ShowcaseDragState) => void;
  readonly onReorder?: (orderedIds: readonly number[]) => void;
  readonly onMove?: (sourceId: number, parentId: number, index: number) => void;
}

type SignalValue = number | ReorderDropTarget | ReorderDrawerTarget;

interface SignalState<Value> {
  readonly reference: LockedReferenceObject<Value | undefined>;
  readonly set: Setter<Value | undefined>;
  readonly signal: Accessor<Value | undefined>;
}

interface ReorderStateView {
  readonly draggedId: number | undefined;
  readonly drawerId: number | undefined;
  readonly drawerTarget: ReorderDrawerTarget | undefined;
  readonly dropTarget: ReorderDropTarget | undefined;
  readonly springId: number | undefined;
  readonly draggedState: SignalState<number>;
  readonly drawerState: SignalState<number>;
  readonly drawerTargetState: SignalState<ReorderDrawerTarget>;
  readonly dropState: SignalState<ReorderDropTarget>;
  readonly springState: SignalState<number>;
  readonly setDraggedId: Setter<number | undefined>;
  readonly setDrawerId: Setter<number | undefined>;
  readonly setDrawerTarget: Setter<ReorderDrawerTarget | undefined>;
  readonly setDropTarget: Setter<ReorderDropTarget | undefined>;
  readonly setSpringId: Setter<number | undefined>;
}

const {
    resolveDropTarget: resolveDropTargetSolid,
    syncDropTargetDom: syncDropTargetDomSolid,
  } = showcaseReorderDropTargetDomModule,
  { useReorderActions: useReorderActionsSolid } = showcaseReorderActionsModule,
  resolveNodesSolid = function resolveNodesSolid(
    nodesSolid: NodesSource,
  ): readonly DomainTypes.ShowcaseNode[] {
    if (typeof nodesSolid === "function") {
      return nodesSolid();
    }
    return nodesSolid;
  },
  createSignalStateSolid = function createSignalStateSolid<
    Value extends SignalValue,
  >(initialSolid: Value | undefined): SignalState<Value> {
    const [signalSolid, setSignalSolid] = createSignal<Value | undefined>(
        initialSolid as never,
      ),
      referenceSolid: LockedReferenceObject<Value | undefined> = {
        current: initialSolid,
      },
      setSolid = function setSolid(
        valueSolid:
          | Value
          | undefined
          | ((current: Value | undefined) => Value | undefined),
      ): Value | undefined {
        const nextSolid =
          typeof valueSolid === "function"
            ? valueSolid(referenceSolid.current)
            : valueSolid;
        referenceSolid.current = nextSolid;
        (setSignalSolid as unknown as (next: Value | undefined) => void)(
          nextSolid,
        );
        return nextSolid;
      };
    return {
      reference: referenceSolid,
      set: setSolid as Setter<Value | undefined>,
      signal: signalSolid,
    };
  },
  readStateValueSolid = function readStateValueSolid<Value extends SignalValue>(
    valueSolid:
      | Value
      | undefined
      | ((current: Value | undefined) => Value | undefined),
    currentSolid: Value | undefined,
  ): Value | undefined {
    if (typeof valueSolid === "function") {
      return valueSolid(currentSolid);
    }
    return valueSolid;
  },
  createDropStateSolid = function createDropStateSolid(
    onChangeSolid: () => void,
  ): SignalState<ReorderDropTarget> {
    const [signalSolid, setSignalSolid] = createSignal<
        ReorderDropTarget | undefined
      >(),
      referenceSolid: LockedReferenceObject<ReorderDropTarget | undefined> = {
        current: undefined,
      },
      setDropTargetSolid = function setDropTargetSolid(
        valueSolid:
          | ReorderDropTarget
          | undefined
          | ((
              current: ReorderDropTarget | undefined,
            ) => ReorderDropTarget | undefined),
      ): ReorderDropTarget | undefined {
        const nextSolid = resolveDropTargetSolid(
          readStateValueSolid(valueSolid, referenceSolid.current),
          referenceSolid.current,
        );
        if (
          referenceSolid.current?.nodeId === nextSolid?.nodeId &&
          referenceSolid.current?.placement === nextSolid?.placement
        ) {
          return nextSolid;
        }
        syncDropTargetDomSolid(referenceSolid.current, nextSolid);
        referenceSolid.current = nextSolid;
        setSignalSolid(nextSolid);
        onChangeSolid();
        return nextSolid;
      };
    return {
      reference: referenceSolid,
      set: setDropTargetSolid as Setter<ReorderDropTarget | undefined>,
      signal: signalSolid,
    };
  },
  // Escape steps out one layer at a time: the open drawer first (the drag goes
  // On), then the drag itself. The browser still ends the native drag, but
  // Nothing is left armed in the canvas.
  handleShowcaseEscapeKeySolid = function handleShowcaseEscapeKeySolid(
    eventSolid: LockedDOMKeyboardEvent,
    stateSolid: ReorderStateView,
    clearSolid: () => void,
  ): void {
    if (eventSolid.key !== "Escape") {
      return;
    }
    eventSolid.preventDefault();
    if (stateSolid.drawerId !== undefined) {
      stateSolid.setDrawerId(undefined);
      stateSolid.setDrawerTarget(undefined);
      stateSolid.setDropTarget(undefined);
      return;
    }
    clearSolid();
  },
  useShowcaseReorderSolid = function useShowcaseReorderSolid(
    optionsSolid: UseShowcaseReorderOptions,
  ): ShowcaseReorderController {
    const draggedStateSolid = createSignalStateSolid<number>(undefined),
      drawerStateSolid = createSignalStateSolid<number>(undefined),
      drawerTargetStateSolid =
        createSignalStateSolid<ReorderDrawerTarget>(undefined),
      springStateSolid = createSignalStateSolid<number>(undefined),
      notifyDropTargetChangeSolid: { current?: () => void } = {},
      dropStateSolid = createDropStateSolid((): void => {
        notifyDropTargetChangeSolid.current?.();
      }),
      stateSolid: ReorderStateView = {
        get draggedId(): number | undefined {
          return draggedStateSolid.reference.current;
        },
        get drawerId(): number | undefined {
          return drawerStateSolid.reference.current;
        },
        get drawerTarget(): ReorderDrawerTarget | undefined {
          return drawerTargetStateSolid.reference.current;
        },
        get dropTarget(): ReorderDropTarget | undefined {
          return dropStateSolid.reference.current;
        },
        get springId(): number | undefined {
          return springStateSolid.reference.current;
        },
        draggedState: draggedStateSolid,
        drawerState: drawerStateSolid,
        drawerTargetState: drawerTargetStateSolid,
        dropState: dropStateSolid,
        springState: springStateSolid,
        setDraggedId: draggedStateSolid.set,
        setDrawerId: drawerStateSolid.set,
        setDrawerTarget: drawerTargetStateSolid.set,
        setDropTarget: dropStateSolid.set,
        setSpringId: springStateSolid.set,
      },
      buildDragStateSolid = function buildDragStateSolid(): ShowcaseDragState {
        return {
          drawerId: stateSolid.drawerId,
          drawerTarget: stateSolid.drawerTarget,
          sourceId: stateSolid.draggedId,
          springId: stateSolid.springId,
          target: stateSolid.dropTarget,
        };
      },
      referencesSolid = useShowcaseReorderReferences({
        get nodes(): readonly DomainTypes.ShowcaseNode[] {
          return resolveNodesSolid(optionsSolid.nodes);
        },
        get onDragState(): (() => void) | undefined {
          return optionsSolid.onDragState;
        },
        setDrawerId: drawerStateSolid.set,
        setDrawerTarget: drawerTargetStateSolid.set,
        setSpringId: springStateSolid.set,
        get springId(): number | undefined {
          return springStateSolid.reference.current;
        },
      }),
      clearSolid = function clearSolid(): void {
        referencesSolid.clearSpring();
        stateSolid.setDraggedId(undefined);
        stateSolid.setDropTarget(undefined);
        stateSolid.setDrawerId(undefined);
        stateSolid.setDrawerTarget(undefined);
      };

    notifyDropTargetChangeSolid.current = (): void => {
      optionsSolid.onDragState?.(buildDragStateSolid());
    };

    createEffect(
      () => {
        const sourceIdSolid = draggedStateSolid.signal(),
          drawerIdSolid = drawerStateSolid.signal(),
          drawerTargetSolid = drawerTargetStateSolid.signal(),
          springIdSolid = springStateSolid.signal();
        return {
          dragState: {
            drawerId: drawerIdSolid,
            drawerTarget: drawerTargetSolid,
            sourceId: sourceIdSolid,
            springId: springIdSolid,
            target: dropStateSolid.reference.current,
          },
          onDragState: optionsSolid.onDragState,
        };
      },
      (stateValueSolid): void => {
        stateValueSolid.onDragState?.(stateValueSolid.dragState);
      },
    );

    createEffect(
      () => ({
        draggedId: draggedStateSolid.signal(),
        drawerId: drawerStateSolid.signal(),
      }),
      (stateValueSolid): (() => void) => {
        if (stateValueSolid.draggedId === undefined) {
          return (): void => {
            return;
          };
        }
        const handleKeyDownSolid = function handleKeyDownSolid(
          eventSolid: KeyboardEvent,
        ): void {
          handleShowcaseEscapeKeySolid(eventSolid, stateSolid, clearSolid);
        };
        addEventListener("keydown", handleKeyDownSolid);
        return (): void => {
          removeEventListener("keydown", handleKeyDownSolid);
        };
      },
    );

    const contextSolid: ShowcaseReorderContext = {
        get draggedId(): number | undefined {
          return stateSolid.draggedId;
        },
        get drawerId(): number | undefined {
          return stateSolid.drawerId;
        },
        get drawerTarget(): ReorderDrawerTarget | undefined {
          return stateSolid.drawerTarget;
        },
        get dropTarget(): ReorderDropTarget | undefined {
          return stateSolid.dropTarget;
        },
        get springId(): number | undefined {
          return stateSolid.springId;
        },
        clear: clearSolid,
        clearDropTarget: (): void => {
          stateSolid.setDropTarget(undefined);
        },
        clearSpring: referencesSolid.clearSpring,
        clearSpringForNode: referencesSolid.clearSpringForNode,
        getLatestNodes: referencesSolid.getLatestNodes,
        get onMove():
          | ((sourceId: number, parentId: number, index: number) => void)
          | undefined {
          return optionsSolid.onMove;
        },
        get onReorder(): ((orderedIds: readonly number[]) => void) | undefined {
          return optionsSolid.onReorder;
        },
        setDraggedId: stateSolid.setDraggedId,
        setDrawerId: stateSolid.setDrawerId,
        setDrawerTarget: stateSolid.setDrawerTarget,
        setDropTarget: stateSolid.setDropTarget,
        startSpring: referencesSolid.startSpring,
      },
      actionsSolid = useReorderActionsSolid({
        clear: contextSolid.clear,
        ...createDragHandlers(contextSolid),
        ...createDropHandlers(contextSolid),
        ...createDrawerHandlers(contextSolid),
      });

    return {
      get draggedId(): number | undefined {
        return draggedStateSolid.signal();
      },
      get drawerId(): number | undefined {
        return drawerStateSolid.signal();
      },
      get drawerTarget(): ReorderDrawerTarget | undefined {
        return drawerTargetStateSolid.signal();
      },
      get dropTarget(): ReorderDropTarget | undefined {
        return dropStateSolid.signal();
      },
      get springId(): number | undefined {
        return springStateSolid.signal();
      },
      ...actionsSolid,
      actions: actionsSolid,
    };
  };

export default useShowcaseReorderSolid;
