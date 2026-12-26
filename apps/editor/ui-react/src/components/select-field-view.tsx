"use no memo";

import type { CSSProperties, ComponentProps, JSX } from "react";
import SelectFieldDropdown from "./select-field-dropdown";
import TagSuggestionsToggle from "./tag-suggestions-toggle";
import listboxChromeModule from "../lib/listbox-chrome";
import selectFieldHelpersModule from "./select-field-helpers";

interface SelectOption {
  readonly value: string | number;
  readonly label: string;
  readonly ariaLabel?: string;
}

interface SelectFieldViewContext {
  readonly ariaLabel?: string;
  readonly autoFocus?: boolean;
  readonly choose: (option: SelectOption) => void;
  readonly closeList: () => void;
  readonly containerReference: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly displayValue: string;
  readonly dropdownReference: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly filter: string;
  readonly filtered: readonly SelectOption[];
  readonly handleInputChange: (
    event: LockedReactChangeEvent<LockedHTMLInputElement>,
  ) => void;
  readonly handleKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly highlighted: number;
  readonly inputReference: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly isOpen: boolean;
  readonly listboxId: string;
  readonly listboxLabel?: string;
  readonly navigation: {
    readonly scrollOptionIntoView: (element?: LockedHTMLElement | null) => void;
  };
  readonly openList: () => void;
  readonly optionId: (index: number) => string;
  readonly placeholder?: string;
  readonly getPosition: () => CSSProperties | undefined;
  readonly renderOptionAction?: (
    option: SelectOption,
    index: number,
  ) => LockedReactNode;
  readonly selectedLabel: string;
  readonly setHighlighted: (value: number) => void;
  readonly value?: string | number | undefined;
  readonly wrapperClassName?: string;
}

interface SelectFieldComponentProperties {
  readonly context: SelectFieldViewContext;
}

type InputProperties = ComponentProps<"input">;
type DropdownProperties = ComponentProps<typeof SelectFieldDropdown>;
type InputAriaProperties = Pick<
  InputProperties,
  | "aria-activedescendant"
  | "aria-autocomplete"
  | "aria-controls"
  | "aria-expanded"
  | "aria-label"
  | "autoComplete"
  | "autoFocus"
>;
type InputValueProperties = Pick<
  InputProperties,
  "placeholder" | "role" | "spellCheck" | "value"
>;
type InputHandlerProperties = Pick<
  InputProperties,
  "onBlur" | "onChange" | "onClick" | "onFocus" | "onKeyDown" | "ref"
>;
type DropdownBaseProperties = Pick<
  DropdownProperties,
  | "ariaLabel"
  | "choose"
  | "dropdownRef"
  | "filter"
  | "filtered"
  | "getPosition"
  | "highlighted"
  | "listboxId"
>;
type DropdownOptionProperties = Pick<
  DropdownProperties,
  | "listboxLabel"
  | "optionId"
  | "renderOptionAction"
  | "scrollOptionIntoView"
  | "setHighlighted"
  | "value"
>;

