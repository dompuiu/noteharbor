import listboxChromeModule from "../lib/listbox-chrome";
/* oxlint-disable eslint/max-lines-per-function -- Component markup and controller setup keep the DOM contract and handlers together. */
import type { JSX } from "@solidjs/web";
import ariaBoolean from "../lib/aria";
import decorativeSvgReference from "../lib/svg-a11y";

// The chevron that says a tag field is a combobox. It leaves focus where it
// Was so the field's own arrow-key handling keeps working after a click.
interface TagSuggestionsToggleProperties {
  readonly controlsId: string;
  readonly expanded: boolean;
  readonly extraClass?: string;
  readonly label?: string;
  readonly onClick: (event: LockedDOMButtonEvent) => void;
  readonly strokeWidth?: number;
}

const { ariaControlsFor } = listboxChromeModule,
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
  ToggleChevron = function ToggleChevron(properties: {
    readonly strokeWidth: number;
  }): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        ref={decorativeSvgReference}
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width={properties.strokeWidth}
        viewBox="0 0 24 24"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    );
  },
  TagSuggestionsToggle = function TagSuggestionsToggle(
    properties: TagSuggestionsToggleProperties,
  ): JSX.Element {
    const extraClass = (): string => properties.extraClass ?? "",
      strokeWidth = (): number => properties.strokeWidth ?? 2;
    return (
      <button
        aria-controls={ariaControlsFor(
          properties.expanded,
          properties.controlsId,
        )}
        aria-expanded={ariaBoolean(properties.expanded)}
        aria-haspopup="listbox"
        aria-label={properties.label ?? "Show tag suggestions"}
        class={resolveToggleClassName(properties.expanded, extraClass())}
        onClick={(event: LockedDOMButtonEvent): void => {
          properties.onClick(event);
        }}
        onMouseDown={(event: LockedDOMButtonEvent): void => {
          event.preventDefault();
        }}
        tabindex={-1}
        type="button"
      >
        <ToggleChevron strokeWidth={strokeWidth()} />
      </button>
    );
  };

export default TagSuggestionsToggle;
