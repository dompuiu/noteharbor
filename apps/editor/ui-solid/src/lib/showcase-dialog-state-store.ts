/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports -- The showcase-dialog-state-store module keeps the ported React structure and co-located handlers. */
import { type Setter, createSignal } from "solid-js";
import type { AddTarget, NameDialogState } from "./showcase-screen";

interface ShowcaseAddState {
  readonly addTarget: AddTarget | undefined;
  readonly replaceNodeId: number | undefined;
  readonly setAddTarget: Setter<AddTarget | undefined>;
  readonly setReplaceNodeId: Setter<number | undefined>;
}

interface ShowcaseSiblingState {
  readonly setSiblingTrayNodeId: Setter<number | undefined>;
  readonly siblingTrayNodeId: number | undefined;
  readonly siblingTrayReturnNodeIdReference: LockedReferenceObject<
    number | undefined
  >;
}

interface ShowcaseNameState {
  readonly editShellId: number | undefined;
  readonly moveTargetId: number | undefined;
  readonly nameDialog: NameDialogState | undefined;
  readonly setEditShellId: Setter<number | undefined>;
  readonly setMoveTargetId: Setter<number | undefined>;
  readonly setNameDialog: Setter<NameDialogState | undefined>;
}

interface ShowcaseDuplicateState {
  readonly duplicateReturnNodeIdReference: LockedReferenceObject<
    number | undefined
  >;
  readonly duplicateSourceId: number | undefined;
  readonly setDuplicateSourceId: Setter<number | undefined>;
}

const useShowcaseAddStateSolid =
    function useShowcaseAddStateSolid(): ShowcaseAddState {
      const [addTargetSolid, setAddTargetSolid] = createSignal<
          AddTarget | undefined
        >(),
        [replaceNodeIdSolid, setReplaceNodeIdSolid] = createSignal<
          number | undefined
        >();
      return {
        get addTarget(): AddTarget | undefined {
          return addTargetSolid();
        },
        get replaceNodeId(): number | undefined {
          return replaceNodeIdSolid();
        },
        setAddTarget: setAddTargetSolid,
        setReplaceNodeId: setReplaceNodeIdSolid,
      };
    },
  useShowcaseSiblingStateSolid =
    function useShowcaseSiblingStateSolid(): ShowcaseSiblingState {
      const [siblingTrayNodeIdSolid, setSiblingTrayNodeIdSolid] = createSignal<
          number | undefined
        >(),
        siblingTrayReturnNodeIdReferenceSolid: LockedReferenceObject<
          number | undefined
        > = { current: undefined };
      return {
        setSiblingTrayNodeId: setSiblingTrayNodeIdSolid,
        get siblingTrayNodeId(): number | undefined {
          return siblingTrayNodeIdSolid();
        },
        siblingTrayReturnNodeIdReference: siblingTrayReturnNodeIdReferenceSolid,
      };
    },
  useShowcaseNameStateSolid =
    function useShowcaseNameStateSolid(): ShowcaseNameState {
      const [nameDialogSolid, setNameDialogSolid] = createSignal<
          NameDialogState | undefined
        >(),
        [editShellIdSolid, setEditShellIdSolid] = createSignal<
          number | undefined
        >(),
        [moveTargetIdSolid, setMoveTargetIdSolid] = createSignal<
          number | undefined
        >();
      return {
        get editShellId(): number | undefined {
          return editShellIdSolid();
        },
        get moveTargetId(): number | undefined {
          return moveTargetIdSolid();
        },
        get nameDialog(): NameDialogState | undefined {
          return nameDialogSolid();
        },
        setEditShellId: setEditShellIdSolid,
        setMoveTargetId: setMoveTargetIdSolid,
        setNameDialog: setNameDialogSolid,
      };
    },
  useShowcaseDuplicateStateSolid =
    function useShowcaseDuplicateStateSolid(): ShowcaseDuplicateState {
      const [duplicateSourceIdSolid, setDuplicateSourceIdSolid] = createSignal<
          number | undefined
        >(),
        duplicateReturnNodeIdReferenceSolid: LockedReferenceObject<
          number | undefined
        > = { current: undefined };
      return {
        duplicateReturnNodeIdReference: duplicateReturnNodeIdReferenceSolid,
        get duplicateSourceId(): number | undefined {
          return duplicateSourceIdSolid();
        },
        setDuplicateSourceId: setDuplicateSourceIdSolid,
      };
    },
  showcaseDialogStateStoreModuleSolid = {
    useShowcaseAddState: useShowcaseAddStateSolid,
    useShowcaseDuplicateState: useShowcaseDuplicateStateSolid,
    useShowcaseNameState: useShowcaseNameStateSolid,
    useShowcaseSiblingState: useShowcaseSiblingStateSolid,
  };

export default showcaseDialogStateStoreModuleSolid;
