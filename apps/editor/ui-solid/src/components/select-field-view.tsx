/* oxlint-disable eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Component markup and controller setup keep the DOM contract and handlers together. */
import type {
  SelectFieldController,
  SelectFieldProperties,
} from "./select-field-controller";
import { Show, onSettled } from "solid-js";
import type { JSX } from "@solidjs/web";
import SelectFieldDropdown from "./select-field-dropdown";
import TagSuggestionsToggle from "./tag-suggestions-toggle";
import ariaBoolean from "../lib/aria";
import listboxChromeModule from "../lib/listbox-chrome";
import selectFieldHelpersModule from "./select-field-helpers";

interface SelectFieldViewProperties {
  readonly controller: SelectFieldController;
  readonly field: SelectFieldProperties;
}

const { ariaControlsFor } = listboxChromeModule,
  { activeDescendantFor, placeholderFor } = selectFieldHelpersModule,
  SelectFieldInput = function SelectFieldInput(
    properties: SelectFieldViewProperties,
  ): JSX.Element {
    onSettled((): void => {
      if (properties.field.autoFocus ?? false) {
        properties.controller.inputReference.current?.focus();
      }
    });
    return (
      <input
        aria-activedescendant={activeDescendantFor(
          properties.controller.isOpen(),
          properties.controller.highlighted(),
          properties.controller.optionId,
        )}
        aria-autocomplete="list"
        aria-controls={ariaControlsFor(
          properties.controller.isOpen(),
          properties.controller.listboxId,
        )}
        aria-expanded={ariaBoolean(properties.controller.isOpen())}
        aria-label={properties.field.ariaLabel ?? "Select"}
        autocomplete="off"
        autofocus={properties.field.autoFocus ?? false}
        class="select-input"
        onBlur={(event: LockedDOMInputFocusEvent): void => {
          properties.controller.handleBlur(event);
        }}
        onClick={(): void => {
          properties.controller.handleClick();
        }}
        onFocus={(event: LockedDOMInputFocusEvent): void => {
          properties.controller.handleFocus(event);
        }}
        onInput={(event: LockedDOMInputElementEvent): void => {
          properties.controller.handleInputChange(event);
        }}
        onKeyDown={(event: LockedDOMKeyboardEvent): void => {
          properties.controller.handleKeyDown(event);
        }}
        placeholder={placeholderFor(
          properties.controller.selectedLabel(),
          properties.field.placeholder ?? "Select…",
        )}
        ref={(element: LockedHTMLInputElement | null): void => {
          properties.controller.inputReference.current = element ?? undefined;
        }}
        role="combobox"
        spellcheck="false"
        value={properties.controller.displayValue()}
      />
    );
  },
  SelectFieldToggleButton = function SelectFieldToggleButton(
    properties: SelectFieldViewProperties,
  ): JSX.Element {
    return (
      <TagSuggestionsToggle
        controlsId={properties.controller.listboxId}
        expanded={properties.controller.isOpen()}
        extraClass="select-toggle"
        label={`Show ${properties.field.ariaLabel ?? "Select"} options`}
        onClick={(): void => {
          properties.controller.handleToggleClick();
        }}
      />
    );
  },
  SelectFieldDropdownSection = function SelectFieldDropdownSection(
    properties: SelectFieldViewProperties,
  ): JSX.Element {
    return (
      <Show when={properties.controller.isOpen()}>
        <SelectFieldDropdown
          ariaLabel={properties.field.ariaLabel ?? "Select"}
          choose={properties.controller.choose}
          dropdownReference={properties.controller.dropdownReference}
          filter={properties.controller.filter()}
          filtered={properties.controller.filtered()}
          highlighted={properties.controller.highlighted()}
          listboxId={properties.controller.listboxId}
          listboxLabel={properties.field.listboxLabel}
          optionId={properties.controller.optionId}
          position={properties.controller.getPosition()}
          renderOptionAction={properties.field.renderOptionAction}
          scrollOptionIntoView={properties.controller.scrollOptionIntoView}
          setHighlighted={properties.controller.setHighlighted}
          value={properties.field.value}
        />
      </Show>
    );
  },
  SelectFieldView = function SelectFieldView(
    properties: SelectFieldViewProperties,
  ): JSX.Element {
    return (
      <div
        class={["select-wrap", properties.field.wrapperClassName ?? ""]}
        ref={(element: LockedHTMLDivElement | null): void => {
          properties.controller.containerReference.current =
            element ?? undefined;
        }}
      >
        <SelectFieldInput
          controller={properties.controller}
          field={properties.field}
        />
        <SelectFieldToggleButton
          controller={properties.controller}
          field={properties.field}
        />
        <SelectFieldDropdownSection
          controller={properties.controller}
          field={properties.field}
        />
      </div>
    );
  };

export default SelectFieldView;
