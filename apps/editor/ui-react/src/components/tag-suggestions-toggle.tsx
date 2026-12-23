import type { JSX, MouseEventHandler } from "react";

// The chevron that says a tag field is a combobox. It leaves focus where it
// Was so the field's own arrow-key handling keeps working after a click.
interface TagSuggestionsToggleProperties {
  readonly extraClass?: string;
  readonly controlsId: string;
  readonly expanded: boolean;
  readonly label?: string;
  readonly onClick: MouseEventHandler<LockedHTMLButtonElement>;
  readonly strokeWidth?: number;
}

const resolveAriaControls = function resolveAriaControls(
    isExpanded: boolean,
    controlsId: string,
  ): string | undefined {
    if (isExpanded) {
      return controlsId;
    }
    return undefined;
  },
  resolveToggleClassName = function resolveToggleClassName(
    isExpanded: boolean,
    elementClass: string,
  ): string {
    let openClass = "",
      extraClass = "";
    if (isExpanded) {
      openClass = " is-open";
    }

    if (elementClass) {
      extraClass = ` ${elementClass}`;
    }
    return `tag-suggestions-toggle${openClass}${extraClass}`;
  },
  TagSuggestionsToggle = function TagSuggestionsToggle({
    extraClass = "",
    controlsId,
    expanded,
    label = "Show tag suggestions",
    onClick,
    strokeWidth = 2,
  }: TagSuggestionsToggleProperties): JSX.Element {
    const resolvedAriaControls = resolveAriaControls(expanded, controlsId),
      resolvedClassName = resolveToggleClassName(expanded, extraClass);
    return (
      <button
        aria-controls={resolvedAriaControls}
        aria-expanded={expanded}
        aria-haspopup="listbox"
        aria-label={label}
        className={resolvedClassName}
        onClick={onClick}
        onMouseDown={(
          event: LockedReactMouseEvent<LockedHTMLButtonElement>,
        ) => {
          event.preventDefault();
        }}
        tabIndex={-1}
        type="button"
      >
        <svg
          aria-hidden="true"
          fill="none"
          focusable="false"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
          viewBox="0 0 24 24"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
    );
  };

export default TagSuggestionsToggle;
