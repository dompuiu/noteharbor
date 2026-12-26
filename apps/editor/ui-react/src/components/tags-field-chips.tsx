"use no memo";

import type { InputHTMLAttributes, JSX } from "react";
import ChipRemoveButton from "./chip-remove-button";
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

interface ChipsProperties {
  readonly properties: TagsFieldChipsScrollProperties;
}

interface TagChipProperties {
  readonly onRemove: (tag: string) => void;
  readonly tag: string;
}

interface TagsInputEvents {
  readonly onBlur: (
    event: LockedReactFocusEvent<LockedHTMLInputElement>,
  ) => void;
  readonly onChange: (
    event: LockedReactChangeEvent<LockedHTMLInputElement>,
  ) => void;
  readonly onDoubleClick: () => void;
  readonly onKeyDown: ReturnType<typeof useTagsFieldKeyboard>["handleKeyDown"];
  readonly onPaste: ReturnType<typeof useTagsFieldKeyboard>["handlePaste"];
  readonly ref: (element: LockedHTMLInputElement | null) => void;
}

const { placeholderFor } = tagsFieldHelpersModule,
  { ariaControlsFor } = listboxChromeModule,
  TagChip = function TagChip({
    onRemove,
    tag,
  }: TagChipProperties): JSX.Element {
    return (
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
  },
  chipsContent = function chipsContent({
    emptyText,
    onRemove,
    value,
  }: TagsFieldChipsProperties): JSX.Element | JSX.Element[] {
    if (value.length > 0) {
      return value.map((tag) => {
        const returnValue = <TagChip key={tag} onRemove={onRemove} tag={tag} />;
        return returnValue;
      });
    }
    return (
      <span className="muted" style={{ fontSize: "0.78rem" }}>
        {emptyText}
      </span>
    );
  },
  createTagsInputChangeHandler = function createTagsInputChangeHandler(
    core: ReturnType<typeof useTagsFieldCore>,
  ): (event: LockedReactChangeEvent<LockedHTMLInputElement>) => void {
    return (event): void => {
      core.setInput(event.target.value);
      core.setIsOpen(true);
      core.setHighlighted(-1);
    };
  },
  createTagsInputBlurHandler = function createTagsInputBlurHandler(
    actions: ReturnType<typeof useTagsFieldActions>,
    core: ReturnType<typeof useTagsFieldCore>,
  ): (event: LockedReactFocusEvent<LockedHTMLInputElement>) => void {
    return (event): void => {
      if (
        event.relatedTarget instanceof Node &&
        core.dropdownRef.current?.contains(event.relatedTarget) === true
      ) {
        return;
      }
      actions.closeSuggestions();
    };
  },
  createTagsInputDoubleClickHandler =
    function createTagsInputDoubleClickHandler(
      core: ReturnType<typeof useTagsFieldCore>,
    ): () => void {
      return (): void => {
        core.setIsOpen(true);
      };
    },
  createTagsInputReferenceSetter = function createTagsInputReferenceSetter(
    core: ReturnType<typeof useTagsFieldCore>,
  ): (element: LockedHTMLInputElement | null) => void {
    return (element): void => {
      Reflect.set(core.inputRef, "current", element);
    };
  },
  createTagsInputEvents = function createTagsInputEvents(
    properties: TagsFieldChipsScrollProperties,
  ): TagsInputEvents {
    const { actions, core, keyboard } = properties;
    return {
      onBlur: createTagsInputBlurHandler(actions, core),
      onChange: createTagsInputChangeHandler(core),
      onDoubleClick: createTagsInputDoubleClickHandler(core),
      onKeyDown: keyboard.handleKeyDown,
      onPaste: keyboard.handlePaste,
      ref: createTagsInputReferenceSetter(core),
    };
  },
  createTagsInputAttributes = function createTagsInputAttributes(
    properties: TagsFieldChipsScrollProperties,
  ): Readonly<InputHTMLAttributes<HTMLInputElement>> {
    const { ariaLabel, core, label, placeholder, value } = properties;
    return {
      "aria-controls": ariaControlsFor(core.isOpen, core.dropdownId),
      "aria-expanded": core.isOpen,
      "aria-label": label ?? ariaLabel,
      autoComplete: "off",
      id: core.inputId,
      placeholder: placeholderFor(value.length > 0, placeholder),
      role: "combobox",
      value: core.input,
    };
  },
  TagsFieldInput = function TagsFieldInput(
    properties: ChipsProperties,
  ): JSX.Element {
    const { inputProps } = properties.properties;
    return (
      <input
        {...inputProps}
        {...createTagsInputAttributes(properties.properties)}
        {...createTagsInputEvents(properties.properties)}
        className="filter-input tags-filter-input"
      />
    );
  },
  clearAllTags = function clearAllTags(
    properties: TagsFieldChipsScrollProperties,
  ): () => void {
    return (): void => {
      properties.onChange([]);
      requestAnimationFrame(properties.actions.focusInput);
    };
  },
  TagsFieldClearAll = function TagsFieldClearAll(
    properties: ChipsProperties,
  ): JSX.Element | undefined {
    const chips = properties.properties;
    if (chips.value.length === 0 || !chips.showClearAll) {
      return undefined;
    }
    return (
      <button
        aria-label="Clear all tags"
        className="table-filter-clear-all"
        onClick={clearAllTags(chips)}
        title="Clear all tags"
        type="button"
      >
        Clear all
      </button>
    );
  },
  TagsFieldChipsScroll = function TagsFieldChipsScroll(
    properties: TagsFieldChipsScrollProperties,
  ): JSX.Element {
    return (
      <div className="tags-filter-chips-scroll">
        {chipsContent({
          emptyText: properties.emptyText,
          onRemove: properties.actions.removeTag,
          value: properties.value,
        })}
        <TagsFieldClearAll properties={properties} />
        <TagsFieldInput properties={properties} />
      </div>
    );
  };

export default TagsFieldChipsScroll;
