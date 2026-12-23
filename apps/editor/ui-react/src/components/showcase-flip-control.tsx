import type { JSX } from "react";

// The flip control shared by the Note card and the Catalog card: a small
// Round control in the photo's bottom-right corner that turns the specimen
// Over. It is its own keyboard stop — Enter or Space toggles the face and
// Never reaches the card's activation — because the chord alone left the back
// Unreachable without a pointer. The card owns the state; this control only
// Reports a request, with `viaPointer` so the card can decide where focus
// Lands.
interface ShowcaseFlipControlProperties {
  readonly onToggle?: (isViaPointer: boolean) => void;
  readonly swapped: boolean;
}

const focusElement = function focusElement(
    event: LockedReactKeyboardEvent<LockedHTMLSpanElement>,
    element: LockedHTMLElement | null | undefined,
  ): void {
    if (!element) {
      return;
    }

    event.preventDefault();
    element.focus();
  },
  nextFocusTarget = function nextFocusTarget(
    cell: LockedElement | null | undefined,
  ): HTMLElement | null | undefined {
    return (
      cell?.querySelector<HTMLElement>('[data-showcase-focus="siblings"]') ??
      cell?.querySelector<HTMLElement>(
        '[data-showcase-focus="ownership"], [data-showcase-focus="check"]',
      )
    );
  },
  moveFocusOnTab = function moveFocusOnTab(
    event: LockedReactKeyboardEvent<LockedHTMLSpanElement>,
  ): void {
    const cell = event.currentTarget.closest(".showcase-catalog-cell");

    if (event.shiftKey) {
      focusElement(
        event,
        cell?.querySelector<HTMLElement>(".showcase-item-menu-trigger"),
      );
      return;
    }

    // Forward Tab leaves the photo for the sibling chip, or the ownership
    // Toggle when the card has no chip.
    focusElement(event, nextFocusTarget(cell));
  },
  ShowcaseFlipControl = function ShowcaseFlipControl({
    onToggle,
    swapped,
  }: ShowcaseFlipControlProperties): JSX.Element {
    const handleKeyDown = function handleKeyDown(
      event: LockedReactKeyboardEvent<LockedHTMLSpanElement>,
    ): void {
      if (event.key === "Tab") {
        moveFocusOnTab(event);
        return;
      }

      if (event.key !== "Enter" && event.key !== " ") {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      onToggle?.(false);
    };

    let resolvedAriaLabel = "Show back",
      resolvedTitle = "Show back";
    if (swapped) {
      resolvedAriaLabel = "Show front";
      resolvedTitle = "Show front";
    }
    return (
      <span
        aria-label={resolvedAriaLabel}
        className="showcase-card-flip"
        onClick={(event: LockedReactMouseEvent<LockedHTMLSpanElement>) => {
          event.preventDefault();
          event.stopPropagation();
          onToggle?.(true);
        }}
        onKeyDown={handleKeyDown}
        role="button"
        tabIndex={0}
        title={resolvedTitle}
      >
        <svg
          aria-hidden="true"
          className="showcase-card-flip-icon"
          focusable="false"
          height="14"
          viewBox="0 0 24 24"
          width="14"
        >
          <path
            d="M7 8h10l-3-3"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
          />
          <path
            d="M17 16H7l3 3"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
          />
        </svg>
      </span>
    );
  };

export default ShowcaseFlipControl;
