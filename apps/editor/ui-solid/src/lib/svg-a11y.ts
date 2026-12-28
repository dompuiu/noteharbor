/* oxlint-disable typescript/prefer-readonly-parameter-types -- SVG elements are set up through their live DOM node. */
// Keep decorative SVG icons out of the focus order in browsers that expose
// SVG child geometry as focusable unless the root opts out.
const decorativeSvgReference = function decorativeSvgReference(
  element: SVGSVGElement | null,
): void {
  element?.setAttribute("focusable", "false");
};

export default decorativeSvgReference;
