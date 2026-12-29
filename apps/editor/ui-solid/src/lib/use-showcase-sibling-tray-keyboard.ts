/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports, typescript/prefer-readonly-parameter-types, unicorn-js/consistent-arrow-return-style -- The use-showcase-sibling-tray-keyboard module keeps the ported React structure and co-located handlers. */
import type DomainTypes from "../types/domain";
import domTypeGuards from "./dom-guards";
import resolveListboxMove from "./listbox-move";
import scrollIntoViewIfSupported from "./scroll-into-view";
import { createEffect, onSettled } from "solid-js";
import useFocusTrap from "./use-focus-trap";
import useWindowShortcuts from "./use-window-shortcuts";

interface UseShowcaseSiblingTrayKeyboardOptions {
  readonly loading: boolean;
  readonly onClose: () => void;
  readonly panelRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly previewIndex: number | undefined;
  readonly previewOpen: boolean;
  readonly siblings: readonly DomainTypes.Note[];
}

// The Compare tray's focus stops: every enabled control, and the arrow walk
// Over the pinned photo and each selectable sibling. Disabled cards (already
// In this Showcase) are not stops, so the arrows never land on a dead control.
const TRAY_STOP = "[data-showcase-tray-stop]:not(:disabled)",
  trayStopsSolid = function trayStopsSolid(
    panelSolid: LockedHTMLElement | undefined,
  ): HTMLElement[] {
    if (!panelSolid) {
      return [];
    }

    return [...panelSolid.querySelectorAll<HTMLElement>(TRAY_STOP)];
  },
  focusTrayStopSolid = function focusTrayStopSolid(
    stopSolid: LockedHTMLElement | undefined,
  ): void {
    if (!stopSolid) {
      return;
    }

    stopSolid.focus({ preventScroll: true });
    scrollIntoViewIfSupported(
      stopSolid.closest(".showcase-tray-card") ?? undefined,
      {
        block: "nearest",
        inline: "nearest",
      },
    );
  },
  focusTrayStopAtSolid = function focusTrayStopAtSolid(
    panelSolid: LockedHTMLElement | undefined,
    indexSolid: number,
  ): void {
    const stopsSolid = trayStopsSolid(panelSolid);

    if (stopsSolid.length === 0) {
      return;
    }

    {
      const clampedSolid = Math.min(
        Math.max(indexSolid, 0),
        stopsSolid.length - 1,
      );
      focusTrayStopSolid(stopsSolid[clampedSolid]);
    }
  },
  currentTrayStopIndexSolid = function currentTrayStopIndexSolid(
    stopsSolid: readonly LockedHTMLElement[],
  ): number {
    const { activeElement } = document;
    if (activeElement instanceof HTMLElement) {
      return stopsSolid.indexOf(activeElement);
    }
    return -1;
  },
  edgeTrayStopIndexSolid = function edgeTrayStopIndexSolid(
    offsetSolid: number,
    stopCountSolid: number,
  ): number {
    if (offsetSolid > 0) {
      return 0;
    }
    return stopCountSolid - 1;
  },
  focusTrayEntryStopSolid = function focusTrayEntryStopSolid(
    panelSolid: LockedHTMLElement | undefined,
    stopsSolid: readonly LockedHTMLElement[],
    offsetSolid: number,
  ): void {
    // Enter hands focus to Replace note; an arrow brings it back to the pick
    // Instead of restarting the filmstrip. With no pick yet, the walking
    // Direction still decides which end to enter from.
    const selectedStopSolid = panelSolid?.querySelector<HTMLElement>(
      `.showcase-tray-card.is-selected ${TRAY_STOP}`,
    );

    if (selectedStopSolid) {
      focusTrayStopSolid(selectedStopSolid);
      return;
    }

    focusTrayStopAtSolid(
      panelSolid,
      edgeTrayStopIndexSolid(offsetSolid, stopsSolid.length),
    );
  },
  // Clamped, not wrapped, matching the Showcase canvas walk. Arrows pressed in
  // The footer jump back to the filmstrip, so the selected sibling stays one key
  // Away after focus moves to Replace note.
  moveTrayFocusSolid = function moveTrayFocusSolid(
    panelSolid: LockedHTMLElement | undefined,
    offsetSolid: number,
  ): void {
    const stopsSolid = trayStopsSolid(panelSolid);

    if (stopsSolid.length === 0) {
      return;
    }

    {
      const currentIndexSolid = currentTrayStopIndexSolid(stopsSolid);
      if (currentIndexSolid < 0) {
        focusTrayEntryStopSolid(panelSolid, stopsSolid, offsetSolid);
        return;
      }

      focusTrayStopAtSolid(panelSolid, currentIndexSolid + offsetSolid);
    }
  },
  focusTrayEdgeStopSolid = function focusTrayEdgeStopSolid(
    panelSolid: LockedHTMLElement | undefined,
    edgeSolid: "start" | "end",
  ): void {
    if (edgeSolid === "start") {
      focusTrayStopAtSolid(panelSolid, 0);
      return;
    }
    focusTrayStopAtSolid(panelSolid, trayStopsSolid(panelSolid).length - 1);
  },
  applyTrayMoveSolid = function applyTrayMoveSolid(
    panelSolid: LockedHTMLElement | undefined,
    moveSolid: NonNullable<ReturnType<typeof resolveListboxMove>>,
  ): void {
    if (moveSolid.type === "step") {
      moveTrayFocusSolid(panelSolid, moveSolid.delta);
    } else if (moveSolid.type === "edge") {
      focusTrayEdgeStopSolid(panelSolid, moveSolid.edge);
    }
  },
  isTrayArrowHandledSolid = function isTrayArrowHandledSolid(
    eventSolid: LockedDOMKeyboardEvent,
    panelSolid: LockedHTMLElement | undefined,
  ): boolean {
    if (
      eventSolid.metaKey ||
      eventSolid.ctrlKey ||
      eventSolid.altKey ||
      eventSolid.shiftKey
    ) {
      return false;
    }
    const moveSolid = resolveListboxMove(eventSolid, { horizontal: true });
    if (!moveSolid) {
      return false;
    }
    eventSolid.preventDefault();
    applyTrayMoveSolid(panelSolid, moveSolid);
    return true;
  },
  isUserFocusInsidePanelSolid = function isUserFocusInsidePanelSolid(
    panelSolid: LockedHTMLElement,
  ): boolean {
    const activeSolid = document.activeElement;
    return (
      activeSolid instanceof Node &&
      domTypeGuards.requireElement(panelSolid) !== activeSolid &&
      panelSolid.contains(activeSolid)
    );
  },
  doesFocusFirstTrayStopSolid = function doesFocusFirstTrayStopSolid(
    panelSolid: LockedHTMLElement,
  ): boolean {
    const firstSolid = panelSolid.querySelector<HTMLElement>(
      `.showcase-tray-list ${TRAY_STOP}`,
    );

    if (firstSolid) {
      focusTrayStopSolid(firstSolid);
      return true;
    }
    return false;
  },
  settleTrayFocusSolid = function settleTrayFocusSolid(
    panelReferenceSolid: LockedReferenceObject<LockedHTMLElement | null>,
    isLoadingSolid: boolean,
  ): void {
    if (isLoadingSolid) {
      return;
    }

    const panelSolid = panelReferenceSolid.current;

    if (
      !panelSolid ||
      isUserFocusInsidePanelSolid(panelSolid) ||
      doesFocusFirstTrayStopSolid(panelSolid)
    ) {
      return;
    }

    panelSolid.focus({ preventScroll: true });
  },
  // The tray opens with the first available sibling focused, so the arrows
  // And a quick Enter work without a Tab. A reload (Try again) lands here too:
  // Its button unmounts, so focus would otherwise fall to the page behind the
  // Scrim. A user already moving inside the tray keeps their place. With no
  // Available sibling, or on an error, the panel takes focus and still owns
  // Esc and the Tab trap.
  useShowcaseSiblingTrayKeyboardSolid =
    function useShowcaseSiblingTrayKeyboardSolid(
      optionsSolid: UseShowcaseSiblingTrayKeyboardOptions,
    ): void {
      onSettled((): void => {
        optionsSolid.panelRef.current?.focus({ preventScroll: true });
      });

      createEffect(
        () => ({
          isLoadingSolid: optionsSolid.loading,
          siblingsSolid: optionsSolid.siblings,
        }),
        (stateSolid): void => {
          settleTrayFocusSolid(
            optionsSolid.panelRef,
            stateSolid.isLoadingSolid,
          );
        },
      );

      const panelBoxSolid = {
          get value(): LockedHTMLElement | undefined {
            return optionsSolid.panelRef.current ?? undefined;
          },
        },
        focusTrapSolid = useFocusTrap(panelBoxSolid, {
          enabled: (): boolean =>
            optionsSolid.previewIndex === undefined &&
            !optionsSolid.previewOpen,
          onDismiss: (): void => {
            optionsSolid.onClose();
          },
        });
      useWindowShortcuts([
        (eventSolid): void => {
          if (
            optionsSolid.previewIndex !== undefined ||
            optionsSolid.previewOpen
          ) {
            return;
          }
          isTrayArrowHandledSolid(
            eventSolid,
            optionsSolid.panelRef.current ?? undefined,
          );
        },
        focusTrapSolid,
      ]);
    };

export default useShowcaseSiblingTrayKeyboardSolid;
