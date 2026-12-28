import type { JSX } from "@solidjs/web";
import decorativeSvgReference from "../lib/svg-a11y";

interface AddNoteButtonProperties {
  readonly disabled?: boolean;
  readonly onClick?: () => void;
  readonly shortcut?: string;
}

// The rail's one create action. The Table screen and the All notes screen
// Both offer it, so the label, icon and advertised shortcut stay one thing.
const AddNoteIcon = function AddNoteIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        ref={decorativeSvgReference}
        fill="none"
        height="15"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-width="2"
        viewBox="0 0 24 24"
        width="15"
      >
        <path d="M12 5v14M5 12h14" />
      </svg>
    );
  },
  AddNoteButton = function AddNoteButton(
    properties: AddNoteButtonProperties,
  ): JSX.Element {
    return (
      <button
        aria-label="Add note"
        class="button button-primary"
        data-shortcut={properties.shortcut}
        disabled={properties.disabled ?? false}
        onClick={(): void => {
          properties.onClick?.();
        }}
        type="button"
      >
        <AddNoteIcon />
        <span class="table-rail-button-label">Add note</span>
      </button>
    );
  };

export default AddNoteButton;
