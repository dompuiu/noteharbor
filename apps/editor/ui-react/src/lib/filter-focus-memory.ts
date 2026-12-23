// Whether ArrowUp (or k) should leave the focused row and return to the
// Filter row. Only the very first row hands off: from any other row there is
// A row above to move to. Requiring the row element to actually hold focus
// Keeps stale focus memory (e.g. after clicking a button) from hijacking the
// Key, and a missing row focus keeps the old clamp-to-first-row behaviour.
const shouldHandOffToFilters = function shouldHandOffToFilters({
  activeElement,
  currentIndex,
  offset,
  rowElement,
}: {
  readonly activeElement: LockedElement | undefined;
  readonly currentIndex: number;
  readonly offset: number;
  readonly rowElement: LockedHTMLElement | undefined;
}): boolean {
  return (
    offset < 0 &&
    currentIndex === 0 &&
    rowElement !== undefined &&
    rowElement === activeElement
  );
};

export default shouldHandOffToFilters;