const { ariaControlsFor } = listboxChromeModule,
  { activeDescendantFor, fieldClassNameFor, placeholderFor } =
    selectFieldHelpersModule,
  createInputBlurHandler = function createInputBlurHandler(
    context: SelectFieldViewContext,
  ): (event: LockedReactFocusEvent<LockedHTMLInputElement>) => void {
    return function handleInputBlur(event): void {
      if (
        event.relatedTarget instanceof Node &&
        context.dropdownReference.current?.contains(event.relatedTarget) ===
          true
      ) {
        return;
      }
      context.closeList();
    };
  },
  createInputClickHandler = function createInputClickHandler(
    context: SelectFieldViewContext,
  ): () => void {
    return function handleInputClick(): void {
      if (!context.isOpen) {
        context.openList();
      }
    };
  },
  handleInputFocus = function handleInputFocus(
    event: LockedReactFocusEvent<LockedHTMLInputElement>,
  ): void {
    event.target.select();
  },
  createToggleClickHandler = function createToggleClickHandler(
    context: SelectFieldViewContext,
  ): () => void {
    return function handleToggleClick(): void {
      if (context.isOpen) {
        context.closeList();
      } else {
        context.openList();
      }
    };
  },
  buildInputFieldAttributes = function buildInputFieldAttributes(
    context: SelectFieldViewContext,
  ): InputAriaProperties {
    return {
      "aria-activedescendant": activeDescendantFor(
        context.isOpen,
        context.highlighted,
        context.optionId,
      ),
      "aria-autocomplete": "list",
      "aria-controls": ariaControlsFor(context.isOpen, context.listboxId),
      "aria-expanded": context.isOpen,
      "aria-label": context.ariaLabel ?? "Select",
      autoComplete: "off",
      autoFocus: context.autoFocus ?? false,
    };
  },
  buildInputValueProperties = function buildInputValueProperties(
    context: SelectFieldViewContext,
  ): InputValueProperties {
    return {
      placeholder: placeholderFor(
        context.selectedLabel,
        context.placeholder ?? "Select…",
      ),
      role: "combobox",
      spellCheck: false,
      value: context.displayValue,
    };
  },
  buildInputHandlerProperties = function buildInputHandlerProperties(
    context: SelectFieldViewContext,
  ): InputHandlerProperties {
    return {
      onBlur: createInputBlurHandler(context),
      onChange: context.handleInputChange,
      onClick: createInputClickHandler(context),
      onFocus: handleInputFocus,
      onKeyDown: context.handleKeyDown,
      ref: (element: LockedHTMLInputElement | null): void => {
        Reflect.set(context.inputReference, "current", element);
      },
    };
  },
  buildInputProperties = function buildInputProperties(
    context: SelectFieldViewContext,
  ): InputProperties {
    const fieldAttributes = buildInputFieldAttributes(context),
      valueProperties = buildInputValueProperties(context);
    return {
      ...fieldAttributes,
      ...valueProperties,
      ...buildInputHandlerProperties(context),
    };
  },
  SelectFieldInput = function SelectFieldInput(
    properties: SelectFieldComponentProperties,
  ): JSX.Element {
    return (
      <input
        {...buildInputProperties(properties.context)}
        className="select-input"
      />
    );
  },
  SelectFieldToggleButton = function SelectFieldToggleButton(
    properties: SelectFieldComponentProperties,
  ): JSX.Element {
    const { context } = properties;
    return (
      <TagSuggestionsToggle
        controlsId={context.listboxId}
        expanded={context.isOpen}
        extraClass="select-toggle"
        label={`Show ${context.ariaLabel ?? "Select"} options`}
        onClick={createToggleClickHandler(context)}
      />
    );
  },
  buildDropdownBaseProperties = function buildDropdownBaseProperties(
    context: SelectFieldViewContext,
  ): DropdownBaseProperties {
    return {
      ariaLabel: context.ariaLabel ?? "Select",
      choose: context.choose,
      dropdownRef: context.dropdownReference,
      filter: context.filter,
      filtered: context.filtered,
      getPosition: context.getPosition,
      highlighted: context.highlighted,
      listboxId: context.listboxId,
    };
  },
  buildDropdownOptionProperties = function buildDropdownOptionProperties(
    context: SelectFieldViewContext,
  ): DropdownOptionProperties {
    return {
      listboxLabel: context.listboxLabel,
      optionId: context.optionId,
      renderOptionAction: context.renderOptionAction,
      scrollOptionIntoView: context.navigation.scrollOptionIntoView,
      setHighlighted: context.setHighlighted,
      value: context.value,
    };
  },
  buildDropdownProperties = function buildDropdownProperties(
    context: SelectFieldViewContext,
  ): DropdownProperties {
    return {
      ...buildDropdownBaseProperties(context),
      ...buildDropdownOptionProperties(context),
    };
  },
  SelectFieldDropdownSection = function SelectFieldDropdownSection(
    properties: SelectFieldComponentProperties,
  ): JSX.Element | undefined {
    const { context } = properties;
    if (!context.isOpen || context.getPosition() === undefined) {
      return undefined;
    }
    return <SelectFieldDropdown {...buildDropdownProperties(context)} />;
  },
  SelectFieldView = function SelectFieldView(
    properties: SelectFieldComponentProperties,
  ): JSX.Element {
    const { context } = properties;
    return (
      <div
        className={`select-wrap${fieldClassNameFor(context.wrapperClassName ?? "")}`}
        ref={(element: LockedHTMLDivElement | null): void => {
          Reflect.set(context.containerReference, "current", element);
        }}
      >
        <SelectFieldInput context={context} />
        <SelectFieldToggleButton context={context} />
        <SelectFieldDropdownSection context={context} />
      </div>
    );
  };

export default SelectFieldView;
