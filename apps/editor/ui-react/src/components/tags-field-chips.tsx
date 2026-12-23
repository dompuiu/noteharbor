import ChipRemoveButton from "./chip-remove-button";
import type { JSX } from "react";
import listboxChromeModule from "../lib/listbox-chrome";
import tagsFieldHelpersModule from "./tags-field-helpers";
import type useTagsFieldActions from "./use-tags-field-actions";
import type useTagsFieldCore from "./use-tags-field-core";
import type useTagsFieldKeyboard from "./use-tags-field-keyboard";

interface TagsFieldInputProperties {
  readonly id?: string;
}

interface TagsFieldChipsProperties {
  readonly emptyText: string;
  readonly onRemove: (tag: string) => void;
  readonly value: readonly string[];
}

interface TagsFieldChipsScrollProperties {
  readonly actions: ReturnType<typeof useTagsFieldActions>;
  readonly ariaLabel: string | undefined;
  readonly core: ReturnType<typeof useTagsFieldCore>;
  readonly emptyText: string;
  readonly inputProps: TagsFieldInputProperties | undefined;
  readonly keyboard: ReturnType<typeof useTagsFieldKeyboard>;
  readonly label: string | undefined;
  readonly onChange: (value: readonly string[]) => void;
  readonly placeholder: string;
  readonly showClearAll: boolean;
  readonly value: readonly string[];
}

const { placeholderFor } = tagsFieldHelpersModule,
  { ariaControlsFor } = listboxChromeModule,
  chipsContent = function chipsContent({
    emptyText,
    onRemove,
    value,
  }: TagsFieldChipsProperties): JSX.Element | JSX.Element[] {
    if (value.length > 0) {
      return value.map((tag) => {
        const returnValue = (
          // Same chip as the table filter's, but the value is not an
          // In-place editor here: the drawn cross is the only control.
          <span className="tags-filter-chip table-filter-chip" key={tag}>
            <span className="table-filter-chip-value">{tag}</span>
            <ChipRemoveButton
              label={`Remove ${tag}`}
              onClick={() => {
                onRemove(tag);
              }}
              title={`Remove ${tag}`}
            />
          </span>
        );
        return returnValue;
      });
    }
    return (
      <span className="muted" style={{ fontSize: "0.78rem" }}>
        {emptyText}
      </span>
    );
  },
  TagsFieldChipsScroll = function TagsFieldChipsScroll({
    actions,
    ariaLabel,
    core,
    emptyText,
    inputProps,
    keyboard,
    label,
    onChange,
    placeholder,
    showClearAll,
    value,
  }: TagsFieldChipsScrollProperties): JSX.Element {
    return (
      <div className="tags-filter-chips-scroll">
        {chipsContent({
          emptyText,
          onRemove: actions.removeTag,
          value,
        })}
        {value.length > 0 && showClearAll && (
          <button
            aria-label="Clear all tags"
            className="table-filter-clear-all"
            onClick={() => {
              onChange([]);
              requestAnimationFrame(actions.focusInput);
            }}
            title="Clear all tags"
            type="button"
          >
            Clear all
          </button>
        )}
        <input
          {...inputProps}
          aria-controls={ariaControlsFor(core.isOpen, core.dropdownId)}
          aria-expanded={core.isOpen}
          aria-label={label ?? ariaLabel}
          autoComplete="off"
          className="filter-input tags-filter-input"
          id={core.inputId}
          onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) => {
            core.setInput(event.target.value);
            core.setIsOpen(true);
            core.setHighlighted(-1);
          }}
          onBlur={(event: LockedReactFocusEvent<LockedHTMLInputElement>) => {
            // Focus moving into the portaled dropdown (clicking a
            // Suggestion) keeps it open; anything else closes it.
            if (
              event.relatedTarget instanceof Node &&
              core.dropdownRef.current?.contains(event.relatedTarget) === true
            ) {
              return;
            }
            actions.closeSuggestions();
          }}
          onDoubleClick={() => {
            core.setIsOpen(true);
          }}
          onKeyDown={keyboard.handleKeyDown}
          onPaste={keyboard.handlePaste}
          placeholder={placeholderFor(value.length > 0, placeholder)}
          ref={(element: LockedHTMLInputElement | null): void => {
            Reflect.set(core.inputRef, "current", element);
          }}
          role="combobox"
          value={core.input}
        />
      </div>
    );
  };

export default TagsFieldChipsScroll;
