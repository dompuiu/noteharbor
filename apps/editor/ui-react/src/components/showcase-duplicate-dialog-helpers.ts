import { type Dispatch, type SetStateAction, useState } from "react";
import showcaseDuplicateModule, {
  type DuplicateTreeState,
} from "../lib/showcase-duplicate";
import type DomainTypes from "../types/domain";

interface PerformDuplicateRequestOptions {
  readonly noun: string;
  readonly onClose?: () => void;
  readonly onDuplicate: (
    showcaseId: number,
    parentId?: number,
  ) => Promise<void> | void;
  readonly setBusy: (isBusy: boolean) => void;
  readonly setError: (message: string) => void;
  readonly target: {
    readonly parentId: number | undefined;
    readonly selectedId: number;
  };
}

const { placesCategory } = showcaseDuplicateModule,
  initialShowcaseId = function initialShowcaseId(
    showcases: readonly DomainTypes.Showcase[],
    isGrouping: boolean,
    source: DomainTypes.ShowcaseNode,
  ): number | undefined {
    if (isGrouping) {
      return showcases[0]?.id ?? undefined;
    }

    return (
      showcases.find(
        (showcase) => !placesCategory(showcase, source.category_id),
      )?.id ?? undefined
    );
  },
  duplicateParentIdFor = function duplicateParentIdFor(
    isGrouping: boolean,
    parentId: number | undefined,
  ): number | undefined {
    if (isGrouping) {
      return parentId;
    }
    return undefined;
  },
  duplicateSubmitTarget = function duplicateSubmitTarget(options: {
    readonly busy: boolean;
    readonly isGrouping: boolean;
    readonly parentId: number | undefined;
    readonly selectedId: number | undefined;
  }): { parentId: number | undefined; selectedId: number } | undefined {
    const { busy, isGrouping, parentId, selectedId } = options;
    if (selectedId === undefined || busy) {
      return undefined;
    }
    if (isGrouping && parentId === undefined) {
      return undefined;
    }
    return {
      parentId: duplicateParentIdFor(isGrouping, parentId),
      selectedId,
    };
  },
  duplicateErrorMessage = function duplicateErrorMessage(
    submitError: unknown,
    noun: string,
  ): string {
    if (Error.isError(submitError)) {
      return submitError.message || `Could not duplicate the ${noun}.`;
    }
    return `Could not duplicate the ${noun}.`;
  },
  performDuplicateRequest = async function performDuplicateRequest(
    options: PerformDuplicateRequestOptions,
  ): Promise<void> {
    const { noun, onClose, onDuplicate, setBusy, setError, target } = options,
      close = onClose ?? ((): void => undefined);
    setBusy(true);
    setError("");
    try {
      await onDuplicate(target.selectedId, target.parentId);
      close();
    } catch (submitError) {
      setError(duplicateErrorMessage(submitError, noun));
      setBusy(false);
    }
  },
  usePreparedTreeQuery = function usePreparedTreeQuery(
    treeQueryKey: string | undefined,
    setTree: Dispatch<SetStateAction<DuplicateTreeState>>,
    setParentId: Dispatch<SetStateAction<number | undefined>>,
  ): void {
    const [preparedTreeQueryKey, setPreparedTreeQueryKey] = useState<
      string | undefined
    >();
    if (preparedTreeQueryKey === treeQueryKey) {
      return;
    }

    setPreparedTreeQueryKey(treeQueryKey);
    if (treeQueryKey === undefined) {
      return;
    }

    setTree({ choices: [], error: "", status: "loading" });
    setParentId(undefined);
  },
  showcaseDuplicateDialogHelpersModule = {
    duplicateSubmitTarget,
    initialShowcaseId,
    performDuplicateRequest,
    usePreparedTreeQuery,
  };

export default showcaseDuplicateDialogHelpersModule;
