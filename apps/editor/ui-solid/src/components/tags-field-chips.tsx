/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Component markup and controller setup keep the DOM contract and handlers together. */
import { For, Show } from "solid-js";
import type {
  TagsFieldController,
  TagsFieldProperties,
} from "./tags-field-controller";
import ChipRemoveButton from "./chip-remove-button";
import type { JSX } from "@solidjs/web";
import ariaBoolean from "../lib/aria";
import listboxChromeModule from "../lib/listbox-chrome";
import tagsFieldHelpersModule from "./tags-field-helpers";

interface TagsFieldChipsProperties {
  readonly controller: TagsFieldController;
  readonly field: TagsFieldProperties;
}

const { placeholderFor } = tagsFieldHelpersModule,
  { ariaControlsFor } = listboxChromeModule,
  TagChip = function TagChip(properties: {
    readonly onRemove: (tag: string) => void;
    readonly tag: string;
  }): JSX.Element {
    return (
      <span class="tags-filter-chip table-filter-chip">
        <span class="table-filter-chip-value">{properties.tag}</span>
        <ChipRemoveButton
          label={`Remove ${properties.tag}`}
          onClick={(): void => {
            properties.onRemove(properties.tag);
          }}
          title={`Remove ${properties.tag}`}
        />
      </span>
    );
  },
  TagsFieldChips = function TagsFieldChips(
    properties: TagsFieldChipsProperties,
  ): JSX.Element {
    return (
      <Show
        when={properties.controller.value().length > 0}
        fallback={
          <span class="muted" style={{ "font-size": "0.78rem" }}>
            {properties.field.emptyText ?? ""}
          </span>
        }
      >
        <For each={properties.controller.value()}>
          {(tag) => {
            const chip = (
              <TagChip onRemove={properties.controller.removeTag} tag={tag} />
            );
            return chip;
          }}
        </For>
      </Show>
    );
  },
  TagsFieldClearAll = function TagsFieldClearAll(
    properties: TagsFieldChipsProperties,
  ): JSX.Element {
    return (
      <Show
        when={
          properties.controller.value().length > 0 &&
          (properties.field.showClearAll ?? true)
        }
      >
        <button
          aria-label="Clear all tags"
          class="table-filter-clear-all"
          onClick={(): void => {
            properties.field.onChange([]);
            requestAnimationFrame(properties.controller.focusInput);
          }}
          title="Clear all tags"
          type="button"
        >
          Clear all
        </button>
      </Show>
    );
  },
  TagsFieldInput = function TagsFieldInput(
    properties: TagsFieldChipsProperties,
  ): JSX.Element {
    return (
      <input
        {...properties.field.inputProps}
        aria-controls={ariaControlsFor(
          properties.controller.isOpen(),
          properties.controller.dropdownId(),
        )}
        aria-expanded={ariaBoolean(properties.controller.isOpen())}
        aria-label={
          properties.field.label ?? properties.field.ariaLabel ?? "Tags"
        }
        autocomplete="off"
        class="filter-input tags-filter-input"
        id={properties.controller.inputId()}
        onBlur={(event: LockedDOMInputFocusEvent): void => {
          properties.controller.handleBlur(event);
        }}
        onDblClick={(): void => {
          properties.controller.setIsOpen(true);
        }}
        onInput={(event: LockedDOMInputElementEvent): void => {
          properties.controller.handleInput(event);
        }}
        onKeyDown={(event: LockedDOMKeyboardEvent): void => {
          properties.controller.handleKeyDown(event);
        }}
        onPaste={(event: LockedDOMClipboardEvent): void => {
          properties.controller.handlePaste(event);
        }}
        placeholder={placeholderFor(
          properties.controller.value().length > 0,
          properties.field.placeholder ?? "Type a tag and press Enter",
        )}
        ref={(element: LockedHTMLInputElement | null): void => {
          properties.controller.inputReference.current = element ?? undefined;
        }}
        role="combobox"
        value={properties.controller.input()}
      />
    );
  },
  TagsFieldChipsScroll = function TagsFieldChipsScroll(
    properties: TagsFieldChipsProperties,
  ): JSX.Element {
    return (
      <div class="tags-filter-chips-scroll">
        <TagsFieldChips
          controller={properties.controller}
          field={properties.field}
        />
        <TagsFieldClearAll
          controller={properties.controller}
          field={properties.field}
        />
        <TagsFieldInput
          controller={properties.controller}
          field={properties.field}
        />
      </div>
    );
  };

export default TagsFieldChipsScroll;
