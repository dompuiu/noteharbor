"use no memo";

import type selectFieldControllerModule from "./select-field-controller";
import selectFieldHelpersModule from "./select-field-helpers";
import selectFieldKeyboardModule from "./select-field-keyboard";
import useListboxNavigation from "../lib/use-listbox-navigation";

type SelectOption = Parameters<
  typeof selectFieldHelpersModule.labelFor
>[0][number];
type SelectFieldProperties = Parameters<
  typeof selectFieldControllerModule.useSelectFieldCore
>[0];
type SelectFieldState = Pick<
  ReturnType<typeof selectFieldControllerModule.useSelectFieldCore>,
  | "filter"
  | "highlighted"
  | "input"
  | "isOpen"
  | "options"
  | "selectedLabel"
  | "setFilter"
  | "setHighlighted"
  | "setInput"
  | "setIsOpen"
>;

interface SelectFieldInteractionState extends SelectFieldState {
  readonly inputReference: LockedReferenceObject<LockedHTMLInputElement | null>;
}

interface SelectFieldActions {
  readonly choose: (option: SelectOption) => void;
  readonly closeList: () => void;
  readonly handleInputChange: (
    event: LockedReactChangeEvent<LockedHTMLInputElement>,
  ) => void;
  readonly openList: () => void;
}

interface SelectFieldNavigation {
  readonly handleKeyDown: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly navigation: ReturnType<typeof useListboxNavigation>;
}

type SelectFieldInteractions = SelectFieldActions & SelectFieldNavigation;

interface SelectKeyDownContext {
  readonly actions: SelectFieldActions;
  readonly filtered: readonly SelectOption[];
  readonly navigation: ReturnType<typeof useListboxNavigation>;
}

