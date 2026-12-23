import { type CSSProperties, type JSX, useId, useRef, useState } from "react";
import SelectFieldDropdown from "./select-field-dropdown";
import TagSuggestionsToggle from "./tag-suggestions-toggle";
import chooseLazy from "../lib/choose-lazy";
import floatingListModule from "../lib/floating-list";
import listboxChromeModule from "../lib/listbox-chrome";
import selectFieldHelpersModule from "./select-field-helpers";
import selectFieldKeyboardModule from "./select-field-keyboard";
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

const { ariaControlsFor } = listboxChromeModule,
  { estimatedListHeight } = floatingListModule,
  {
    activeDescendantFor,
    applyFreeTextChange,
    applyTypedChange,
    fieldClassNameFor,
    labelFor,
    matches,
    placeholderFor,
    useSelectFieldSync,
  } = selectFieldHelpersModule,
  { selectKeyDown } = selectFieldKeyboardModule,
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
            {isOpen && position !== undefined && (
              <SelectFieldDropdown
                ariaLabel={ariaLabel}
                choose={choose}
                dropdownRef={dropdownReference}
                filter={filter}
                filtered={filtered}
                getPosition={() => position}
                highlighted={highlighted}
                listboxId={listboxId}
                listboxLabel={listboxLabel}
                optionId={optionId}
                renderOptionAction={renderOptionAction}
                scrollOptionIntoView={navigation.scrollOptionIntoView}
                setHighlighted={setHighlighted}
                value={value}
              />
            )}
          </div>
        );
      }
    }
  };

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { SelectOption };

export default SelectField;
