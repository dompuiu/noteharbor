import {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import type {
  ClipboardEvent as ReactClipboardEvent,
  CSSProperties,
  ForwardedRef,
  InputHTMLAttributes,
  KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { normalizeTag, splitTagInput, tagKey } from "../lib/tags";
import { useDismissOnOutsideClick } from "../lib/useDismissOnOutsideClick";
import { estimatedListHeight } from "../lib/floatingList";
import { DEFAULT_SUGGESTION_LIMIT } from "../lib/tagSuggestions";
import { useFloatingList } from "../lib/useFloatingList";
import { useListboxNavigation } from "../lib/useListboxNavigation";
import { ChipRemoveButton } from "./ChipRemoveButton";
import { TagSuggestionsToggle } from "./TagSuggestionsToggle";

let tagNavList = function tagNavList(
  filtered: string[],
  trimmed: string,
  showCreate: boolean,
): string[] {
  if (showCreate) {
    return [...filtered, `__create:${trimmed}`];
  }
  return filtered;
};

const rankTagSuggestions = function rankTagSuggestions(
    vocabulary: string[],
    selectedKeys: ReadonlySet<string>,
    query: string,
    limit = DEFAULT_SUGGESTION_LIMIT,
  ): string[] {
    const normalizedQuery = normalizeTag(query).toLowerCase(),
      pool = vocabulary
        .map(normalizeTag)
        .filter(Boolean)
        .filter((tag) => !selectedKeys.has(tag.toLowerCase())),
      starts: string[] = [],
      contains: string[] = [];
    let matching;
    if (normalizedQuery) {
      matching = pool.filter((tag) =>
        tag.toLowerCase().includes(normalizedQuery),
      );
    } else {
      matching = pool;
    }

    if (!normalizedQuery) {
      return matching.slice(0, limit);
    }
    for (const tag of matching) {
      let value;
      if (tag.toLowerCase().startsWith(normalizedQuery)) {
        value = starts;
      } else {
        value = contains;
      }
      value.push(tag);
    }
    starts.sort();
    contains.sort();
    return [...starts, ...contains].slice(0, limit);
  },
  HighlightMatch = function HighlightMatch({
    text,
    query,
  }: HighlightMatchProps) {
    const needle = normalizeTag(query);
    if (!needle) {
      return text;
    }
    {
      const index = text.toLowerCase().indexOf(needle.toLowerCase());
      if (index === -1) {
        return text;
      }
      return (
        <span>
          {text.slice(0, index)}
          <span style={{ background: "var(--accent-soft)", borderRadius: 3 }}>
            {text.slice(index, index + needle.length)}
          </span>
          {text.slice(index + needle.length)}
        </span>
      );
    }
  },
  TAG_SEARCH_DEBOUNCE_MS = 250,
  // Controlled tags field in the Table screen filter's visual language:
  // Chips + inline input in one box, portal dropdown anchored under it.
  // No data fetching inside — the parent owns `vocabulary` and can refilter
  // It from a server via `onSearch`.
  TagsField = forwardRef<TagsFieldHandle, TagsFieldProps>(function TagsField(
    {
      ariaLabel = "Tags",
      emptyText = "",
      inputProps,
      label,
      maxLength,
      maxSuggestions = DEFAULT_SUGGESTION_LIMIT,
      maxTags,
      onArrowDown,
      onChange,
      onCreate,
      onHeightChange,
      onSearch,
      placeholder = "Type a tag and press Enter",
      showClearAll = true,
      suggestionCounts,
      suggestionTotal,
      value = [],
      vocabulary = [],
    },
    forwardedRef: ForwardedRef<TagsFieldHandle>,
  ) {
    const [input, setInput] = useState(""),
      [isOpen, setIsOpen] = useState(false),
      [highlighted, setHighlighted] = useState(-1),
      [notice, setNotice] = useState<
        | {
            kind: "error" | "duplicate";
            text: string;
          }
        | undefined
      >(undefined),
      containerRef = useRef<HTMLDivElement | null>(null),
      dropdownRef = useRef<HTMLDivElement | null>(null),
      inputRef = useRef<HTMLInputElement | null>(null),
      autoId = useId(),
      inputId = inputProps?.id ?? autoId,
      dropdownId = `${inputId}-suggestions`;

    useLayoutEffect(() => {
      const element = containerRef.current;
      if (!element || !onHeightChange) {
        return;
      }
      onHeightChange(element.offsetHeight);
      {
        const observer = new ResizeObserver(() => {
          onHeightChange(element.offsetHeight);
        });
        observer.observe(element);
        return () => observer.disconnect();
      }
    }, [onHeightChange]);

    useEffect(() => {
      const timer = setTimeout(
        () => onSearch?.(normalizeTag(input)),
        TAG_SEARCH_DEBOUNCE_MS,
      );
      return () => clearTimeout(timer);
    }, [input, onSearch]);

    {
      const selectedKeys = useMemo(() => new Set(value.map(tagKey)), [value]);
      {
        const filtered = useMemo(
            () =>
              rankTagSuggestions(
                vocabulary,
                selectedKeys,
                input,
                maxSuggestions,
              ),
            [vocabulary, selectedKeys, input, maxSuggestions],
          ),
          trimmed = normalizeTag(input),
          vocabularyKeys = useMemo(
            () => new Set(vocabulary.map(tagKey)),
            [vocabulary],
          ),
          showCreate =
            Boolean(trimmed) &&
            !selectedKeys.has(trimmed.toLowerCase()) &&
            !vocabularyKeys.has(trimmed.toLowerCase()),
          navList = tagNavList(filtered, trimmed, showCreate),
          position: CSSProperties | undefined = useFloatingList(
            isOpen,
            containerRef,
            estimatedListHeight(navList.length),
          );

        useDismissOnOutsideClick(isOpen, containerRef, dropdownRef, setIsOpen);

        {
          const focusInput = () => {
            const active = document.activeElement;

            // The deferred focus returns from a click whose control may unmount.
            // If the click already moved focus elsewhere, leave it there instead of
            // Pulling it back into this field.
            if (
              !active ||
              active === document.body ||
              containerRef.current?.contains(active)
            ) {
              inputRef.current?.focus();
            }
          };

          let closeSuggestions = function closeSuggestions() {
              setIsOpen(false);
              setHighlighted(-1);
            },
            toggleSuggestions = function toggleSuggestions() {
              setIsOpen((current) => !current);
              setHighlighted(-1);
            },
            commitRaw = function commitRaw(raw: string) {
              const parts = splitTagInput(raw);
              if (parts.length === 0) {
                return;
              }
              {
                const fresh = [],
                  batchKeys = new Set();
                for (const part of parts) {
                  const key = part.toLowerCase();
                  if (maxLength != undefined && part.length > maxLength) {
                    setNotice({
                      kind: "error",
                      text: `"${part}" is ${part.length}/${maxLength} characters — too long.`,
                    });
                    continue;
                  }
                  if (selectedKeys.has(key) || batchKeys.has(key)) {
                    setNotice({
                      kind: "duplicate",
                      text: `"${part}" is already attached.`,
                    });
                    continue;
                  }
                  if (
                    maxTags != undefined &&
                    value.length + fresh.length >= maxTags
                  ) {
                    setNotice({
                      kind: "error",
                      text: `Limit reached — at most ${maxTags} tags. Remove one first.`,
                    });
                    break;
                  }
                  batchKeys.add(key);
                  fresh.push(part);
                }
                if (fresh.length === 0) {
                  return;
                }
                setNotice(undefined);
                onChange([...value, ...fresh]);
                {
                  const unknown = fresh.filter(
                    (tag) => !vocabularyKeys.has(tag.toLowerCase()),
                  );
                  if (unknown.length > 0) {
                    onCreate?.(unknown);
                  }
                }
              }
              setInput("");
              setHighlighted(-1);
              requestAnimationFrame(focusInput);
            },
            removeTag = function removeTag(tag: string) {
              onChange(value.filter((item) => tagKey(item) !== tagKey(tag)));
              requestAnimationFrame(focusInput);
            },
            pick = function pick(entry?: string) {
              if (entry?.startsWith("__create:")) {
                commitRaw(trimmed);
              } else {
                commitRaw(entry ?? input);
              }
              setIsOpen(false);
            };

          useImperativeHandle(forwardedRef, () => ({
            // Commit from outside (e.g. a suggestion cloud below the field)
            // Through the same dedupe/limit path as typing.
            add: (raw) => commitRaw(raw),
            focus: () => inputRef.current?.focus(),
            select: () => inputRef.current?.select(),
          }));

          {
            const navigation = useListboxNavigation({
              closedArrow: "openAndMove",
              highlighted,
              isOpen,
              onOpen: () => setIsOpen(true),
              onPick: (index) => pick(navList[index]),
              optionCount: navList.length,
              setHighlighted,
            });

            let handleKeyDown = function handleKeyDown(
                event: ReactKeyboardEvent<HTMLInputElement>,
              ) {
                if (event.key === "Backspace" && !input && value.length > 0) {
                  event.preventDefault();
                  removeTag(value.at(-1) ?? "");
                  return;
                }
                if (
                  event.key === "ArrowDown" &&
                  onArrowDown &&
                  (!isOpen || navList.length === 0)
                ) {
                  // Suggestion dropdown is closed (or has nothing to suggest): let the
                  // Parent move focus elsewhere (e.g. into table rows) instead of
                  // Opening the dropdown. While open with suggestions, ArrowDown keeps
                  // Navigating them (handled below).
                  onArrowDown(event);
                  return;
                }
                if (event.key === "Escape" && isOpen) {
                  // Escape dismisses the list first and must not reach the surface
                  // Around the field (the bulk Tag panel), or one key would close both.
                  closeSuggestions();
                  event.stopPropagation();
                  return;
                }
                if (
                  event.key === "Enter" &&
                  !isOpen &&
                  highlighted >= 0 &&
                  navList[highlighted]
                ) {
                  // A dismissed list can leave a highlight on the suggestion the user
                  // Walked to; Enter commits that, not the raw draft.
                  event.preventDefault();
                  pick(navList[highlighted]);
                  return;
                }
                if (navigation.handleKeyDown(event)) {
                  return;
                }
                if (event.key === "Enter" || event.key === ",") {
                  event.preventDefault();
                  pick();
                  return;
                }
                // Tab is intentionally not intercepted: it moves focus to the next
                // Element, and the blur handler below closes the dropdown.
              },
              handlePaste = function handlePaste(
                event: ReactClipboardEvent<HTMLInputElement>,
              ) {
                const text = event.clipboardData.getData("text");
                if (text.includes(",")) {
                  event.preventDefault();
                  commitRaw(input + text);
                  setIsOpen(false);
                }
              },
              content,
              content2,
              resolvedAriaControls,
              resolvedPlaceholder,
              content3,
              content5;

            if (label) {
              content = (
                <label
                  htmlFor={inputId}
                  style={{
                    display: "block",
                    fontWeight: 700,
                    marginBottom: 6,
                  }}
                >
                  {label}
                  {value.length > 0 &&
                    maxTags != undefined &&
                    ` · ${value.length}/${maxTags}`}
                </label>
              );
            } else {
              content = undefined;
            }

            if (value.length > 0) {
              content2 = value.map((tag) => (
                // Same chip as the table filter's, but the value is not an
                // In-place editor here: the drawn cross is the only control.
                <span className="tags-filter-chip table-filter-chip" key={tag}>
                  <span className="table-filter-chip-value">{tag}</span>
                  <ChipRemoveButton
                    label={`Remove ${tag}`}
                    onClick={() => removeTag(tag)}
                    title={`Remove ${tag}`}
                  />
                </span>
              ));
            } else {
              content2 = (
                <span className="muted" style={{ fontSize: "0.78rem" }}>
                  {emptyText}
                </span>
              );
            }

            if (isOpen) {
              resolvedAriaControls = dropdownId;
            } else {
              resolvedAriaControls = undefined;
            }

            if (value.length > 0) {
              resolvedPlaceholder = "";
            } else {
              resolvedPlaceholder = placeholder;
            }

            if (isOpen && position) {
              let content4;
              if (showCreate) {
                let resolvedClassName2, resolvedRef2;
                if (highlighted === filtered.length) {
                  resolvedClassName2 = " is-highlighted";
                } else {
                  resolvedClassName2 = "";
                }

                if (highlighted === filtered.length) {
                  resolvedRef2 = navigation.scrollOptionIntoView;
                } else {
                  resolvedRef2 = undefined;
                }
                content4 = (
                  <button
                    aria-selected={highlighted === filtered.length}
                    className={`tags-filter-option tags-filter-option--create${resolvedClassName2}`}
                    onClick={() => pick(`__create:${trimmed}`)}
                    onMouseEnter={() => setHighlighted(filtered.length)}
                    ref={resolvedRef2}
                    role="option"
                    type="button"
                  >
                    + Create “{trimmed}”
                  </button>
                );
              } else {
                content4 = undefined;
              }
              content3 = createPortal(
                <div
                  aria-label="Tag suggestions"
                  className="tags-filter-dropdown"
                  id={dropdownId}
                  ref={dropdownRef}
                  role="listbox"
                  style={position}
                >
                  {filtered.map((tag) => {
                    const index = navList.indexOf(tag),
                      count = suggestionCounts?.[tagKey(tag)] ?? 0;
                    let resolvedClassName, resolvedRef;
                    if (index === highlighted) {
                      resolvedClassName = " is-highlighted";
                    } else {
                      resolvedClassName = "";
                    }

                    if (index === highlighted) {
                      resolvedRef = navigation.scrollOptionIntoView;
                    } else {
                      resolvedRef = undefined;
                    }
                    return (
                      <button
                        aria-selected={index === highlighted}
                        className={`tags-filter-option${resolvedClassName}`}
                        key={tag}
                        onClick={() => pick(tag)}
                        onMouseEnter={() => setHighlighted(index)}
                        ref={resolvedRef}
                        role="option"
                        type="button"
                      >
                        <HighlightMatch text={tag} query={trimmed} />
                        {Boolean(count > 0 && suggestionTotal) && (
                          <span className="tags-filter-option-count">
                            {count}/{suggestionTotal}
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {content4}
                  {filtered.length === 0 && !showCreate && (
                    <div
                      className="muted"
                      style={{ fontSize: "0.82rem", padding: "6px 8px" }}
                    >
                      No matches.
                    </div>
                  )}
                </div>,
                document.body,
              );
            } else {
              content3 = undefined;
            }

            if (notice) {
              let resolvedClassName3;
              if (notice.kind === "duplicate") {
                resolvedClassName3 = "warning-text";
              } else {
                resolvedClassName3 = "error-text";
              }
              content5 = (
                <p
                  aria-live="polite"
                  className={resolvedClassName3}
                  style={{ fontSize: "0.82rem", margin: "4px 0 0" }}
                >
                  {notice.text}
                </p>
              );
            } else {
              content5 = undefined;
            }
            return (
              <div>
                {content}
                <div className="tags-filter-combobox" ref={containerRef}>
                  <div className="tags-filter-chips-scroll">
                    {content2}
                    {Boolean(value.length > 0 && showClearAll) && (
                      <button
                        aria-label="Clear all tags"
                        className="table-filter-clear-all"
                        onClick={() => {
                          onChange([]);
                          requestAnimationFrame(focusInput);
                        }}
                        title="Clear all tags"
                        type="button"
                      >
                        Clear all
                      </button>
                    )}
                    <input
                      {...inputProps}
                      id={inputId}
                      aria-controls={resolvedAriaControls}
                      aria-expanded={isOpen}
                      aria-label={label ?? ariaLabel}
                      autoComplete="off"
                      className="filter-input tags-filter-input"
                      onChange={(event) => {
                        setInput(event.target.value);
                        setIsOpen(true);
                        setHighlighted(-1);
                      }}
                      onDoubleClick={() => setIsOpen(true)}
                      onBlur={(event) => {
                        // Focus moving into the portaled dropdown (clicking a
                        // Suggestion) keeps it open; anything else closes it.
                        if (
                          dropdownRef.current?.contains(event.relatedTarget)
                        ) {
                          return;
                        }
                        closeSuggestions();
                      }}
                      onKeyDown={handleKeyDown}
                      onPaste={handlePaste}
                      placeholder={resolvedPlaceholder}
                      ref={inputRef}
                      role="combobox"
                      value={input}
                    />
                  </div>
                  <TagSuggestionsToggle
                    className="tags-filter-toggle"
                    controlsId={dropdownId}
                    expanded={isOpen}
                    onClick={() => {
                      toggleSuggestions();
                      focusInput();
                    }}
                  />
                </div>
                {content3}
                {content5}
              </div>
            );
          }
        }
      }
    }
  });
export { TagsField };

interface HighlightMatchProps {
  text: string;
  query: string;
}

interface TagsFieldHandle {
  focus: () => void;
  select: () => void;
  add: (raw: string) => void;
}

interface TagsFieldProps {
  ariaLabel?: string;
  emptyText?: string;
  inputProps?: InputHTMLAttributes<HTMLInputElement>;
  label?: string;
  maxLength?: number;
  maxSuggestions?: number;
  maxTags?: number;
  onArrowDown?: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
  onChange: (value: string[]) => void;
  onCreate?: (tags: string[]) => void;
  onHeightChange?: (height: number) => void;
  onSearch?: (query: string) => void;
  placeholder?: string;
  showClearAll?: boolean;
  suggestionCounts?: Record<string, number>;
  suggestionTotal?: number;
  value?: string[];
  vocabulary?: string[];
}

export { HighlightMatch, rankTagSuggestions };
