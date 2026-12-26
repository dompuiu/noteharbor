"use no memo";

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

interface ToggleButtonAttributes {
  readonly "aria-controls": string | undefined;
  readonly "aria-expanded": boolean;
  readonly "aria-haspopup": "listbox";
  readonly "aria-label": string;
  readonly onClick: MouseEventHandler<LockedHTMLButtonElement>;
  readonly onMouseDown: MouseEventHandler<LockedHTMLButtonElement>;
  readonly tabIndex: number;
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
  preventPointerFocus = function preventPointerFocus(
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ): void {
    event.preventDefault();
  },
  toggleButtonProperties = function toggleButtonProperties(
    properties: TagSuggestionsToggleProperties,
  ): ToggleButtonAttributes {
    const label = properties.label ?? "Show tag suggestions";
    return {
      "aria-controls": resolveAriaControls(
        properties.expanded,
        properties.controlsId,
      ),
      "aria-expanded": properties.expanded,
      "aria-haspopup": "listbox",
      "aria-label": label,
      onClick: properties.onClick,
      onMouseDown: preventPointerFocus,
      tabIndex: -1,
    };
  },
  ToggleChevron = function ToggleChevron({
    strokeWidth,
  }: {
    readonly strokeWidth: number;
  }): JSX.Element {
    return (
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
    );
  },
  TagSuggestionsToggle = function TagSuggestionsToggle(
    properties: TagSuggestionsToggleProperties,
  ): JSX.Element {
    const extraClass = properties.extraClass ?? "",
      strokeWidth = properties.strokeWidth ?? 2;
    return (
      <button
        {...toggleButtonProperties(properties)}
        className={resolveToggleClassName(properties.expanded, extraClass)}
        type="button"
      >
        <ToggleChevron strokeWidth={strokeWidth} />
      </button>
    );
  };

export default TagSuggestionsToggle;
