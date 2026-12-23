// `jsdom` does not implement `scrollIntoView`, and the tests run without a
// Layout. Browsers do, and only there does the scroll matter, so the call
// Goes through an optional method instead of assuming the host has one.
interface ScrollableElement {
  readonly scrollIntoView?: (options: Readonly<ScrollIntoViewOptions>) => void;
}

const scrollIntoViewIfSupported = function scrollIntoViewIfSupported(
  element: LockedElement | undefined,
  options: Readonly<ScrollIntoViewOptions>,
): void {
  (element as ScrollableElement | undefined)?.scrollIntoView?.(options);
};

export default scrollIntoViewIfSupported;
