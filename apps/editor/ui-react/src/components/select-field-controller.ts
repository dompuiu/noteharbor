"use no memo";

import {
  type CSSProperties,
  type Dispatch,
  type SetStateAction,
  useId,
  useRef,
  useState,
} from "react";
import chooseLazy from "../lib/choose-lazy";
import floatingListModule from "../lib/floating-list";
import selectFieldHelpersModule from "./select-field-helpers";
import useDismissOnOutsideClick from "../lib/use-dismiss-on-outside-click";
import useFloatingList from "../lib/use-floating-list";

interface SelectOption {
  readonly value: string | number;
  readonly label: string;
  readonly ariaLabel?: string;
}

type SelectValue = string | number | undefined;

interface SelectFieldProperties {
  readonly ariaLabel?: string;
  readonly autoFocus?: boolean;
  readonly freeText?: boolean;
  readonly listboxLabel?: string;
  readonly onDeleteOption?: (option: SelectOption) => void;
  readonly options?: readonly SelectOption[];
  readonly onChange?: (value: string | number) => void;
  readonly placeholder?: string;
  readonly renderOptionAction?: (
    option: SelectOption,
    index: number,
  ) => LockedReactNode;
  readonly value?: SelectValue;
  readonly wrapperClassName?: string;
}

interface SelectFieldState {
  readonly filter: string;
  readonly highlighted: number;
  readonly input: string;
  readonly isOpen: boolean;
  readonly options: readonly SelectOption[];
  readonly selectedLabel: string;
  readonly setFilter: Dispatch<SetStateAction<string>>;
  readonly setHighlighted: Dispatch<SetStateAction<number>>;
  readonly setInput: Dispatch<SetStateAction<string>>;
  readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
}

interface SelectFieldReferences {
  readonly containerReference: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly dropdownReference: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly inputReference: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly listboxId: string;
  readonly optionId: (index: number) => string;
}

interface SelectFieldDerived {
  readonly displayValue: string;
  readonly filtered: readonly SelectOption[];
  readonly getPosition: () => CSSProperties | undefined;
}

type SelectFieldCore = SelectFieldState &
  SelectFieldReferences &
  SelectFieldDerived;

const { estimatedListHeight } = floatingListModule,
  { labelFor, matches, useSelectFieldSync } = selectFieldHelpersModule,
  useSelectFieldState = function useSelectFieldState(
    properties: SelectFieldProperties,
  ): SelectFieldState {
    const options = properties.options ?? [],
      selectedLabel = labelFor(options, properties.value),
      [isOpen, setIsOpen] = useState(false),
      [input, setInput] = useState(selectedLabel),
      [filter, setFilter] = useState(""),
      [highlighted, setHighlighted] = useState(-1),
      state = { filter, highlighted, input, isOpen, options, selectedLabel },
      setters = { setFilter, setHighlighted, setInput, setIsOpen };
    return { ...state, ...setters };
  },
  useSelectFieldSyncEffect = function useSelectFieldSyncEffect(
    properties: SelectFieldProperties,
    state: SelectFieldState,
  ): void {
    useSelectFieldSync({
      freeText: properties.freeText ?? false,
      isOpen: state.isOpen,
      selectedLabel: state.selectedLabel,
      setFilter: state.setFilter,
      setInput: state.setInput,
    });
  },
  useSelectFieldReferences =
    function useSelectFieldReferences(): SelectFieldReferences {
      const containerReference = useRef<LockedHTMLDivElement | null>(null),
        dropdownReference = useRef<LockedHTMLDivElement | null>(null),
        inputReference = useRef<LockedHTMLInputElement | null>(null),
        listboxId = useId(),
        optionId = (index: number): string => `${listboxId}-option-${index}`;
      return {
        containerReference,
        dropdownReference,
        inputReference,
        listboxId,
        optionId,
      };
    },
  useSelectFieldPositionGetter = function useSelectFieldPositionGetter(
    state: SelectFieldState,
    references: SelectFieldReferences,
    filteredCount: number,
  ): () => CSSProperties | undefined {
    const position: CSSProperties | undefined = useFloatingList(
      state.isOpen,
      references.containerReference,
      estimatedListHeight(filteredCount),
    );
    return (): CSSProperties | undefined => position;
  },
  useSelectFieldDerived = function useSelectFieldDerived(
    properties: SelectFieldProperties,
    state: SelectFieldState,
    references: SelectFieldReferences,
  ): SelectFieldDerived {
    const filtered = matches(state.options, state.filter),
      displayValue = chooseLazy(
        properties.freeText ?? false,
        () => String(properties.value ?? ""),
        () => state.input,
      ),
      getPosition = useSelectFieldPositionGetter(
        state,
        references,
        filtered.length,
      );
    return { displayValue, filtered, getPosition };
  },
  useSelectFieldDismiss = function useSelectFieldDismiss(
    state: SelectFieldState,
    references: SelectFieldReferences,
  ): void {
    useDismissOnOutsideClick({
      containerRef: references.containerReference,
      dropdownRef: references.dropdownReference,
      isOpen: state.isOpen,
      setOpen: state.setIsOpen,
    });
  },
  useSelectFieldCore = function useSelectFieldCore(
    properties: SelectFieldProperties,
  ): SelectFieldCore {
    const state = useSelectFieldState(properties),
      references = useSelectFieldReferences(),
      derived = useSelectFieldDerived(properties, state, references);
    useSelectFieldSyncEffect(properties, state);
    useSelectFieldDismiss(state, references);
    return { ...state, ...references, ...derived };
  },
  selectFieldControllerModule = {
    useSelectFieldCore,
  };

export default selectFieldControllerModule;
