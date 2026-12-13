// jsdom does not implement `scrollIntoView`, and the tests run without a
// layout. Browsers do, and only there does the scroll matter, so the call
// goes through an optional method instead of assuming the host has one.
interface ScrollableElement {
  scrollIntoView?: (options: ScrollIntoViewOptions) => void;
}

export function scrollIntoViewIfSupported(
  element: Element | null | undefined,
  options: ScrollIntoViewOptions,
): void {
  (element as ScrollableElement | null | undefined)?.scrollIntoView?.(options);
}
