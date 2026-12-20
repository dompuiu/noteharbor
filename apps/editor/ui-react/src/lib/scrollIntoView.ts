// `jsdom` does not implement `scrollIntoView`, and the tests run without a
// Layout. Browsers do, and only there does the scroll matter, so the call
// Goes through an optional method instead of assuming the host has one.
interface ScrollableElement {
  scrollIntoView?: (options: ScrollIntoViewOptions) => void;
}

export const scrollIntoViewIfSupported = function scrollIntoViewIfSupported(
  element: Element | null | undefined,
  options: ScrollIntoViewOptions,
): void {
  (element as ScrollableElement | null | undefined)?.scrollIntoView?.(options);
};
