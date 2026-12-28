import type { JSX } from "@solidjs/web";
import decorativeSvgReference from "../lib/svg-a11y";

interface ChipRemoveButtonProperties {
  readonly label: string;
  readonly onClick: (event: LockedDOMButtonEvent) => void;
  readonly title?: string;
}

// The drawn cross shared by the table filter chips and the note editor's tag
// Chips. The SVG beats the × glyph because it centres exactly in the 17px hit
// Box (the glyph sits on the font's math axis).
const ChipRemoveIcon = function ChipRemoveIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        ref={decorativeSvgReference}
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="1.6"
        viewBox="0 0 12 12"
      >
        <path d="m2.5 2.5 7 7M9.5 2.5l-7 7" />
      </svg>
    );
  },
  ChipRemoveButton = function ChipRemoveButton(
    properties: ChipRemoveButtonProperties,
  ): JSX.Element {
    return (
      <button
        aria-label={properties.label}
        class="table-filter-chip-remove"
        onClick={(event: LockedDOMButtonEvent): void => {
          properties.onClick(event);
        }}
        title={properties.title}
        type="button"
      >
        <ChipRemoveIcon />
      </button>
    );
  };

export default ChipRemoveButton;
