"use no memo";

import type { JSX } from "react";

interface ShowcaseFlipControlProperties {
  readonly onToggle?: (isViaPointer: boolean) => void;
  readonly swapped: boolean;
}

interface FlipPathProperties {
  readonly pathData: string;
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
  createFlipKeyDownHandler = function createFlipKeyDownHandler(
    onToggle: ((isViaPointer: boolean) => void) | undefined,
  ): (event: LockedReactKeyboardEvent<LockedHTMLSpanElement>) => void {
    return function handleKeyDown(event): void {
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
  },
  createFlipClickHandler = function createFlipClickHandler(
    onToggle: ((isViaPointer: boolean) => void) | undefined,
  ): (event: LockedReactMouseEvent<LockedHTMLSpanElement>) => void {
    return function handleFlipClick(event): void {
      event.preventDefault();
      event.stopPropagation();
      onToggle?.(true);
    };
  },
  resolveFlipLabel = function resolveFlipLabel(isSwapped: boolean): string {
    if (isSwapped) {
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
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    );
  },
  FlipIcon = function FlipIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        className="showcase-card-flip-icon"
        focusable="false"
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
    const label = resolveFlipLabel(properties.swapped);
    return (
      <span
        aria-label={label}
        className="showcase-card-flip"
        onClick={createFlipClickHandler(properties.onToggle)}
        onKeyDown={createFlipKeyDownHandler(properties.onToggle)}
        role="button"
        tabIndex={0}
        title={label}
      >
        <FlipIcon />
      </span>
    );
  };

export default ShowcaseFlipControl;
