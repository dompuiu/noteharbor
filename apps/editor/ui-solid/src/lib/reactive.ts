/* oxlint-disable typescript/prefer-readonly-parameter-types, import/no-named-export -- Reactive primitives wrap Solid store drafts and effect callbacks, and export their public types beside the default module. */
import {
  type Accessor,
  createDeferred,
  createEffect,
  createStore,
  createUniqueId,
  onSettled,
} from "solid-js";

interface ExternalStore<T> {
  readonly getSnapshot: () => T;
  readonly subscribe: (listener: () => void) => () => void;
}

interface ReducerStore<State, Action> {
  readonly dispatch: (action: Action) => void;
  readonly state: Accessor<State>;
}

interface PageFocusController {
  readonly focus: () => void;
  readonly setAnchor: (element: LockedHTMLElement | null) => void;
}

interface DragStateStore<DragState> {
  readonly getSnapshot: () => DragState | undefined;
  readonly setSnapshot: (next: DragState | undefined) => void;
  readonly subscribe: (listener: () => void) => () => void;
}

// Subscribe a Solid accessor to a plain external store. The initial value is
// Read once at creation; later snapshots land from the store's own callback.
// eslint-disable-next-line max-lines-per-function -- subscribes, seeds, and exposes one snapshot.
const createExternalStore = function createExternalStore<T>(
    store: Readonly<ExternalStore<T>>,
  ): Accessor<T> {
    const [state, setState] = createStore<{ value: T }>({
        value: store.getSnapshot(),
      }),
      read = function read(): T {
        return state.value;
      };

    onSettled(() => {
      const sync = function sync(): void {
          setState((draft) => {
            draft.value = store.getSnapshot();
          });
        },
        unsubscribe = store.subscribe(sync);
      sync();
      return unsubscribe;
    });

    return read;
  },
  // Reducer state held in a Solid store, matching the React `useReducer` seam
  // For transitions that return the next immutable state.
  createReducerStore = function createReducerStore<State, Action>(
    reducer: (state: State, action: Action) => State,
    initialState: State,
  ): ReducerStore<State, Action> {
    const [store, setStore] = createStore<{ value: State }>({
        value: initialState,
      }),
      state: Accessor<State> = () => store.value,
      dispatch = function dispatch(action: Action): void {
        setStore((draft) => {
          draft.value = reducer(draft.value, action);
        });
      };

    return { dispatch, state };
  },
  // Lag a derived value behind its source without dropping the last painted
  // Answer while the new one computes.
  createDeferredValue = function createDeferredValue<T>(
    source: Accessor<T>,
  ): Accessor<T> {
    return createDeferred(() => source());
  },
  // Stable component-local DOM id for label and aria references.
  createDomId = function createDomId(prefix = "nh"): string {
    return `${prefix}-${createUniqueId()}`;
  },
  // Callback-driven focus controller for the shell's page anchor. Components
  // Keep the controller object instead of a mutable ref box.
  createPageFocusController =
    function createPageFocusController(): PageFocusController {
      const anchor: { value?: LockedHTMLElement } = {};
      return {
        focus: function focus(): void {
          anchor.value?.focus({ preventScroll: true });
        },
        setAnchor: function setAnchor(element: LockedHTMLElement | null): void {
          anchor.value = element ?? undefined;
        },
      };
    },
  // Run a callback whenever the source changes, passing its latest value.
  createLatestEffect = function createLatestEffect<T>(
    source: Accessor<T>,
    apply: (value: T) => void,
  ): void {
    createEffect(source, apply);
  },
  // Drag state lives in a plain snapshot store; the canvas and its ancestor
  // Rail subscribe to the same value without prop drilling.
  // eslint-disable-next-line max-lines-per-function -- owns the drag snapshot and listener subscription.
  createDragStore = function createDragStore<
    DragState,
  >(): DragStateStore<DragState> {
    const state: { snapshot: DragState | undefined } = { snapshot: undefined },
      listeners = new Set<() => void>();
    return {
      getSnapshot: function getSnapshot(): DragState | undefined {
        return state.snapshot;
      },
      setSnapshot: function setSnapshot(next: DragState | undefined): void {
        if (next === state.snapshot) {
          return;
        }
        state.snapshot = next;
        for (const listener of listeners) {
          listener();
        }
      },
      subscribe: function subscribe(listener: () => void): () => void {
        listeners.add(listener);
        return (): void => {
          listeners.delete(listener);
        };
      },
    };
  },
  reactiveModule = {
    createDeferredValue,
    createDomId,
    createDragStore,
    createExternalStore,
    createLatestEffect,
    createPageFocusController,
    createReducerStore,
  };

export type { PageFocusController };
export default reactiveModule;
