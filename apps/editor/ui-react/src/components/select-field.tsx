import { type CSSProperties, type JSX, useId, useRef, useState } from "react";
import TagSuggestionsToggle from "./tag-suggestions-toggle";
import chooseLazy from "../lib/choose-lazy";
import { createPortal } from "react-dom";
import floatingListModule from "../lib/floating-list";
import listboxChromeModule from "../lib/listbox-chrome";
import tagsFieldModule from "./tags-field";
import useDismissOnOutsideClick from "../lib/use-dismiss-on-outside-click";
import useFloatingList from "../lib/use-floating-list";
import useListboxNavigation from "../lib/use-listbox-navigation";

// The Editor's one select: the same combobox the "Add a tag" field draws —
// One 36px box, hairline, surface, 10px radius, accent focus ring, accent
// Chevron and floating option list. By default it is a single-choice combobox,
// So typing filters a closed set. `freeText` turns it into a create-or-pick
// Field where the typed text is the value (and Enter submits the surrounding
// Form when nothing is highlighted); `renderOptionAction` adds a per-option
// Control such as the category pool's delete.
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

type ListboxNavigation = ReturnType<typeof useListboxNavigation>;

const { ariaControlsFor, highlightedClassName, optionRefFor } =
    listboxChromeModule,
  { HighlightMatch } = tagsFieldModule,
  { estimatedListHeight } = floatingListModule,
  labelFor = function labelFor(
    options: readonly SelectOption[],
    value: SelectValue,
  ): string {
    const match = options.find(
      (option) => String(option.value) === String(value ?? ""),
    );
    return match?.label ?? "";
  },
  matches = function matches(
    options: readonly SelectOption[],
    query: string,
  ): readonly SelectOption[] {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return options;
    }
    return options.filter((option) =>
      option.label.toLowerCase().includes(needle),
    );
  },
  nextHighlightFor = function nextHighlightFor(count: number): number {
    if (count > 0) {
      return 0;
    }
    return -1;
  },
  applyFreeTextChange = function applyFreeTextChange({
    next,
    nextMatches,
    onChange,
    setFilter,
    setHighlighted,
    setIsOpen,
  }: {
    readonly next: string;
    readonly nextMatches: readonly SelectOption[];
    readonly onChange: ((value: string | number) => void) | undefined;
    readonly setFilter: (value: string) => void;
    readonly setHighlighted: (value: number) => void;
    readonly setIsOpen: (isValue: boolean) => void;
  }): void {
    onChange?.(next);
    setFilter(next);
    setHighlighted(-1);
    setIsOpen(nextMatches.length > 0);
  },
  applyTypedChange = function applyTypedChange({
    next,
    nextMatches,
    setFilter,
    setHighlighted,
    setInput,
    setIsOpen,
  }: {
    readonly next: string;
    readonly nextMatches: readonly SelectOption[];
    readonly setFilter: (value: string) => void;
    readonly setHighlighted: (value: number) => void;
    readonly setInput: (value: string) => void;
    readonly setIsOpen: (isValue: boolean) => void;
  }): void {
    setInput(next);
    setFilter(next);
    setIsOpen(true);
    setHighlighted(nextHighlightFor(nextMatches.length));
  },
  fieldClassNameFor = function fieldClassNameFor(
    wrapperClassName: string,
  ): string {
    if (wrapperClassName) {
      return ` ${wrapperClassName}`;
    }
    return "";
  },
  activeDescendantFor = function activeDescendantFor(
    isOpen: boolean,
    highlighted: number,
    optionId: (index: number) => string,
  ): string | undefined {
    if (isOpen && highlighted >= 0) {
      return optionId(highlighted);
    }
    return undefined;
  },
  placeholderFor = function placeholderFor(
    selectedLabel: string,
    placeholder: string,
  ): string | undefined {
    if (selectedLabel) {
      return undefined;
    }
    return placeholder;
  },
  optionClassNameFor = function optionClassNameFor(
    index: number,
    highlighted: number,
    isSelected: boolean,
  ): string {
    let elementClass = `tags-filter-option${highlightedClassName(index === highlighted)}`;
    if (isSelected) {
      elementClass += " is-selected";
    }
    return elementClass;
  },
  useSelectFieldSync = function useSelectFieldSync({
    freeText,
    isOpen,
    selectedLabel,
    setFilter,
    setInput,
  }: {
    readonly freeText: boolean;
    readonly isOpen: boolean;
    readonly selectedLabel: string;
    readonly setFilter: (value: string) => void;
    readonly setInput: (value: string) => void;
  }): void {
    const [fieldSyncKey, setFieldSyncKey] = useState({
      freeText,
      isOpen,
      selectedLabel,
    });
    if (
      fieldSyncKey.freeText === freeText &&
      fieldSyncKey.isOpen === isOpen &&
      fieldSyncKey.selectedLabel === selectedLabel
    ) {
      return;
    }

    setFieldSyncKey({ freeText, isOpen, selectedLabel });
    if (freeText || isOpen) {
      return;
    }

    setInput(selectedLabel);
    setFilter("");
  },
  selectOptionRow = function selectOptionRow({
    choose,
    filter,
    highlighted,
    index,
    option,
    optionId,
    renderOptionAction,
    scrollOptionIntoView,
    setHighlighted,
    value,
  }: {
    readonly choose: (option: SelectOption) => void;
    readonly filter: string;
    readonly highlighted: number;
    readonly index: number;
    readonly option: SelectOption;
    readonly optionId: (index: number) => string;
    readonly renderOptionAction:
      | ((option: SelectOption, index: number) => LockedReactNode)
      | undefined;
    readonly scrollOptionIntoView: ListboxNavigation["scrollOptionIntoView"];
    readonly setHighlighted: (index: number) => void;
    readonly value: SelectValue;
  }): JSX.Element {
    const isSelected = String(option.value) === String(value ?? ""),
      key = `${String(option.value)}-${index}`,
      action = renderOptionAction?.(option, index),
      elementClass = optionClassNameFor(index, highlighted, isSelected),
      resolvedReference = optionRefFor(
        index === highlighted,
        scrollOptionIntoView,
      ),
      row = (
        <button
          aria-label={option.ariaLabel ?? option.label}
          aria-selected={isSelected}
          className={elementClass}
          id={optionId(index)}
          key={key}
          onClick={() => {
            choose(option);
          }}
          onMouseDown={(
            event: LockedReactMouseEvent<LockedHTMLButtonElement>,
          ) => {
            event.preventDefault();
          }}
          onMouseEnter={() => {
            setHighlighted(index);
          }}
          ref={resolvedReference}
          role="option"
          tabIndex={-1}
          type="button"
        >
          <HighlightMatch text={option.label} query={filter} />
        </button>
      );
    if (action !== null && action !== undefined) {
      return (
        <div className="select-option-row" key={key} role="presentation">
          {row}
          {action}
        </div>
      );
    }
    return row;
  },
  doesHandleDeleteKey = function doesHandleDeleteKey({
    event,
    filtered,
    freeText,
    highlighted,
    isOpen,
    onDeleteOption,
    setHighlighted,
  }: {
    readonly event: LockedReactKeyboardEvent<LockedHTMLInputElement>;
    readonly filtered: readonly SelectOption[];
    readonly freeText: boolean;
    readonly highlighted: number;
    readonly isOpen: boolean;
    readonly onDeleteOption: ((option: SelectOption) => void) | undefined;
    readonly setHighlighted: (value: number) => void;
  }): boolean {
    if (event.key !== "Delete" || !freeText || !isOpen || highlighted < 0) {
      return false;
    }
    const target = filtered.at(highlighted);
    if (target && onDeleteOption) {
      event.preventDefault();
      setHighlighted(-1);
      onDeleteOption(target);
    }
    return true;
  },
  handleEnterKey = function handleEnterKey({
    choose,
    event,
    filtered,
    freeText,
    isOpen,
  }: {
    readonly choose: (option: SelectOption) => void;
    readonly event: LockedReactKeyboardEvent<LockedHTMLInputElement>;
    readonly filtered: readonly SelectOption[];
    readonly freeText: boolean;
    readonly isOpen: boolean;
  }): void {
    if (event.key !== "Enter") {
      return;
    }
    if (isOpen && filtered.length === 1) {
      event.preventDefault();
      choose(filtered[0]);
      return;
    }
    if (!freeText) {
      event.preventDefault();
    }
  },
  selectKeyDown = function selectKeyDown({
    choose,
    event,
    filtered,
    freeText,
    highlighted,
    isOpen,
    navigation,
    onDeleteOption,
    openList,
    setHighlighted,
  }: {
    readonly choose: (option: SelectOption) => void;
    readonly event: LockedReactKeyboardEvent<LockedHTMLInputElement>;
    readonly filtered: readonly SelectOption[];
    readonly freeText: boolean;
    readonly highlighted: number;
    readonly isOpen: boolean;
    readonly navigation: ListboxNavigation;
    readonly onDeleteOption: ((option: SelectOption) => void) | undefined;
    readonly openList: () => void;
    readonly setHighlighted: (value: number) => void;
  }): void {
    if (!freeText && !isOpen && event.key === "Enter") {
      event.preventDefault();
      openList();
      return;
    }
    if (
      navigation.handleKeyDown(event) ||
      doesHandleDeleteKey({
        event,
        filtered,
        freeText,
        highlighted,
        isOpen,
        onDeleteOption,
        setHighlighted,
      })
    ) {
      return;
    }
    handleEnterKey({ choose, event, filtered, freeText, isOpen });
  },
  SelectField = function SelectField({
    ariaLabel = "Select",
    autoFocus = false,
    freeText = false,
    listboxLabel,
    onDeleteOption,
    options = [],
    onChange,
    placeholder = "Select…",
    renderOptionAction,
    value,
    wrapperClassName = "",
  }: SelectFieldProperties): JSX.Element {
    const selectedLabel = labelFor(options, value),
      [isOpen, setIsOpen] = useState(false),
      [input, setInput] = useState(selectedLabel),
      [filter, setFilter] = useState(""),
      [highlighted, setHighlighted] = useState(-1),
      containerReference = useRef<HTMLDivElement | null>(null),
      dropdownReference = useRef<HTMLDivElement | null>(null),
      inputReference = useRef<HTMLInputElement | null>(null),
      listboxId = useId(),
      optionId = (index: number): string => `${listboxId}-option-${index}`,
      filtered = matches(options, filter),
      displayValue = chooseLazy(
        freeText,
        () => String(value ?? ""),
        () => input,
      ),
      position: CSSProperties | undefined = useFloatingList(
        isOpen,
        containerReference,
        estimatedListHeight(filtered.length),
      );
    // A closed field always shows the current choice, however the value moved
    // (a URL restore, a parent reset, or the choice just made). A free-text
    // Field is driven by `value` directly, so there is nothing to restore.
    useSelectFieldSync({
      freeText,
      isOpen,
      selectedLabel,
      setFilter,
      setInput,
    });

    useDismissOnOutsideClick({
      containerRef: containerReference,
      dropdownRef: dropdownReference,
      isOpen,
      setOpen: setIsOpen,
    });

    {
      const closeList = function closeList(): void {
          setIsOpen(false);
        },
        openList = function openList(): void {
          // A free-text field has nothing to browse when the pool is empty.
          if (freeText && options.length === 0) {
            return;
          }
          setIsOpen(true);
          setFilter("");
          setHighlighted(
            options.findIndex(
              (option) => String(option.value) === String(value ?? ""),
            ),
          );
          requestAnimationFrame(() => {
            inputReference.current?.focus();
            if (!freeText) {
              inputReference.current?.select();
            }
          });
        },
        choose = function choose(option: SelectOption): void {
          onChange?.(option.value);
          if (!freeText) {
            setInput(option.label);
          }
          setIsOpen(false);
        },
        handleInputChange = function handleInputChange(
          event: LockedReactChangeEvent<LockedHTMLInputElement>,
        ): void {
          const next = event.target.value,
            nextMatches = matches(options, next);

          if (freeText) {
            applyFreeTextChange({
              next,
              nextMatches,
              onChange,
              setFilter,
              setHighlighted,
              setIsOpen,
            });
            return;
          }

          applyTypedChange({
            next,
            nextMatches,
            setFilter,
            setHighlighted,
            setInput,
            setIsOpen,
          });
        };

      {
        const navigation = useListboxNavigation({
            highlighted,
            homeEnd: true,
            isOpen,
            onEscape: (event) => {
              if (!freeText) {
                event.stopPropagation();
              }
              closeList();
            },
            onOpen: openList,
            onPick: (index) => {
              choose(filtered[index]);
            },
            onTab: closeList,
            optionCount: filtered.length,
            setHighlighted,
          }),
          resolvedClassName = fieldClassNameFor(wrapperClassName),
          resolvedAriaActivedescendant = activeDescendantFor(
            isOpen,
            highlighted,
            optionId,
          ),
          resolvedAriaControls = ariaControlsFor(isOpen, listboxId),
          resolvedPlaceholder = placeholderFor(selectedLabel, placeholder),
          handleKeyDown = function handleKeyDown(
            event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
          ): void {
            selectKeyDown({
              choose,
              event,
              filtered,
              freeText,
              highlighted,
              isOpen,
              navigation,
              onDeleteOption,
              openList,
              setHighlighted,
            });
          };

        return (
          <div
            className={`select-wrap${resolvedClassName}`}
            ref={containerReference}
          >
            <input
              aria-activedescendant={resolvedAriaActivedescendant}
              aria-autocomplete="list"
              aria-controls={resolvedAriaControls}
              aria-expanded={isOpen}
              aria-label={ariaLabel}
              autoComplete="off"
              autoFocus={autoFocus}
              className="select-input"
              onBlur={(
                event: LockedReactFocusEvent<LockedHTMLInputElement>,
              ) => {
                if (
                  event.relatedTarget instanceof Node &&
                  dropdownReference.current?.contains(event.relatedTarget) ===
                    true
                ) {
                  return;
                }
                closeList();
              }}
              onChange={handleInputChange}
              onClick={() => {
                if (!isOpen) {
                  openList();
                }
              }}
              onFocus={(
                event: LockedReactFocusEvent<LockedHTMLInputElement>,
              ) => {
                event.target.select();
              }}
              onKeyDown={handleKeyDown}
              placeholder={resolvedPlaceholder}
              ref={inputReference}
              role="combobox"
              spellCheck={false}
              value={displayValue}
            />
            <TagSuggestionsToggle
              extraClass="select-toggle"
              controlsId={listboxId}
              expanded={isOpen}
              label={`Show ${ariaLabel} options`}
              onClick={() => {
                if (isOpen) {
                  closeList();
                } else {
                  openList();
                }
              }}
            />
            {isOpen &&
              position &&
              createPortal(
                <div
                  aria-label={listboxLabel ?? `${ariaLabel} options`}
                  className="tags-filter-dropdown select-dropdown"
                  id={listboxId}
                  ref={dropdownReference}
                  role="listbox"
                  style={{ position: "fixed", ...position }}
                >
                  {filtered.map((option, index) => {
                    const returnValue = selectOptionRow({
                      choose,
                      filter,
                      highlighted,
                      index,
                      option,
                      optionId,
                      renderOptionAction,
                      scrollOptionIntoView: navigation.scrollOptionIntoView,
                      setHighlighted,
                      value,
                    });
                    return returnValue;
                  })}
                  {filtered.length === 0 && (
                    <div
                      className="muted"
                      style={{ fontSize: "0.82rem", padding: "6px 8px" }}
                    >
                      No matches.
                    </div>
                  )}
                </div>,
                document.body,
              )}
          </div>
        );
      }
    }
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { SelectOption };

export default SelectField;
