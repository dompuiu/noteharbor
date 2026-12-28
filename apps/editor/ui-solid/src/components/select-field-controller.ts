/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, typescript/prefer-readonly-parameter-types -- Select field controller composes state, filtering, and keyboard handlers for one widget. */
import {
  type Accessor,
  createEffect,
  createMemo,
  createSignal,
} from "solid-js";
import chooseLazy from "../lib/choose-lazy";
import floatingListModule from "../lib/floating-list";
import reactiveModule from "../lib/reactive";
import selectFieldHelpersModule from "./select-field-helpers";
import selectFieldKeyboardModule from "./select-field-keyboard";
import useDismissOnOutsideClick from "../lib/use-dismiss-on-outside-click";
import useFloatingList from "../lib/use-floating-list";
import useListboxNavigation from "../lib/use-listbox-navigation";

interface SelectOption {
  readonly ariaLabel?: string;
  readonly label: string;
  readonly value: string | number;
}

type SelectValue = string | number | undefined;

interface SelectFieldProperties {
  readonly ariaLabel?: string;
  readonly autoFocus?: boolean;
  readonly freeText?: boolean;
  readonly listboxLabel?: string;
  readonly onChange?: (value: string | number) => void;
  readonly onDeleteOption?: (option: SelectOption) => void;
  readonly options?: readonly SelectOption[];
  readonly placeholder?: string;
  readonly renderOptionAction?: (
    option: SelectOption,
    index: number,
  ) => ReadonlyContent;
  readonly value?: SelectValue;
  readonly wrapperClassName?: string;
}

interface ElementBox<T> {
  current?: T;
}

interface SelectFieldController {
  readonly choose: (option: SelectOption) => void;
  readonly closeList: () => void;
  readonly containerReference: ElementBox<LockedHTMLDivElement>;
  readonly displayValue: Accessor<string>;
  readonly dropdownReference: ElementBox<LockedHTMLDivElement>;
  readonly filter: Accessor<string>;
  readonly filtered: Accessor<readonly SelectOption[]>;
  readonly getPosition: Accessor<FloatingListPosition | undefined>;
  readonly handleBlur: (event: LockedDOMInputFocusEvent) => void;
  readonly handleClick: () => void;
  readonly handleFocus: (event: LockedDOMInputFocusEvent) => void;
  readonly handleInputChange: (event: LockedDOMInputElementEvent) => void;
  readonly handleKeyDown: (event: LockedDOMKeyboardEvent) => void;
  readonly handleToggleClick: () => void;
  readonly highlighted: Accessor<number>;
  readonly inputReference: ElementBox<LockedHTMLInputElement>;
  readonly isOpen: Accessor<boolean>;
  readonly listboxId: string;
  readonly navigation: ReturnType<typeof useListboxNavigation>;
  readonly openList: () => void;
  readonly optionId: (index: number) => string;
  readonly scrollOptionIntoView: (element?: LockedHTMLElement | null) => void;
  readonly selectedLabel: Accessor<string>;
  readonly setHighlighted: (
    update: number | ((current: number) => number),
  ) => void;
  readonly setOpen: (isOpen: boolean) => void;
}

interface FloatingListPosition {
  readonly bottom?: number;
  readonly left: number;
  readonly maxHeight: number;
  readonly top?: number;
  readonly width: number;
}

