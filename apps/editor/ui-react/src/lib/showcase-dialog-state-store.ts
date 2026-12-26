"use no memo";

import type { AddTarget, NameDialogState } from "./showcase-screen";
import { type Dispatch, type SetStateAction, useRef, useState } from "react";

interface ShowcaseAddState {
  readonly addTarget: AddTarget | undefined;
  readonly replaceNodeId: number | undefined;
  readonly setAddTarget: Dispatch<SetStateAction<AddTarget | undefined>>;
  readonly setReplaceNodeId: Dispatch<SetStateAction<number | undefined>>;
}

interface ShowcaseSiblingState {
  readonly setSiblingTrayNodeId: Dispatch<SetStateAction<number | undefined>>;
  readonly siblingTrayNodeId: number | undefined;
  readonly siblingTrayReturnNodeIdReference: LockedReferenceObject<
    number | undefined
  >;
}

interface ShowcaseNameState {
  readonly editShellId: number | undefined;
  readonly moveTargetId: number | undefined;
  readonly nameDialog: NameDialogState | undefined;
  readonly setEditShellId: Dispatch<SetStateAction<number | undefined>>;
  readonly setMoveTargetId: Dispatch<SetStateAction<number | undefined>>;
  readonly setNameDialog: Dispatch<SetStateAction<NameDialogState | undefined>>;
}

interface ShowcaseDuplicateState {
  readonly duplicateReturnNodeIdReference: LockedReferenceObject<
    number | undefined
  >;
  readonly duplicateSourceId: number | undefined;
  readonly setDuplicateSourceId: Dispatch<SetStateAction<number | undefined>>;
}

const useShowcaseAddState = function useShowcaseAddState(): ShowcaseAddState {
    const [addTarget, setAddTarget] = useState<AddTarget | undefined>(),
      [replaceNodeId, setReplaceNodeId] = useState<number | undefined>();
    return { addTarget, replaceNodeId, setAddTarget, setReplaceNodeId };
  },
  useShowcaseSiblingState =
    function useShowcaseSiblingState(): ShowcaseSiblingState {
      const [siblingTrayNodeId, setSiblingTrayNodeId] = useState<
          number | undefined
        >(),
        siblingTrayReturnNodeIdReference = useRef<number | undefined>(
          undefined,
        );
      return {
        setSiblingTrayNodeId,
        siblingTrayNodeId,
        siblingTrayReturnNodeIdReference,
      };
    },
  useShowcaseNameState = function useShowcaseNameState(): ShowcaseNameState {
    const [nameDialog, setNameDialog] = useState<NameDialogState | undefined>(),
      [editShellId, setEditShellId] = useState<number | undefined>(),
      [moveTargetId, setMoveTargetId] = useState<number | undefined>();
    return {
      editShellId,
      moveTargetId,
      nameDialog,
      setEditShellId,
      setMoveTargetId,
      setNameDialog,
    };
  },
  useShowcaseDuplicateState =
    function useShowcaseDuplicateState(): ShowcaseDuplicateState {
      const [duplicateSourceId, setDuplicateSourceId] = useState<
          number | undefined
        >(),
        duplicateReturnNodeIdReference = useRef<number | undefined>(undefined);
      return {
        duplicateReturnNodeIdReference,
        duplicateSourceId,
        setDuplicateSourceId,
      };
    },
  showcaseDialogStateStoreModule = {
    useShowcaseAddState,
    useShowcaseDuplicateState,
    useShowcaseNameState,
    useShowcaseSiblingState,
  };

export default showcaseDialogStateStoreModule;
