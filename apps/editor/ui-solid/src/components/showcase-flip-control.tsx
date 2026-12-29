/* oxlint-disable eslint/max-lines-per-function, eslint/no-ternary, eslint/one-var, typescript/prefer-readonly-parameter-types -- Flip control routes keyboard focus and pointer toggles in one small module. */
import type { JSX } from "@solidjs/web";

interface ShowcaseFlipControlProperties {
  readonly onToggle?: (isViaPointer: boolean) => void;
  readonly swapped: boolean;
}

interface FlipPathProperties {
  readonly pathData: string;
}

const focusElementSolid = function focusElementSolid(
    eventSolid: LockedDOMKeyboardEvent,
    elementSolid: HTMLElement | null | undefined,
  ): void {
    if (!elementSolid) {
      return;
    }
    eventSolid.preventDefault();
    elementSolid.focus();
  },
  nextFocusTargetSolid = function nextFocusTargetSolid(
    cellSolid: HTMLElement | null | undefined,
  ): HTMLElement | null | undefined {
    return (
      cellSolid?.querySelector<HTMLElement>(
        '[data-showcase-focus="siblings"]',
      ) ??
      cellSolid?.querySelector<HTMLElement>(
        '[data-showcase-focus="ownership"], [data-showcase-focus="check"]',
      )
    );
  },
  moveFocusOnTabSolid = function moveFocusOnTabSolid(
    eventSolid: LockedDOMKeyboardEvent,
  ): void {
    const targetSolid = eventSolid.currentTarget;
    if (!(targetSolid instanceof HTMLElement)) {
      return;
    }
    const cellCandidateSolid = targetSolid.closest(".showcase-catalog-cell"),
      cellSolid =
        cellCandidateSolid instanceof HTMLElement
          ? cellCandidateSolid
          : undefined;
    if (eventSolid.shiftKey) {
      focusElementSolid(
        eventSolid,
        cellSolid?.querySelector<HTMLElement>(".showcase-item-menu-trigger"),
      );
      return;
    }
    // Forward Tab leaves the photo for the sibling chip, or the ownership
    // Toggle when the card has no chip.
    focusElementSolid(eventSolid, nextFocusTargetSolid(cellSolid));
  },
  createFlipKeyDownHandlerSolid = function createFlipKeyDownHandlerSolid(
    getOnToggleSolid: () => ((isViaPointer: boolean) => void) | undefined,
  ): (eventSolid: LockedDOMKeyboardEvent) => void {
    return function handleKeyDownSolid(eventSolid): void {
      if (eventSolid.key === "Tab") {
        moveFocusOnTabSolid(eventSolid);
        return;
      }
      if (eventSolid.key !== "Enter" && eventSolid.key !== " ") {
        return;
      }
      eventSolid.preventDefault();
      eventSolid.stopPropagation();
      getOnToggleSolid()?.(false);
    };
  },
  createFlipClickHandlerSolid = function createFlipClickHandlerSolid(
    getOnToggleSolid: () => ((isViaPointer: boolean) => void) | undefined,
  ): (eventSolid: LockedDOMMouseEvent) => void {
    return function handleFlipClickSolid(eventSolid): void {
      eventSolid.preventDefault();
      eventSolid.stopPropagation();
      getOnToggleSolid()?.(true);
    };
  },
  resolveFlipLabelSolid = function resolveFlipLabelSolid(
    isSwappedSolid: boolean,
  ): string {
    if (isSwappedSolid) {
      return "Show front";
    }
    return "Show back";
  },
  FlipPath = function FlipPath(properties: FlipPathProperties): JSX.Element {
    return (
      <path
        d={properties.pathData}
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="2"
      />
    );
  },
  FlipIcon = function FlipIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        class="showcase-card-flip-icon"
        {...{ focusable: "false" }}
        height="14"
        viewBox="0 0 24 24"
        width="14"
      >
        <FlipPath pathData="M7 8h10l-3-3" />
        <FlipPath pathData="M17 16H7l3 3" />
      </svg>
    );
  },
  // The flip control shared by the Note card and the Catalog card: a small
  // Round control in the photo's bottom-right corner that turns the specimen
  // Over. It is its own keyboard stop — Enter or Space toggles the face and
  // Never reaches the card's activation — because the chord alone left the back
  // Unreachable without a pointer. The card owns the state; this control only
  // Reports a request, with `viaPointer` so the card can decide where focus
  // Lands.
  ShowcaseFlipControl = function ShowcaseFlipControl(
    properties: ShowcaseFlipControlProperties,
  ): JSX.Element {
    const labelSolid = (): string => resolveFlipLabelSolid(properties.swapped),
      getOnToggleSolid = (): ((isViaPointer: boolean) => void) | undefined =>
        properties.onToggle;
    return (
      <span
        aria-label={labelSolid()}
        class="showcase-card-flip"
        onClick={createFlipClickHandlerSolid(getOnToggleSolid)}
        onKeyDown={createFlipKeyDownHandlerSolid(getOnToggleSolid)}
        role="button"
        tabindex={0}
        title={labelSolid()}
      >
        <FlipIcon />
      </span>
    );
  };

export default ShowcaseFlipControl;
