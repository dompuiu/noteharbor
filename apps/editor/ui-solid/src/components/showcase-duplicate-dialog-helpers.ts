/* oxlint-disable eslint/init-declarations, eslint/max-lines-per-function, unicorn/catch-error-name -- The showcase-duplicate-dialog-helpers module keeps the ported React structure and co-located handlers. */
import { type Setter, createEffect } from "solid-js";
import showcaseDuplicateModule, {
  type DuplicateTreeState,
} from "../lib/showcase-duplicate";
import type DomainTypes from "../types/domain";

interface PerformDuplicateRequestOptions {
  readonly noun: string;
  readonly onClose?: () => void;
  readonly onDuplicate: (
    showcaseIdSolid: number,
    parentIdSolid?: number,
  ) => Promise<void> | void;
  readonly setBusy: (isBusySolid: boolean) => void;
  readonly setError: (messageSolid: string) => void;
  readonly target: {
    readonly parentId: number | undefined;
    readonly selectedId: number;
  };
}

type TreeQueryKeySource = string | undefined | (() => string | undefined);

const { placesCategory: placesCategorySolid } = showcaseDuplicateModule,
  initialShowcaseIdSolid = function initialShowcaseIdSolid(
    showcasesSolid: readonly DomainTypes.Showcase[],
    isGroupingSolid: boolean,
    sourceSolid: DomainTypes.ShowcaseNode,
  ): number | undefined {
    if (isGroupingSolid) {
      return showcasesSolid[0]?.id ?? undefined;
    }

    return (
      showcasesSolid.find(
        (showcaseSolid) =>
          !placesCategorySolid(showcaseSolid, sourceSolid.category_id),
      )?.id ?? undefined
    );
  },
  duplicateParentIdForSolid = function duplicateParentIdForSolid(
    isGroupingSolid: boolean,
    parentIdSolid: number | undefined,
  ): number | undefined {
    if (isGroupingSolid) {
      return parentIdSolid;
    }
    return undefined;
  },
  duplicateSubmitTargetSolid =
    function duplicateSubmitTargetSolid(optionsSolid: {
      readonly busy: boolean;
      readonly isGrouping: boolean;
      readonly parentId: number | undefined;
      readonly selectedId: number | undefined;
    }): { parentId: number | undefined; selectedId: number } | undefined {
      const {
        busy: busySolid,
        isGrouping: isGroupingSolid,
        parentId: parentIdSolid,
        selectedId: selectedIdSolid,
      } = optionsSolid;
      if (selectedIdSolid === undefined || busySolid) {
        return undefined;
      }
      if (isGroupingSolid && parentIdSolid === undefined) {
        return undefined;
      }
      return {
        parentId: duplicateParentIdForSolid(isGroupingSolid, parentIdSolid),
        selectedId: selectedIdSolid,
      };
    },
  duplicateErrorMessageSolid = function duplicateErrorMessageSolid(
    submitErrorSolid: unknown,
    nounSolid: string,
  ): string {
    if (Error.isError(submitErrorSolid)) {
      return (
        submitErrorSolid.message || `Could not duplicate the ${nounSolid}.`
      );
    }
    return `Could not duplicate the ${nounSolid}.`;
  },
  performDuplicateRequestSolid = async function performDuplicateRequestSolid(
    optionsSolid: PerformDuplicateRequestOptions,
  ): Promise<void> {
    const {
        noun: nounSolid,
        onClose: onCloseSolid,
        onDuplicate: onDuplicateSolid,
        setBusy: setBusySolid,
        setError: setErrorSolid,
        target: targetSolid,
      } = optionsSolid,
      closeSolid = onCloseSolid ?? ((): void => undefined);
    setBusySolid(true);
    setErrorSolid("");
    try {
      await onDuplicateSolid(targetSolid.selectedId, targetSolid.parentId);
      closeSolid();
    } catch (submitErrorSolid) {
      setErrorSolid(duplicateErrorMessageSolid(submitErrorSolid, nounSolid));
      setBusySolid(false);
    }
  },
  readTreeQueryKeySolid = function readTreeQueryKeySolid(
    sourceSolid: TreeQueryKeySource,
  ): string | undefined {
    if (typeof sourceSolid === "function") {
      return sourceSolid();
    }
    return sourceSolid;
  },
  usePreparedTreeQuerySolid = function usePreparedTreeQuerySolid(
    treeQueryKeySolid: TreeQueryKeySource,
    setTreeSolid: Setter<DuplicateTreeState>,
    setParentIdSolid: Setter<number | undefined>,
  ): void {
    let preparedTreeQueryKeySolid: string | undefined;
    createEffect(
      () => readTreeQueryKeySolid(treeQueryKeySolid),
      (treeQueryKeyValueSolid) => {
        if (preparedTreeQueryKeySolid === treeQueryKeyValueSolid) {
          return;
        }

        preparedTreeQueryKeySolid = treeQueryKeyValueSolid;
        if (treeQueryKeyValueSolid === undefined) {
          return;
        }

        setTreeSolid({ choices: [], error: "", status: "loading" });
        setParentIdSolid(undefined);
      },
    );
  },
  showcaseDuplicateDialogHelpersModuleSolid = {
    duplicateSubmitTarget: duplicateSubmitTargetSolid,
    initialShowcaseId: initialShowcaseIdSolid,
    performDuplicateRequest: performDuplicateRequestSolid,
    usePreparedTreeQuery: usePreparedTreeQuerySolid,
  };

export default showcaseDuplicateDialogHelpersModuleSolid;
