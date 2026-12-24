import domTypeGuards from "./dom-guards";

// Breathing room the reveal leaves between the anchor and the scrollport edge.
// The table floats its scrollbar over the right-hand 10px, so a minimal
// `inline: "nearest"` reveal would leave the actions button half covered.
const revealMargin = 32,
  // `scrollIntoView` is only guaranteed to bring the anchor flush with the
  // Scrollport, which the table's floating scrollbar then covers. Pan any
  // Horizontal scroller further until the anchor keeps `revealMargin` on the
  // Side it landed closest to (clamped by the scroller's own scroll range).
  panHorizontally = function panHorizontally(
    node: LockedHTMLElement,
    offset: number,
  ): void {
    Reflect.set(node, "scrollLeft", node.scrollLeft + offset);
  },
  revealLeftShortfall = function revealLeftShortfall(
    node: LockedHTMLElement,
    anchorBox: LockedDOMRect,
    box: LockedDOMRect,
  ): void {
    const shortfallLeft = box.left + revealMargin - anchorBox.left;

    if (shortfallLeft > 0) {
      panHorizontally(node, -shortfallLeft);
    }
  },
  revealNodeHorizontally = function revealNodeHorizontally(
    node: LockedHTMLElement,
    anchorBox: LockedDOMRect,
  ): void {
    if (node.scrollWidth <= node.clientWidth) {
      return;
    }

    const box = node.getBoundingClientRect(),
      shortfallRight = anchorBox.right + revealMargin - box.right;

    if (shortfallRight > 0) {
      panHorizontally(node, shortfallRight);
      return;
    }

    revealLeftShortfall(node, anchorBox, box);
  },
  addRevealMargin = function addRevealMargin(
    anchor: LockedHTMLElement,
    ancestors: readonly LockedHTMLElement[],
  ): void {
    const anchorBox = anchor.getBoundingClientRect();

    for (const node of ancestors) {
      revealNodeHorizontally(node, anchorBox);
    }
  },
  collectAncestors = function collectAncestors(
    anchor: LockedHTMLElement,
  ): readonly LockedHTMLElement[] {
    const ancestors: LockedHTMLElement[] = [];

    for (let node = anchor.parentElement; node; node = node.parentElement) {
      ancestors.push(node);
    }

    return ancestors;
  },
  hasAncestorMoved = function hasAncestorMoved(
    node: LockedHTMLElement,
    before: readonly [number, number],
  ): boolean {
    const hasMoved =
      node.scrollLeft !== before[0] || node.scrollTop !== before[1];
    return hasMoved;
  },
  recordMovedAncestors = function recordMovedAncestors(
    ancestors: readonly LockedHTMLElement[],
    before: readonly (readonly [number, number])[],
    targets: Readonly<Set<LockedEventTarget>>,
  ): void {
    const movedAncestors = ancestors.filter((node, index): boolean =>
      hasAncestorMoved(node, before[index]),
    );

    for (const node of movedAncestors) {
      targets.add(node);

      // A document scroll dispatches its event with the document as target,
      // Not its scrolling element.
      if (domTypeGuards.requireElement(node) === document.scrollingElement) {
        targets.add(document);
      }
    }
  },
  scrollAnchorIntoView = function scrollAnchorIntoView(
    anchor: LockedHTMLElement,
    targets: Readonly<Set<LockedEventTarget>>,
  ): void {
    const ancestors = collectAncestors(anchor),
      before = ancestors.map((node): readonly [number, number] => {
        const returnValue: [number, number] = [node.scrollLeft, node.scrollTop];
        return returnValue;
      });

    anchor.scrollIntoView({ block: "nearest", inline: "nearest" });
    addRevealMargin(anchor, ancestors);
    recordMovedAncestors(ancestors, before, targets);
  },
  // Scrolls an off-screen anchor into view and returns the scroll targets that
  // Actually moved. Their scroll events arrive after this call, so while the
  // Menu opens they record the reveal rather than the collector panning away
  // From it.
  moveAnchorIntoView = function moveAnchorIntoView(
    anchor: LockedHTMLElement | undefined,
  ): Set<EventTarget> {
    const targets = new Set<EventTarget>();

    if (!anchor?.scrollIntoView) {
      return targets;
    }

    scrollAnchorIntoView(anchor, targets);

    return targets;
  },
  anchoredPopoverScrollModule = {
    moveAnchorIntoView,
  };

export default anchoredPopoverScrollModule;