const { applyFreeTextChange, applyTypedChange, matches } =
    selectFieldHelpersModule,
  { selectKeyDown } = selectFieldKeyboardModule,
  useSelectFieldInputFocuser = function useSelectFieldInputFocuser(
    inputReference: LockedReferenceObject<LockedHTMLInputElement | null>,
  ): (isFreeText: boolean) => void {
    return function focusInput(isFreeText): void {
      requestAnimationFrame(() => {
        inputReference.current?.focus();
        if (!isFreeText) {
          inputReference.current?.select();
        }
      });
    };
  },
  createCloseListHandler = function createCloseListHandler(
    state: SelectFieldState,
  ): () => void {
    return function closeList(): void {
      state.setIsOpen(false);
    };
  },
  createOpenListHandler = function createOpenListHandler(
    properties: SelectFieldProperties,
    state: SelectFieldState,
    focusInput: (isFreeText: boolean) => void,
  ): () => void {
    return function openList(): void {
      const isFreeText = properties.freeText ?? false;
      if (isFreeText && state.options.length === 0) {
        return;
      }
      state.setIsOpen(true);
      state.setFilter("");
      state.setHighlighted(
        state.options.findIndex(
          (option) => String(option.value) === String(properties.value ?? ""),
        ),
      );
      focusInput(isFreeText);
    };
  },
  createChooseHandler = function createChooseHandler(
    properties: SelectFieldProperties,
    state: SelectFieldState,
  ): (option: SelectOption) => void {
    return function choose(option): void {
      properties.onChange?.(option.value);
      if (!(properties.freeText ?? false)) {
        state.setInput(option.label);
      }
      state.setIsOpen(false);
    };
  },
  applyFreeTextInput = function applyFreeTextInput(
    properties: SelectFieldProperties,
    state: SelectFieldState,
    next: string,
  ): void {
    applyFreeTextChange({
      next,
      nextMatches: matches(state.options, next),
      onChange: properties.onChange,
      setFilter: state.setFilter,
      setHighlighted: state.setHighlighted,
      setIsOpen: state.setIsOpen,
    });
  },
  applyTypedInput = function applyTypedInput(
    properties: SelectFieldProperties,
    state: SelectFieldState,
    next: string,
  ): void {
    applyTypedChange({
      next,
      nextMatches: matches(state.options, next),
      setFilter: state.setFilter,
      setHighlighted: state.setHighlighted,
      setInput: state.setInput,
      setIsOpen: state.setIsOpen,
    });
  },
  createInputChangeHandler = function createInputChangeHandler(
    properties: SelectFieldProperties,
    state: SelectFieldState,
  ): (event: LockedReactChangeEvent<LockedHTMLInputElement>) => void {
    return function handleInputChange(event): void {
      const next = event.target.value;
      if (properties.freeText ?? false) {
        applyFreeTextInput(properties, state, next);
        return;
      }
      applyTypedInput(properties, state, next);
    };
  },
  useSelectFieldActions = function useSelectFieldActions(
    properties: SelectFieldProperties,
    state: SelectFieldState,
    inputReference: LockedReferenceObject<LockedHTMLInputElement | null>,
  ): SelectFieldActions {
    const focusInput = useSelectFieldInputFocuser(inputReference);
    return {
      choose: createChooseHandler(properties, state),
      closeList: createCloseListHandler(state),
      handleInputChange: createInputChangeHandler(properties, state),
      openList: createOpenListHandler(properties, state, focusInput),
    };
  },
  createEscapeHandler = function createEscapeHandler(
    properties: SelectFieldProperties,
    actions: SelectFieldActions,
  ): NonNullable<Parameters<typeof useListboxNavigation>[0]["onEscape"]> {
    return function handleEscape(event): void {
      if (!(properties.freeText ?? false)) {
        event.stopPropagation();
      }
      actions.closeList();
    };
  },
  createPickHandler = function createPickHandler(
    state: SelectFieldState,
    actions: SelectFieldActions,
  ): (index: number) => void {
    return function handlePick(index): void {
      actions.choose(matches(state.options, state.filter)[index]);
    };
  },
  buildNavigationOptions = function buildNavigationOptions(
    properties: SelectFieldProperties,
    state: SelectFieldState,
    actions: SelectFieldActions,
  ): Parameters<typeof useListboxNavigation>[0] {
    const filtered = matches(state.options, state.filter);
    return {
      highlighted: state.highlighted,
      homeEnd: true,
      isOpen: state.isOpen,
      onEscape: createEscapeHandler(properties, actions),
      onOpen: actions.openList,
      onPick: createPickHandler(state, actions),
      onTab: actions.closeList,
      optionCount: filtered.length,
      setHighlighted: state.setHighlighted,
    };
  },
  buildSelectKeyDownOptions = function buildSelectKeyDownOptions(
    properties: SelectFieldProperties,
    state: SelectFieldState,
    context: SelectKeyDownContext,
  ): Omit<Parameters<typeof selectKeyDown>[0], "event"> {
    return {
      choose: context.actions.choose,
      filtered: context.filtered,
      freeText: properties.freeText ?? false,
      highlighted: state.highlighted,
      isOpen: state.isOpen,
      navigation: context.navigation,
      onDeleteOption: properties.onDeleteOption,
      openList: context.actions.openList,
      setHighlighted: state.setHighlighted,
    };
  },
  createKeyDownHandler = function createKeyDownHandler(
    properties: SelectFieldProperties,
    state: SelectFieldState,
    context: SelectKeyDownContext,
  ): (event: LockedReactKeyboardEvent<LockedHTMLInputElement>) => void {
    return function handleKeyDown(event): void {
      selectKeyDown({
        ...buildSelectKeyDownOptions(properties, state, context),
        event,
      });
    };
  },
  useSelectFieldNavigation = function useSelectFieldNavigation(
    properties: SelectFieldProperties,
    state: SelectFieldState,
    actions: SelectFieldActions,
  ): SelectFieldNavigation {
    const filtered = matches(state.options, state.filter),
      navigation = useListboxNavigation(
        buildNavigationOptions(properties, state, actions),
      ),
      context = { actions, filtered, navigation },
      handleKeyDown = createKeyDownHandler(properties, state, context);
    return { handleKeyDown, navigation };
  },
  useSelectFieldInteractions = function useSelectFieldInteractions(
    properties: SelectFieldProperties,
    state: SelectFieldInteractionState,
  ): SelectFieldInteractions {
    const actions = useSelectFieldActions(
        properties,
        state,
        state.inputReference,
      ),
      navigation = useSelectFieldNavigation(properties, state, actions);
    return { ...actions, ...navigation };
  },
  selectFieldInteractionsModule = {
    useSelectFieldInteractions,
  };

export default selectFieldInteractionsModule;
