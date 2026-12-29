/* oxlint-disable eslint/max-lines-per-function -- Persisted view state hook wires signals and one storage-sync effect. */
import { type Accessor, createEffect, createSignal } from "solid-js";
import type DomainTypes from "../types/domain";

interface TableViewStateOptions {
  readonly key: Accessor<string | undefined>;
  readonly load: (key: string | undefined) => DomainTypes.VisibleTableState;
  readonly save: (key: string, state: DomainTypes.VisibleTableState) => void;
}

interface TableViewStateResult {
  readonly state: Accessor<DomainTypes.VisibleTableState>;
  readonly setState: (
    updater:
      | DomainTypes.VisibleTableState
      | ((
          current: DomainTypes.VisibleTableState,
        ) => DomainTypes.VisibleTableState),
  ) => void;
}

// Persists the saved table structure (sort and columns) for whichever screen
// Key is active. Loading a new key adopts storage; only a later user change is
// Written back, so switching collections never rewrites the previous one.
const useTableViewState = function useTableViewState(
  options: Readonly<TableViewStateOptions>,
): TableViewStateResult {
  const tracked: {
      activeKey?: string;
      adopted?: DomainTypes.VisibleTableState;
    } = {},
    [state, setSignal] = createSignal<DomainTypes.VisibleTableState>(() => {
      // Writable derived: reloads and adopts storage when the key changes.
      const key = options.key(),
        loaded = options.load(key);
      tracked.activeKey = key;
      tracked.adopted = loaded;
      return loaded;
    }),
    setState: TableViewStateResult["setState"] = function setState(updater) {
      if (typeof updater === "function") {
        setSignal((current) => updater(current));
        return;
      }
      setSignal(updater);
    };

  createEffect(
    () => ({ key: options.key(), value: state() }),
    (current) => {
      if (
        current.key === undefined ||
        current.key !== tracked.activeKey ||
        current.value === tracked.adopted
      ) {
        return;
      }
      options.save(current.key, current.value);
    },
  );

  return { setState, state };
};

export default useTableViewState;
