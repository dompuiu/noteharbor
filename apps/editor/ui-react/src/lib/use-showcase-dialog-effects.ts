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
  useShowcaseDialogEffects = function useShowcaseDialogEffects({
    duplicateReturnNodeIdRef,
    duplicateSourceId,
    sectionRef,
    siblingTrayNodeId,
    siblingTrayReturnNodeIdRef,
  }: UseShowcaseDialogEffectsOptions): void {
    // Closing the duplicate dialog returns focus to the menu trigger that opened
    // It, so keyboard flow is not lost with the overlay.
    useEffect(() => {
      if (duplicateSourceId !== undefined) {
        return;
      }

      const nodeId = duplicateReturnNodeIdRef.current;

      if (nodeId === undefined) {
        return;
      }

      Reflect.set(duplicateReturnNodeIdRef, "current", undefined);

      {
        const card = sectionRef.current?.querySelector<HTMLElement>(
            showcaseCardSelector(nodeId),
          ),
          // The menu trigger is the card's sibling, not a descendant.
          trigger = card?.parentElement?.querySelector<HTMLElement>(
            ".showcase-item-menu-trigger",
          );

        (trigger ?? card)?.focus();
      }
    }, [duplicateReturnNodeIdRef, duplicateSourceId, sectionRef]);

    // Closing the tray returns focus to the chip that opened it. After a
    // Replacement the chip is still there (the old Note became a sibling), but a
    // Count that dropped to zero falls back to the card itself. Browse all notes
    // Clears the return id so the picker keeps focus.
    useEffect(() => {
      if (siblingTrayNodeId !== undefined) {
        return;
      }

      const nodeId = siblingTrayReturnNodeIdRef.current;

      if (nodeId === undefined) {
        return;
      }

      Reflect.set(siblingTrayReturnNodeIdRef, "current", undefined);
      requestAnimationFrame(() => {
        const cell = sectionRef.current?.querySelector<HTMLElement>(
          `.showcase-catalog-cell[data-showcase-node-id="${CSS.escape(String(nodeId))}"]`,
        );
        (
          cell?.querySelector<HTMLElement>(
            '[data-showcase-focus="siblings"]',
          ) ?? cell?.querySelector<HTMLElement>(".showcase-card")
        )?.focus();
      });
    }, [sectionRef, siblingTrayNodeId, siblingTrayReturnNodeIdRef]);
  },
  useShowcaseDialogEffectsModule = {
    useShowcaseDialogEffects,
  };

export default useShowcaseDialogEffectsModule;
