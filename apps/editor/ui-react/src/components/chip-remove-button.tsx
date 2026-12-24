import type { JSX, MouseEventHandler } from "react";

// The drawn cross shared by the table filter chips and the note editor's tag
// Chips. The SVG beats the × glyph because it centres exactly in the 17px hit
// Box (the glyph sits on the font's math axis).
interface ChipRemoveButtonProperties {
  readonly label: string;
  readonly onClick: MouseEventHandler<LockedHTMLButtonElement>;
  readonly title?: string;
}

const ChipRemoveIcon = function ChipRemoveIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.6"
        viewBox="0 0 12 12"
      >
        <path d="m2.5 2.5 7 7M9.5 2.5l-7 7" />
      </svg>
    );
  },
  ChipRemoveButton = function ChipRemoveButton({
    label,
    onClick,
    title,
  }: ChipRemoveButtonProperties): JSX.Element {
    return (
      <button
        aria-label={label}
        className="table-filter-chip-remove"
        onClick={onClick}
        title={title}
        type="button"
      >
        <ChipRemoveIcon />
      </button>
    );
  };

export default ChipRemoveButton;
