import { useId, useRef, useState } from "react";
import type {
  ChangeEvent,
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useDismissOnOutsideClick } from "../lib/useDismissOnOutsideClick";
import { estimatedListHeight } from "../lib/floatingList";
import { useFloatingList } from "../lib/useFloatingList";
import { useListboxNavigation } from "../lib/useListboxNavigation";
import { HighlightMatch } from "./TagsField";
import { TagSuggestionsToggle } from "./TagSuggestionsToggle";

// The Editor's one select: the same combobox the "Add a tag" field draws —
// One 36px box, hairline, surface, 10px radius, accent focus ring, accent
// Chevron and floating option list. By default it is a single-choice combobox,
// So typing filters a closed set. `freeText` turns it into a create-or-pick
// Field where the typed text is the value (and Enter submits the surrounding
// Form when nothing is highlighted); `renderOptionAction` adds a per-option
// Control such as the category pool's delete.
export interface SelectOption {
  value: string | number;
  label: string;
  ariaLabel?: string;
}

type SelectValue = string | number | null | undefined;

interface SelectFieldProps {
  ariaLabel?: string;
  autoFocus?: boolean;
  freeText?: boolean;
  listboxLabel?: string | null;
  onDeleteOption?: (option: SelectOption) => void;
  options?: SelectOption[];
  onChange?: (value: string | number) => void;
  placeholder?: string;
  renderOptionAction?: (option: SelectOption, index: number) => ReactNode;
  value?: SelectValue;
  wrapperClassName?: string;
}

let labelFor = function labelFor(options: SelectOption[], value: SelectValue) {
    const match = options.find(
      (option) => String(option.value) === String(value ?? ""),
    );
    return match?.label ?? "";
  },
  matches = function matches(options: SelectOption[], query: string) {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return options;
    }
    return options.filter((option) =>
      option.label.toLowerCase().includes(needle),
    );
  };