const { estimatedListHeight } = floatingListModule,
  { applyFreeTextChange, applyTypedChange, labelFor, matches } =
    selectFieldHelpersModule,
  { selectKeyDown } = selectFieldKeyboardModule,
  { createDomId } = reactiveModule,
  handleInputFocus = function handleInputFocus(
    event: LockedDOMInputFocusEvent,
  ): void {
    event.currentTarget.select();
  },
  createSelectFieldController = function createSelectFieldController(
    properties: SelectFieldProperties,
  ): SelectFieldController {
    const options = (): readonly SelectOption[] => properties.options ?? [],
      [isOpen, setIsOpen] = createSignal(false),
      [input, setInput] = createSignal(""),
      [filter, setFilter] = createSignal(""),
      [highlighted, setHighlightedSignal] = createSignal(-1),
      selectedLabel = createMemo(() => labelFor(options(), properties.value)),
      filtered = createMemo(() => matches(options(), filter())),
      displayValue = createMemo(() => {
        const value = chooseLazy(
          properties.freeText ?? false,
          () => String(properties.value ?? ""),
          () => input(),
        );
        return value;
      }),
      containerReference: ElementBox<LockedHTMLDivElement> = {},
      dropdownReference: ElementBox<LockedHTMLDivElement> = {},
      inputReference: ElementBox<LockedHTMLInputElement> = {},
      listboxId = createDomId("select"),
      optionId = (index: number): string => `${listboxId}-option-${index}`,
      position = useFloatingList(isOpen, containerReference, () =>
        estimatedListHeight(filtered().length),
      ),
      setOpen = function setOpen(isOpenValue: boolean): void {
        setIsOpen(isOpenValue);
      },
      setFilterValue = function setFilterValue(nextFilter: string): void {
        setFilter(nextFilter);
      },
      setInputValue = function setInputValue(nextInput: string): void {
        setInput(nextInput);
      },
      setOpenValue = function setOpenValue(isOpenValue: boolean): void {
        setIsOpen(isOpenValue);
      },
      closeList = function closeList(): void {
        setIsOpen(false);
      },
      choose = function choose(option: SelectOption): void {
        properties.onChange?.(option.value);
        if (!(properties.freeText ?? false)) {
          setInput(option.label);
        }
        setIsOpen(false);
      },
      focusInput = function focusInput(isFreeText: boolean): void {
        requestAnimationFrame(() => {
          inputReference.current?.focus();
          if (!isFreeText) {
            inputReference.current?.select();
          }
        });
      },
      openList = function openList(): void {
        const isFreeText = properties.freeText ?? false;
        if (isFreeText && options().length === 0) {
          return;
        }
        setIsOpen(true);
        setFilter("");
        setHighlightedSignal(
          options().findIndex(
            (option) => String(option.value) === String(properties.value ?? ""),
          ),
        );
        focusInput(isFreeText);
      },
      setHighlighted = function setHighlighted(
        update: number | ((current: number) => number),
      ): void {
        setHighlightedSignal(update);
      },
      navigation = useListboxNavigation({
        highlighted,
        homeEnd: true,
        isOpen,
        onEscape: (event): void => {
          if (!(properties.freeText ?? false)) {
            event.stopPropagation();
          }
          closeList();
        },
        onOpen: (): void => {
          openList();
        },
        onPick: (index): void => {
          const option = filtered().at(index);
          if (option) {
            choose(option);
          }
        },
        onTab: closeList,
        optionCount: () => filtered().length,
        setHighlighted,
      }),
      handleInputChange = function handleInputChange(
        event: LockedDOMInputElementEvent,
      ): void {
        const next = event.currentTarget.value;
        if (properties.freeText ?? false) {
          setInput(next);
          applyFreeTextChange({
            next,
            nextMatches: matches(options(), next),
            onChange: properties.onChange,
            setFilter: setFilterValue,
            setHighlighted,
            setIsOpen: setOpenValue,
          });
          return;
        }
        applyTypedChange({
          next,
          nextMatches: matches(options(), next),
          setFilter: setFilterValue,
          setHighlighted,
          setInput: setInputValue,
          setIsOpen: setOpenValue,
        });
      },
      handleKeyDown = function handleKeyDown(
        event: LockedDOMKeyboardEvent,
      ): void {
        selectKeyDown({
          choose,
          event,
          filtered: filtered(),
          freeText: properties.freeText ?? false,
          highlighted: highlighted(),
          isOpen: isOpen(),
          navigation,
          onDeleteOption: properties.onDeleteOption,
          openList,
          setHighlighted,
        });
      },
      handleBlur = function handleBlur(event: LockedDOMInputFocusEvent): void {
        if (
          event.relatedTarget instanceof Node &&
          dropdownReference.current?.contains(event.relatedTarget) === true
        ) {
          return;
        }
        closeList();
      },
      handleClick = function handleClick(): void {
        if (!isOpen()) {
          openList();
        }
      },
      handleFocus = handleInputFocus,
      handleToggleClick = function handleToggleClick(): void {
        if (isOpen()) {
          closeList();
        } else {
          openList();
        }
      };

    createEffect(
      () => {
        const syncState = {
          freeText: properties.freeText ?? false,
          isOpen: isOpen(),
          selectedLabel: selectedLabel(),
        };
        return syncState;
      },
      (current) => {
        if (current.freeText || current.isOpen) {
          return;
        }
        setInput(current.selectedLabel);
        setFilter("");
      },
    );
    createEffect(
      () => properties.value,
      (value) => {
        if (properties.freeText ?? false) {
          setInput(String(value ?? ""));
        }
      },
    );
    useDismissOnOutsideClick({
      containerReference,
      dropdownReference,
      isOpen,
      setOpen,
    });

    return {
      choose,
      closeList,
      containerReference,
      displayValue,
      dropdownReference,
      filter,
      filtered,
      getPosition: position,
      handleBlur,
      handleClick,
      handleFocus,
      handleInputChange,
      handleKeyDown,
      handleToggleClick,
      highlighted,
      inputReference,
      isOpen,
      listboxId,
      navigation,
      openList,
      optionId,
      scrollOptionIntoView: navigation.scrollOptionIntoView,
      selectedLabel,
      setHighlighted,
      setOpen,
    };
  };

export default createSelectFieldController;

// eslint-disable-next-line import/no-named-export -- Named type exports: tests and callers hold the controller contract.
export type { SelectFieldController, SelectFieldProperties, SelectOption };
