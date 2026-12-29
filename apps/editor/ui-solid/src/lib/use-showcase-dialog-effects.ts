/* oxlint-disable eslint/arrow-body-style, typescript/prefer-readonly-parameter-types -- The use-showcase-dialog-effects module keeps the ported React structure and co-located handlers. */
import { createEffect } from "solid-js";
import showcaseScreenModule from "./showcase-screen";

interface UseShowcaseDialogEffectsOptions {
  readonly duplicateReturnNodeIdRef: { readonly current: number | undefined };
  readonly duplicateSourceId: number | undefined;
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly siblingTrayNodeId: number | undefined;
  readonly siblingTrayReturnNodeIdRef: { readonly current: number | undefined };
}

const { showcaseCardSelector: showcaseCardSelectorSolid } =
    showcaseScreenModule,
  focusDuplicateReturnTriggerSolid = function focusDuplicateReturnTriggerSolid(
    sectionReferenceSolid: LockedReferenceObject<LockedHTMLElement | null>,
    nodeIdSolid: number,
  ): void {
    const cardSolid = sectionReferenceSolid.current?.querySelector<HTMLElement>(
        showcaseCardSelectorSolid(nodeIdSolid),
      ),
      triggerSolid = cardSolid?.parentElement?.querySelector<HTMLElement>(
        ".showcase-item-menu-trigger",
      );
    (triggerSolid ?? cardSolid)?.focus();
  },
  restoreDuplicateReturnFocusSolid = function restoreDuplicateReturnFocusSolid(
    duplicateReturnNodeIdReferenceSolid: {
      readonly current: number | undefined;
    },
    duplicateSourceIdSolid: number | undefined,
    sectionReferenceSolid: LockedReferenceObject<LockedHTMLElement | null>,
  ): void {
    if (duplicateSourceIdSolid !== undefined) {
      return;
    }
    const nodeIdSolid = duplicateReturnNodeIdReferenceSolid.current;
    if (nodeIdSolid === undefined) {
      return;
    }
    Reflect.set(duplicateReturnNodeIdReferenceSolid, "current", undefined);
    focusDuplicateReturnTriggerSolid(sectionReferenceSolid, nodeIdSolid);
  },
  focusSiblingTrayChipSolid = function focusSiblingTrayChipSolid(
    sectionReferenceSolid: LockedReferenceObject<LockedHTMLElement | null>,
    nodeIdSolid: number,
  ): void {
    const cellSolid = sectionReferenceSolid.current?.querySelector<HTMLElement>(
        `.showcase-catalog-cell[data-showcase-node-id="${CSS.escape(String(nodeIdSolid))}"]`,
      ),
      chipSolid =
        cellSolid?.querySelector<HTMLElement>(
          '[data-showcase-focus="siblings"]',
        ) ?? cellSolid?.querySelector<HTMLElement>(".showcase-card");
    chipSolid?.focus();
  },
  restoreSiblingTrayFocusSolid = function restoreSiblingTrayFocusSolid(
    sectionReferenceSolid: LockedReferenceObject<LockedHTMLElement | null>,
    siblingTrayNodeIdSolid: number | undefined,
    siblingTrayReturnNodeIdReferenceSolid: {
      readonly current: number | undefined;
    },
  ): void {
    if (siblingTrayNodeIdSolid !== undefined) {
      return;
    }
    const nodeIdSolid = siblingTrayReturnNodeIdReferenceSolid.current;
    if (nodeIdSolid === undefined) {
      return;
    }
    Reflect.set(siblingTrayReturnNodeIdReferenceSolid, "current", undefined);
    requestAnimationFrame(() => {
      focusSiblingTrayChipSolid(sectionReferenceSolid, nodeIdSolid);
    });
  },
  useDuplicateReturnFocusSolid = function useDuplicateReturnFocusSolid(
    optionsSolid: UseShowcaseDialogEffectsOptions,
  ): void {
    createEffect(
      () => {
        return {
          duplicateSourceId: optionsSolid.duplicateSourceId,
          sectionRef: optionsSolid.sectionRef,
        };
      },
      (currentSolid) => {
        restoreDuplicateReturnFocusSolid(
          optionsSolid.duplicateReturnNodeIdRef,
          currentSolid.duplicateSourceId,
          currentSolid.sectionRef,
        );
      },
    );
  },
  useSiblingTrayReturnFocusSolid = function useSiblingTrayReturnFocusSolid(
    optionsSolid: UseShowcaseDialogEffectsOptions,
  ): void {
    createEffect(
      () => {
        return {
          sectionRef: optionsSolid.sectionRef,
          siblingTrayNodeId: optionsSolid.siblingTrayNodeId,
        };
      },
      (currentSolid) => {
        restoreSiblingTrayFocusSolid(
          currentSolid.sectionRef,
          currentSolid.siblingTrayNodeId,
          optionsSolid.siblingTrayReturnNodeIdRef,
        );
      },
    );
  },
  useShowcaseDialogEffectsSolid = function useShowcaseDialogEffectsSolid(
    optionsSolid: UseShowcaseDialogEffectsOptions,
  ): void {
    useDuplicateReturnFocusSolid(optionsSolid);
    useSiblingTrayReturnFocusSolid(optionsSolid);
  },
  useShowcaseDialogEffectsModuleSolid = {
    useShowcaseDialogEffects: useShowcaseDialogEffectsSolid,
  };

export default useShowcaseDialogEffectsModuleSolid;
