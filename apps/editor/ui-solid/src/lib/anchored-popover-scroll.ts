import domTypeGuards from "./dom-guards";

const REVEAL_MARGIN = 32,
  panNode = function panNode(node: LockedHTMLElement, delta: number): void {
    Reflect.set(node, "scrollLeft", node.scrollLeft + delta);
  },
  coverLeftShortfall = function coverLeftShortfall(
    node: LockedHTMLElement,
    anchorBox: LockedDOMRect,
    viewportBox: LockedDOMRect,
  ): void {
    const shortfall = viewportBox.left + REVEAL_MARGIN - anchorBox.left;

    if (shortfall > 0) {
      panNode(node, -shortfall);
    }
  },
  coverNodeHorizontally = function coverNodeHorizontally(
    node: LockedHTMLElement,
    anchorBox: LockedDOMRect,
  ): void {
    if (node.scrollWidth <= node.clientWidth) {
      return;
    }

    const viewportBox = node.getBoundingClientRect(),
      rightShortfall = anchorBox.right + REVEAL_MARGIN - viewportBox.right;

    if (rightShortfall > 0) {
      panNode(node, rightShortfall);
      return;
    }

    coverLeftShortfall(node, anchorBox, viewportBox);
  },
  widenReveal = function widenReveal(
    anchor: LockedHTMLElement,
    ancestors: readonly LockedHTMLElement[],
  ): void {
    const anchorBox = anchor.getBoundingClientRect();

    for (const ancestor of ancestors) {
      coverNodeHorizontally(ancestor, anchorBox);
    }
  },
  listAncestors = function listAncestors(
    anchor: LockedHTMLElement,
  ): readonly LockedHTMLElement[] {
    const ancestors: LockedHTMLElement[] = [];
    let current = anchor.parentElement;

    while (current !== null) {
      ancestors.push(current);
      current = current.parentElement;
    }

    return ancestors;
  },
  scrollPosition = function scrollPosition(
    node: LockedHTMLElement,
  ): readonly [number, number] {
    return [node.scrollLeft, node.scrollTop];
  },
  didAncestorMove = function didAncestorMove(
    node: LockedHTMLElement,
    before: readonly [number, number],
  ): boolean {
    return node.scrollLeft !== before[0] || node.scrollTop !== before[1];
  },
  markMoved = function markMoved(
    ancestors: readonly LockedHTMLElement[],
    before: readonly (readonly [number, number])[],
    targets: Readonly<Set<LockedEventTarget>>,
  ): void {
    const changed = ancestors.filter((ancestor, index) =>
      didAncestorMove(ancestor, before[index]),
    );

    for (const ancestor of changed) {
      targets.add(ancestor);
      if (
        domTypeGuards.requireElement(ancestor) === document.scrollingElement
      ) {
        targets.add(document);
      }
    }
  },
  revealAnchor = function revealAnchor(
    anchor: LockedHTMLElement,
    targets: Readonly<Set<LockedEventTarget>>,
  ): void {
    const ancestors = listAncestors(anchor),
      before = ancestors.map((ancestor) => scrollPosition(ancestor));

    anchor.scrollIntoView({ block: "nearest", inline: "nearest" });
    widenReveal(anchor, ancestors);
    markMoved(ancestors, before, targets);
  },
  moveAnchorIntoView = function moveAnchorIntoView(
    anchor?: LockedHTMLElement,
  ): Set<EventTarget> {
    const targets = new Set<EventTarget>();

    if (anchor?.scrollIntoView) {
      revealAnchor(anchor, targets);
    }

    return targets;
  },
  anchoredPopoverScrollModule = {
    moveAnchorIntoView,
  };

export default anchoredPopoverScrollModule;
