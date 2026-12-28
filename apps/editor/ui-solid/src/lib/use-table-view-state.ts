/* oxlint-disable eslint/max-lines-per-function -- Persisted view state hook wires signals and two storage-sync effects. */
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
  const initial = options.load(options.key()),
    [state, setSignal] = createSignal<DomainTypes.VisibleTableState>(initial),
    setState: TableViewStateResult["setState"] = function setState(updater) {
      if (typeof updater === "function") {
        setSignal((current) => updater(current));
        return;
      }
      setSignal(updater);
    };
  let activeKey = options.key(),
    adopted = initial;

  createEffect(
    () => options.key(),
    (nextKey) => {
      if (nextKey === activeKey) {
        return;
      }
      const loaded = options.load(nextKey);
      activeKey = nextKey;
      adopted = loaded;
      setSignal(() => loaded);
    },
  );

  createEffect(
    () => state(),
    (value) => {
      if (activeKey === undefined || value === adopted) {
        return;
      }
      options.save(activeKey, value);
    },
  );

  return { setState, state };
};

export default useTableViewState;
