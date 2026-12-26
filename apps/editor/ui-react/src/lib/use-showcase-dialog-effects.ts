"use no memo";

import showcaseScreenModule from "./showcase-screen";
import { useEffect } from "react";

interface UseShowcaseDialogEffectsOptions {
  readonly duplicateReturnNodeIdRef: { readonly current: number | undefined };
  readonly duplicateSourceId: number | undefined;
  readonly sectionRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly siblingTrayNodeId: number | undefined;
  readonly siblingTrayReturnNodeIdRef: { readonly current: number | undefined };
}

const { showcaseCardSelector } = showcaseScreenModule,
  focusDuplicateReturnTrigger = function focusDuplicateReturnTrigger(
    sectionReference: LockedReferenceObject<LockedHTMLElement | null>,
    nodeId: number,
  ): void {
    const card = sectionReference.current?.querySelector<HTMLElement>(
        showcaseCardSelector(nodeId),
      ),
      // The menu trigger is the card's sibling, not a descendant.
      trigger = card?.parentElement?.querySelector<HTMLElement>(
        ".showcase-item-menu-trigger",
      );
    (trigger ?? card)?.focus();
  },
  // Closing the duplicate dialog returns focus to the menu trigger that opened
  // It, so keyboard flow is not lost with the overlay.
  restoreDuplicateReturnFocus = function restoreDuplicateReturnFocus(
    duplicateReturnNodeIdReference: { readonly current: number | undefined },
    duplicateSourceId: number | undefined,
    sectionReference: LockedReferenceObject<LockedHTMLElement | null>,
  ): void {
    if (duplicateSourceId !== undefined) {
      return;
    }
    const nodeId = duplicateReturnNodeIdReference.current;
    if (nodeId === undefined) {
      return;
    }
    Reflect.set(duplicateReturnNodeIdReference, "current", undefined);
    focusDuplicateReturnTrigger(sectionReference, nodeId);
  },
  focusSiblingTrayChip = function focusSiblingTrayChip(
    sectionReference: LockedReferenceObject<LockedHTMLElement | null>,
    nodeId: number,
  ): void {
    const cell = sectionReference.current?.querySelector<HTMLElement>(
        `.showcase-catalog-cell[data-showcase-node-id="${CSS.escape(String(nodeId))}"]`,
      ),
      chip =
        cell?.querySelector<HTMLElement>('[data-showcase-focus="siblings"]') ??
        cell?.querySelector<HTMLElement>(".showcase-card");
    chip?.focus();
  },
  // Closing the tray returns focus to the chip that opened it. After a
  // Replacement the chip is still there (the old Note became a sibling), but a
  // Count that dropped to zero falls back to the card itself. Browse all notes
  // Clears the return id so the picker keeps focus.
  restoreSiblingTrayFocus = function restoreSiblingTrayFocus(
    sectionReference: LockedReferenceObject<LockedHTMLElement | null>,
    siblingTrayNodeId: number | undefined,
    siblingTrayReturnNodeIdReference: { readonly current: number | undefined },
  ): void {
    if (siblingTrayNodeId !== undefined) {
      return;
    }
    const nodeId = siblingTrayReturnNodeIdReference.current;
    if (nodeId === undefined) {
      return;
    }
    Reflect.set(siblingTrayReturnNodeIdReference, "current", undefined);
    requestAnimationFrame(() => {
      focusSiblingTrayChip(sectionReference, nodeId);
    });
  },
  useDuplicateReturnFocus = function useDuplicateReturnFocus(
    duplicateReturnNodeIdReference: { readonly current: number | undefined },
    duplicateSourceId: number | undefined,
    sectionReference: LockedReferenceObject<LockedHTMLElement | null>,
  ): void {
    useEffect(() => {
      restoreDuplicateReturnFocus(
        duplicateReturnNodeIdReference,
        duplicateSourceId,
        sectionReference,
      );
    }, [duplicateReturnNodeIdReference, duplicateSourceId, sectionReference]);
  },
  useSiblingTrayReturnFocus = function useSiblingTrayReturnFocus(
    sectionReference: LockedReferenceObject<LockedHTMLElement | null>,
    siblingTrayNodeId: number | undefined,
    siblingTrayReturnNodeIdReference: { readonly current: number | undefined },
  ): void {
    useEffect(() => {
      restoreSiblingTrayFocus(
        sectionReference,
        siblingTrayNodeId,
        siblingTrayReturnNodeIdReference,
      );
    }, [sectionReference, siblingTrayNodeId, siblingTrayReturnNodeIdReference]);
  },
  useShowcaseDialogEffects = function useShowcaseDialogEffects({
    duplicateReturnNodeIdRef: duplicateReturnNodeIdReference,
    duplicateSourceId,
    sectionRef: sectionReference,
    siblingTrayNodeId,
    siblingTrayReturnNodeIdRef: siblingTrayReturnNodeIdReference,
  }: UseShowcaseDialogEffectsOptions): void {
    useDuplicateReturnFocus(
      duplicateReturnNodeIdReference,
      duplicateSourceId,
      sectionReference,
    );
    useSiblingTrayReturnFocus(
      sectionReference,
      siblingTrayNodeId,
      siblingTrayReturnNodeIdReference,
    );
  },
  useShowcaseDialogEffectsModule = {
    useShowcaseDialogEffects,
  };

export default useShowcaseDialogEffectsModule;
