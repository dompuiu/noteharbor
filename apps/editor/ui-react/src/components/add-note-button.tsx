import type { JSX } from "react";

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
        fill="none"
        focusable="false"
        height="15"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
        width="15"
      >
        <path d="M12 5v14M5 12h14" />
      </svg>
    );
  },
  AddNoteButton = function AddNoteButton({
    disabled = false,
    onClick,
    shortcut,
  }: AddNoteButtonProperties): JSX.Element {
    return (
      <button
        aria-label="Add note"
        className="button button-primary"
        data-shortcut={shortcut}
        disabled={disabled}
        onClick={onClick}
        type="button"
      >
        <AddNoteIcon />
        <span className="table-rail-button-label">Add note</span>
      </button>
    );
  };

export default AddNoteButton;