export const SelectField = function SelectField({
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
}: SelectFieldProps) {
  const selectedLabel = labelFor(options, value),
    [isOpen, setIsOpen] = useState(false),
    [input, setInput] = useState(selectedLabel),
    [filter, setFilter] = useState(""),
    [highlighted, setHighlighted] = useState(-1),
    containerRef = useRef<HTMLDivElement | null>(null),
    dropdownRef = useRef<HTMLDivElement | null>(null),
    inputRef = useRef<HTMLInputElement | null>(null),
    listboxId = useId(),
    optionId = (index: number) => `${listboxId}-option-${index}`,
    filtered = matches(options, filter),
    displayValue = freeText ? String(value ?? "") : input,
    position: CSSProperties | null = useFloatingList(
      isOpen,
      containerRef,
      estimatedListHeight(filtered.length),
    ),
    // A closed field always shows the current choice, however the value moved
    // (a URL restore, a parent reset, or the choice just made). A free-text
    // Field is driven by `value` directly, so there is nothing to restore.
    [fieldSyncKey, setFieldSyncKey] = useState({
      freeText,
      isOpen,
      selectedLabel,
    });
  if (
    fieldSyncKey.freeText !== freeText ||
    fieldSyncKey.isOpen !== isOpen ||
    fieldSyncKey.selectedLabel !== selectedLabel
  ) {
    setFieldSyncKey({ freeText, isOpen, selectedLabel });
    if (!freeText && !isOpen) {
      setInput(selectedLabel);
      setFilter("");
    }
  }

  useDismissOnOutsideClick(isOpen, containerRef, dropdownRef, setIsOpen);

  let closeList = function closeList() {
      setIsOpen(false);
    },
    openList = function openList() {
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
        inputRef.current?.focus();
        if (!freeText) {
          inputRef.current?.select();
        }
      });
    },
    choose = function choose(option: SelectOption) {
      onChange?.(option.value);
      if (!freeText) {
        setInput(option.label);
      }
      setIsOpen(false);
    },
    handleInputChange = function handleInputChange(
      event: ChangeEvent<HTMLInputElement>,
    ) {
      const next = event.target.value,
        nextMatches = matches(options, next);

      if (freeText) {
        onChange?.(next);
        setFilter(next);
        setHighlighted(-1);
        setIsOpen(nextMatches.length > 0);
        return;
      }

      setInput(next);
      setFilter(next);
      setIsOpen(true);
      setHighlighted(nextMatches.length > 0 ? 0 : -1);
    };

  {
    const navigation = useListboxNavigation({
      optionCount: filtered.length,
      highlighted,
      setHighlighted,
      isOpen,
      homeEnd: true,
      onOpen: openList,
      onPick: (index) => choose(filtered[index]),
      onEscape: (event) => {
        if (!freeText) {
          event.stopPropagation();
        }
        closeList();
      },
      onTab: closeList,
    });

    let handleKeyDown = function handleKeyDown(
      event: ReactKeyboardEvent<HTMLInputElement>,
    ) {
      if (!freeText && !isOpen && event.key === "Enter") {
        event.preventDefault();
        openList();
        return;
      }

      if (navigation.handleKeyDown(event)) {
        return;
      }

      if (event.key === "Delete" && freeText && isOpen && highlighted >= 0) {
        const target = filtered.at(highlighted);

        if (target && onDeleteOption) {
          event.preventDefault();
          setHighlighted(-1);
          onDeleteOption(target);
        }
        return;
      }

      if (event.key === "Enter") {
        if (isOpen && filtered.length === 1) {
          event.preventDefault();
          choose(filtered[0]);
          return;
        }

        if (!freeText) {
          event.preventDefault();
        }
        // A free-text field falls through so Enter submits the surrounding form
        // When no suggestion is highlighted.
      }
    };

    return (
      <div
        className={`select-wrap${wrapperClassName ? ` ${wrapperClassName}` : ""}`}
        ref={containerRef}
      >
        <input
          aria-activedescendant={
            isOpen && highlighted >= 0 ? optionId(highlighted) : undefined
          }
          aria-autocomplete="list"
          aria-controls={isOpen ? listboxId : undefined}
          aria-expanded={isOpen}
          aria-label={ariaLabel}
          autoComplete="off"
          autoFocus={autoFocus}
          className="select-input"
          onBlur={(event) => {
            if (
              event.relatedTarget instanceof Node &&
              dropdownRef.current?.contains(event.relatedTarget)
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
          onFocus={(event) => event.target.select()}
          onKeyDown={handleKeyDown}
          placeholder={selectedLabel ? undefined : placeholder}
          ref={inputRef}
          role="combobox"
          spellCheck={false}
          value={displayValue}
        />
        <TagSuggestionsToggle
          className="select-toggle"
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
        {isOpen && position
          ? createPortal(
              <div
                aria-label={listboxLabel ?? `${ariaLabel} options`}
                className="tags-filter-dropdown select-dropdown"
                id={listboxId}
                ref={dropdownRef}
                role="listbox"
                style={{ position: "fixed", ...position }}
              >
                {filtered.map((option, index) => {
                  const selected = String(option.value) === String(value ?? ""),
                    key = `${String(option.value)}-${index}`,
                    action = renderOptionAction?.(option, index),
                    row = (
                      <button
                        aria-label={option.ariaLabel ?? option.label}
                        aria-selected={selected}
                        className={`tags-filter-option${index === highlighted ? " is-highlighted" : ""}${selected ? " is-selected" : ""}`}
                        id={optionId(index)}
                        key={key}
                        onClick={() => choose(option)}
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setHighlighted(index)}
                        ref={
                          index === highlighted
                            ? navigation.scrollOptionIntoView
                            : undefined
                        }
                        role="option"
                        tabIndex={-1}
                        type="button"
                      >
                        <HighlightMatch text={option.label} query={filter} />
                      </button>
                    );

                  return action ? (
                    <div
                      className="select-option-row"
                      key={key}
                      role="presentation"
                    >
                      {row}
                      {action}
                    </div>
                  ) : (
                    row
                  );
                })}
                {filtered.length === 0 ? (
                  <div
                    className="muted"
                    style={{ padding: "6px 8px", fontSize: "0.82rem" }}
                  >
                    No matches.
                  </div>
                ) : null}
              </div>,
              document.body,
            )
          : null}
      </div>
    );
  }
};
