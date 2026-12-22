import {
  type CSSProperties,
  type Dispatch,
  type ForwardedRef,
  type InputHTMLAttributes,
  type ClipboardEvent as ReactClipboardEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
  type SetStateAction,
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import ChipRemoveButton from "./chip-remove-button";
import DEFAULT_SUGGESTION_LIMIT from "../lib/tag-suggestions";
import TagSuggestionsToggle from "./tag-suggestions-toggle";
import { createPortal } from "react-dom";
import floatingListModule from "../lib/floating-list";
import listboxChromeModule from "../lib/listbox-chrome";
import tagsModule from "../lib/tags";
import useDismissOnOutsideClick from "../lib/use-dismiss-on-outside-click";
import useFloatingList from "../lib/use-floating-list";
import useListboxNavigation from "../lib/use-listbox-navigation";

type TagPartAction = "accept" | "continue" | "stop";

interface TagsFieldNotice {
  kind: "duplicate" | "error";
  text: string;
}

interface TagPartOutcome {
  action: TagPartAction;
  notice?: TagsFieldNotice;
}

interface TagCollectContext {
  batchKeys: Set<string>;
  fresh: string[];
  maxLength: number | undefined;
  maxTags: number | undefined;
  selectedKeys: ReadonlySet<string>;
  setNotice: Dispatch<SetStateAction<TagsFieldNotice | undefined>>;
  valueLength: number;
}

interface TagCollectOptions {
  maxLength: number | undefined;
  maxTags: number | undefined;
  selectedKeys: ReadonlySet<string>;
  setNotice: Dispatch<SetStateAction<TagsFieldNotice | undefined>>;
  value: string[];
}

interface TagsFieldCoreOptions {
  inputId: string | undefined;
  onHeightChange: ((height: number) => void) | undefined;
  onSearch: ((query: string) => void) | undefined;
}

interface TagsFieldCoreState {
  containerRef: RefObject<HTMLDivElement | null>;
  dropdownId: string;
  dropdownRef: RefObject<HTMLDivElement | null>;
  highlighted: number;
  input: string;
  inputId: string;
  inputRef: RefObject<HTMLInputElement | null>;
  isOpen: boolean;
  notice: TagsFieldNotice | undefined;
  setHighlighted: Dispatch<SetStateAction<number>>;
  setInput: Dispatch<SetStateAction<string>>;
  setIsOpen: Dispatch<SetStateAction<boolean>>;
  setNotice: Dispatch<SetStateAction<TagsFieldNotice | undefined>>;
}

interface TagsFieldSuggestionsOptions {
  containerRef: RefObject<HTMLDivElement | null>;
  dropdownRef: RefObject<HTMLDivElement | null>;
  input: string;
  isOpen: boolean;
  maxSuggestions: number;
  setIsOpen: Dispatch<SetStateAction<boolean>>;
  value: string[];
  vocabulary: string[];
}

interface TagsFieldActionsOptions {
  containerRef: RefObject<HTMLDivElement | null>;
  forwardedRef: ForwardedRef<TagsFieldHandle>;
  input: string;
  inputRef: RefObject<HTMLInputElement | null>;
  maxLength: number | undefined;
  maxTags: number | undefined;
  onChange: (value: string[]) => void;
  onCreate: ((tags: string[]) => void) | undefined;
  selectedKeys: ReadonlySet<string>;
  setHighlighted: Dispatch<SetStateAction<number>>;
  setInput: Dispatch<SetStateAction<string>>;
  setIsOpen: Dispatch<SetStateAction<boolean>>;
  setNotice: Dispatch<SetStateAction<TagsFieldNotice | undefined>>;
  trimmed: string;
  value: string[];
  vocabularyKeys: ReadonlySet<string>;
}

interface TagsFieldKeyboardOptions {
  closeSuggestions: () => void;
  commitRaw: (raw: string) => void;
  highlighted: number;
  input: string;
  isOpen: boolean;
  navList: string[];
  onArrowDown:
    | ((event: ReactKeyboardEvent<HTMLInputElement>) => void)
    | undefined;
  pick: (entry?: string) => void;
  removeTag: (tag: string) => void;
  setHighlighted: Dispatch<SetStateAction<number>>;
  setIsOpen: Dispatch<SetStateAction<boolean>>;
  value: string[];
}

interface TagsFieldLabelProperties {
  inputId: string;
  label: string | undefined;
  maxTags: number | undefined;
  value: string[];
}

interface TagsFieldChipsProperties {
  emptyText: string;
  onRemove: (tag: string) => void;
  value: string[];
}

interface TagsFieldChipsScrollProperties {
  actions: ReturnType<typeof useTagsFieldActions>;
  ariaLabel: string | undefined;
  core: ReturnType<typeof useTagsFieldCore>;
  emptyText: string;
  inputProps: TagsFieldProperties["inputProps"];
  keyboard: ReturnType<typeof useTagsFieldKeyboard>;
  label: string | undefined;
  onChange: (value: string[]) => void;
  placeholder: string;
  showClearAll: boolean;
  value: string[];
}

interface TagsFieldNoticeProperties {
  notice: TagsFieldNotice | undefined;
}

interface TagsFilterCreateOptionProperties {
  filteredLength: number;
  highlighted: number;
  onHighlight: (index: number) => void;
  onPick: (entry?: string) => void;
  scrollOptionIntoView: (element: HTMLElement | null | undefined) => void;
  trimmed: string;
}

interface RankTagSuggestionsOptions {
  limit?: number;
  query: string;
  selectedKeys: ReadonlySet<string>;
  vocabulary: string[];
}

interface TagsFilterOptionProperties {
  count: number;
  highlighted: number;
  navList: string[];
  onHighlight: (index: number) => void;
  onPick: (entry?: string) => void;
  scrollOptionIntoView: (element: HTMLElement | null | undefined) => void;
  suggestionTotal: number | undefined;
  tag: string;
  trimmed: string;
}

interface TagsFilterDropdownProperties {
  dropdownId: string;
  dropdownRef: RefObject<HTMLDivElement | null>;
  filtered: string[];
  highlighted: number;
  navList: string[];
  onHighlight: (index: number) => void;
  onPick: (entry?: string) => void;
  position: CSSProperties | undefined;
  scrollOptionIntoView: (element: HTMLElement | null | undefined) => void;
  showCreate: boolean;
  suggestionCounts: Record<string, number> | undefined;
  suggestionTotal: number | undefined;
  trimmed: string;
}

const { ariaControlsFor, highlightedClassName, optionRefFor } =
    listboxChromeModule,
  { normalizeTag, splitTagInput, tagKey } = tagsModule,
  { estimatedListHeight } = floatingListModule,
  tagNavList = function tagNavList(
    filtered: string[],
    trimmed: string,
    isShowCreate: boolean,
  ): string[] {
    if (isShowCreate) {
      return [...filtered, `__create:${trimmed}`];
    }
    return filtered;
  },
  matchingTagSuggestions = function matchingTagSuggestions(
    pool: string[],
    normalizedQuery: string,
  ): string[] {
    if (!normalizedQuery) {
      return pool;
    }
    return pool.filter((tag) => tag.toLowerCase().includes(normalizedQuery));
  },
  sortTagSuggestions = function sortTagSuggestions(
    matching: string[],
    normalizedQuery: string,
    limit: number,
  ): string[] {
    if (!normalizedQuery) {
      return matching.slice(0, limit);
    }
    const starts: string[] = [],
      contains: string[] = [];
    for (const tag of matching) {
      if (tag.toLowerCase().startsWith(normalizedQuery)) {
        starts.push(tag);
      } else {
        contains.push(tag);
      }
    }
    starts.sort((left, right) => Number(left > right) - Number(left < right));
    contains.sort((left, right) => Number(left > right) - Number(left < right));
    return [...starts, ...contains].slice(0, limit);
  },
  acceptFreshPart = function acceptFreshPart(
    fresh: string[],
    batchKeys: Set<string>,
    part: string,
  ): void {
    batchKeys.add(part.toLowerCase());
    fresh.push(part);
  },
  tagPartOutcome = function tagPartOutcome(
    part: string,
    context: TagCollectContext,
  ): TagPartOutcome {
    const key = part.toLowerCase();
    if (context.maxLength != undefined && part.length > context.maxLength) {
      return {
        action: "continue",
        notice: {
          kind: "error",
          text: `"${part}" is ${part.length}/${context.maxLength} characters — too long.`,
        },
      };
    }
    if (context.selectedKeys.has(key) || context.batchKeys.has(key)) {
      return {
        action: "continue",
        notice: {
          kind: "duplicate",
          text: `"${part}" is already attached.`,
        },
      };
    }
    if (
      context.maxTags != undefined &&
      context.valueLength + context.fresh.length >= context.maxTags
    ) {
      return {
        action: "stop",
        notice: {
          kind: "error",
          text: `Limit reached — at most ${context.maxTags} tags. Remove one first.`,
        },
      };
    }
    return { action: "accept" };
  },
  processTagPart = function processTagPart(
    part: string,
    context: TagCollectContext,
  ): TagPartAction {
    const outcome = tagPartOutcome(part, context);
    if (outcome.notice) {
      context.setNotice(outcome.notice);
    }
    return outcome.action;
  },
  collectFreshTagParts = function collectFreshTagParts(
    parts: string[],
    options: TagCollectOptions,
  ): string[] {
    const fresh: string[] = [],
      batchKeys = new Set<string>(),
      context: TagCollectContext = {
        batchKeys,
        fresh,
        maxLength: options.maxLength,
        maxTags: options.maxTags,
        selectedKeys: options.selectedKeys,
        setNotice: options.setNotice,
        valueLength: options.value.length,
      };
    for (const part of parts) {
      const action = processTagPart(part, context);
      if (action === "continue") {
        continue;
      }
      if (action === "stop") {
        break;
      }
      acceptFreshPart(fresh, batchKeys, part);
    }
    return fresh;
  },
  placeholderFor = function placeholderFor(
    hasValue: boolean,
    placeholder: string,
  ): string {
    if (hasValue) {
      return "";
    }
    return placeholder;
  },
  useTagsFieldCore = function useTagsFieldCore({
    inputId: inputIdProperty,
    onHeightChange,
    onSearch,
  }: TagsFieldCoreOptions): TagsFieldCoreState {
    const [input, setInput] = useState(""),
      [isOpen, setIsOpen] = useState(false),
      [highlighted, setHighlighted] = useState(-1),
      [notice, setNotice] = useState<TagsFieldNotice | undefined>(),
      containerReference = useRef<HTMLDivElement | null>(null),
      dropdownReference = useRef<HTMLDivElement | null>(null),
      inputReference = useRef<HTMLInputElement | null>(null),
      autoId = useId(),
      inputId = inputIdProperty ?? autoId,
      dropdownId = `${inputId}-suggestions`;

    useLayoutEffect(() => {
      const element = containerReference.current;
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

    return {
      containerRef: containerReference,
      dropdownId,
      dropdownRef: dropdownReference,
      highlighted,
      input,
      inputId,
      inputRef: inputReference,
      isOpen,
      notice,
      setHighlighted,
      setInput,
      setIsOpen,
      setNotice,
    };
  },
  useTagsFieldSuggestions = function useTagsFieldSuggestions({
    containerRef,
    dropdownRef,
    input,
    isOpen,
    maxSuggestions,
    setIsOpen,
    value,
    vocabulary,
  }: TagsFieldSuggestionsOptions) {
    const selectedKeys = new Set(value.map((tag) => tagKey(tag)));
    {
      const filtered = rankTagSuggestions({
          limit: maxSuggestions,
          query: input,
          selectedKeys,
          vocabulary,
        }),
        trimmed = normalizeTag(input),
        vocabularyKeys = new Set(vocabulary.map((tag) => tagKey(tag))),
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

      useDismissOnOutsideClick({
        containerRef,
        dropdownRef,
        isOpen,
        setOpen: setIsOpen,
      });

      return {
        filtered,
        navList,
        position,
        selectedKeys,
        showCreate,
        trimmed,
        vocabularyKeys,
      };
    }
  },
  useTagsFieldActions = function useTagsFieldActions({
    containerRef,
    forwardedRef,
    input,
    inputRef,
    maxLength,
    maxTags,
    onChange,
    onCreate,
    selectedKeys,
    setHighlighted,
    setInput,
    setIsOpen,
    setNotice,
    trimmed,
    value,
    vocabularyKeys,
  }: TagsFieldActionsOptions) {
    const focusInput = function focusInput() {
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
      },
      applyFreshTags = function applyFreshTags(fresh: string[]) {
        setNotice(undefined);
        onChange([...value, ...fresh]);
        const unknown = fresh.filter(
          (tag) => !vocabularyKeys.has(tag.toLowerCase()),
        );
        if (unknown.length > 0) {
          onCreate?.(unknown);
        }
      },
      resetTagInput = function resetTagInput() {
        setInput("");
        setHighlighted(-1);
        requestAnimationFrame(focusInput);
      },
      closeSuggestions = function closeSuggestions() {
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
          const fresh = collectFreshTagParts(parts, {
            maxLength,
            maxTags,
            selectedKeys,
            setNotice,
            value,
          });
          if (fresh.length === 0) {
            return;
          }
          applyFreshTags(fresh);
          resetTagInput();
        }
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

    useImperativeHandle(forwardedRef, () => {
      const returnValue: TagsFieldHandle = {
        // Commit from outside (e.g. a suggestion cloud below the field)
        // Through the same dedupe/limit path as typing.
        add: (raw) => commitRaw(raw),
        focus: () => inputRef.current?.focus(),
        select: () => inputRef.current?.select(),
      };
      return returnValue;
    });

    return {
      closeSuggestions,
      commitRaw,
      focusInput,
      pick,
      removeTag,
      toggleSuggestions,
    };
  },
  useTagsFieldKeyboard = function useTagsFieldKeyboard({
    closeSuggestions,
    commitRaw,
    highlighted,
    input,
    isOpen,
    navList,
    onArrowDown,
    pick,
    removeTag,
    setHighlighted,
    setIsOpen,
    value,
  }: TagsFieldKeyboardOptions) {
    const navigation = useListboxNavigation({
        closedArrow: "openAndMove",
        highlighted,
        isOpen,
        onOpen: () => setIsOpen(true),
        onPick: (index) => pick(navList[index]),
        optionCount: navList.length,
        setHighlighted,
      }),
      doesHandleBackspaceKey = function doesHandleBackspaceKey(
        event: ReactKeyboardEvent<HTMLInputElement>,
      ): boolean {
        if (event.key !== "Backspace" || input || value.length === 0) {
          return false;
        }
        event.preventDefault();
        removeTag(value.at(-1) ?? "");
        return true;
      },
      doesHandleArrowDownKey = function doesHandleArrowDownKey(
        event: ReactKeyboardEvent<HTMLInputElement>,
      ): boolean {
        if (
          event.key !== "ArrowDown" ||
          !onArrowDown ||
          (isOpen && navList.length > 0)
        ) {
          return false;
        }
        // Suggestion dropdown is closed (or has nothing to suggest): let the
        // Parent move focus elsewhere (e.g. into table rows) instead of
        // Opening the dropdown. While open with suggestions, ArrowDown keeps
        // Navigating them (handled below).
        onArrowDown(event);
        return true;
      },
      doesHandleEscapeKey = function doesHandleEscapeKey(
        event: ReactKeyboardEvent<HTMLInputElement>,
      ): boolean {
        if (event.key !== "Escape" || !isOpen) {
          return false;
        }
        // Escape dismisses the list first and must not reach the surface
        // Around the field (the bulk Tag panel), or one key would close both.
        closeSuggestions();
        event.stopPropagation();
        return true;
      },
      doesHandleDismissedEnterKey = function doesHandleDismissedEnterKey(
        event: ReactKeyboardEvent<HTMLInputElement>,
      ): boolean {
        const highlightedSuggestion = navList[highlighted];
        if (
          event.key !== "Enter" ||
          isOpen ||
          highlighted < 0 ||
          !highlightedSuggestion
        ) {
          return false;
        }
        // A dismissed list can leave a highlight on the suggestion the user
        // Walked to; Enter commits that, not the raw draft.
        event.preventDefault();
        pick(highlightedSuggestion);
        return true;
      },
      doesHandleCommitKey = function doesHandleCommitKey(
        event: ReactKeyboardEvent<HTMLInputElement>,
      ): boolean {
        if (event.key !== "Enter" && event.key !== ",") {
          return false;
        }
        event.preventDefault();
        pick();
        return true;
      },
      doesHandleTagsEditKey = function doesHandleTagsEditKey(
        event: ReactKeyboardEvent<HTMLInputElement>,
      ): boolean {
        return (
          doesHandleBackspaceKey(event) ||
          doesHandleArrowDownKey(event) ||
          doesHandleEscapeKey(event) ||
          doesHandleDismissedEnterKey(event)
        );
      },
      handleKeyDown = function handleKeyDown(
        event: ReactKeyboardEvent<HTMLInputElement>,
      ) {
        if (
          doesHandleTagsEditKey(event) ||
          navigation.handleKeyDown(event) ||
          doesHandleCommitKey(event)
        ) {
          return;
        }
        // Tab is intentionally not intercepted: it moves focus to the next
        // Element, and the blur handler below closes the dropdown.
      },
      handlePaste = function handlePaste(
        event: ReactClipboardEvent<HTMLInputElement>,
      ) {
        const text = event.clipboardData.getData("text");
        if (!text.includes(",")) {
          return;
        }

        event.preventDefault();
        commitRaw(input + text);
        setIsOpen(false);
      };

    return { handleKeyDown, handlePaste, navigation };
  },
  TagsFieldLabel = function TagsFieldLabel({
    inputId,
    label,
    maxTags,
    value,
  }: TagsFieldLabelProperties) {
    if (!label) {
      return;
    }
    return (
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
  },
  chipsContent = function chipsContent({
    emptyText,
    onRemove,
    value,
  }: TagsFieldChipsProperties) {
    if (value.length > 0) {
      return value.map((tag) => {
        const returnValue = (
          // Same chip as the table filter's, but the value is not an
          // In-place editor here: the drawn cross is the only control.
          <span className="tags-filter-chip table-filter-chip" key={tag}>
            <span className="table-filter-chip-value">{tag}</span>
            <ChipRemoveButton
              label={`Remove ${tag}`}
              onClick={() => onRemove(tag)}
              title={`Remove ${tag}`}
            />
          </span>
        );
        return returnValue;
      });
    }
    return (
      <span className="muted" style={{ fontSize: "0.78rem" }}>
        {emptyText}
      </span>
    );
  },
  TagsFieldNoticeView = function TagsFieldNoticeView({
    notice,
  }: TagsFieldNoticeProperties) {
    if (!notice) {
      return;
    }
    let resolvedClassName;
    if (notice.kind === "duplicate") {
      resolvedClassName = "warning-text";
    } else {
      resolvedClassName = "error-text";
    }
    return (
      <p
        aria-live="polite"
        className={resolvedClassName}
        style={{ fontSize: "0.82rem", margin: "4px 0 0" }}
      >
        {notice.text}
      </p>
    );
  },
  TagsFilterCreateOption = function TagsFilterCreateOption({
    filteredLength,
    highlighted,
    onHighlight,
    onPick,
    scrollOptionIntoView,
    trimmed,
  }: TagsFilterCreateOptionProperties) {
    const isHighlighted = highlighted === filteredLength;
    return (
      <button
        aria-selected={isHighlighted}
        className={`tags-filter-option tags-filter-option--create${highlightedClassName(isHighlighted)}`}
        onClick={() => onPick(`__create:${trimmed}`)}
        onMouseEnter={() => onHighlight(filteredLength)}
        ref={optionRefFor(isHighlighted, scrollOptionIntoView)}
        role="option"
        type="button"
      >
        + Create “{trimmed}”
      </button>
    );
  },
  TagsFilterOption = function TagsFilterOption({
    count,
    highlighted,
    navList,
    onHighlight,
    onPick,
    scrollOptionIntoView,
    suggestionTotal,
    tag,
    trimmed,
  }: TagsFilterOptionProperties) {
    const index = navList.indexOf(tag),
      isHighlighted = index === highlighted;
    return (
      <button
        aria-selected={isHighlighted}
        className={`tags-filter-option${highlightedClassName(isHighlighted)}`}
        onClick={() => onPick(tag)}
        onMouseEnter={() => onHighlight(index)}
        ref={optionRefFor(isHighlighted, scrollOptionIntoView)}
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
  },
  TagsFilterDropdown = function TagsFilterDropdown({
    dropdownId,
    dropdownRef,
    filtered,
    highlighted,
    navList,
    onHighlight,
    onPick,
    position,
    scrollOptionIntoView,
    showCreate,
    suggestionCounts,
    suggestionTotal,
    trimmed,
  }: TagsFilterDropdownProperties) {
    return createPortal(
      <div
        aria-label="Tag suggestions"
        className="tags-filter-dropdown"
        id={dropdownId}
        ref={dropdownRef}
        role="listbox"
        style={position}
      >
        {filtered.map((tag) => {
          const returnValue = (
            <TagsFilterOption
              count={suggestionCounts?.[tagKey(tag)] ?? 0}
              highlighted={highlighted}
              key={tag}
              navList={navList}
              onHighlight={onHighlight}
              onPick={onPick}
              scrollOptionIntoView={scrollOptionIntoView}
              suggestionTotal={suggestionTotal}
              tag={tag}
              trimmed={trimmed}
            />
          );
          return returnValue;
        })}
        {Boolean(showCreate) && (
          <TagsFilterCreateOption
            filteredLength={filtered.length}
            highlighted={highlighted}
            onHighlight={onHighlight}
            onPick={onPick}
            scrollOptionIntoView={scrollOptionIntoView}
            trimmed={trimmed}
          />
        )}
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
  },
  rankTagSuggestions = function rankTagSuggestions({
    limit = DEFAULT_SUGGESTION_LIMIT,
    query,
    selectedKeys,
    vocabulary,
  }: RankTagSuggestionsOptions): string[] {
    const normalizedQuery = normalizeTag(query).toLowerCase(),
      pool = vocabulary
        .map((tag) => normalizeTag(tag))
        .filter(Boolean)
        .filter((tag) => !selectedKeys.has(tag.toLowerCase())),
      matching = matchingTagSuggestions(pool, normalizedQuery);
    return sortTagSuggestions(matching, normalizedQuery, limit);
  },
  HighlightMatch = function HighlightMatch({
    text,
    query,
  }: HighlightMatchProperties) {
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
  TagsFieldChipsScroll = function TagsFieldChipsScroll({
    actions,
    ariaLabel,
    core,
    emptyText,
    inputProps,
    keyboard,
    label,
    onChange,
    placeholder,
    showClearAll,
    value,
  }: TagsFieldChipsScrollProperties) {
    return (
      <div className="tags-filter-chips-scroll">
        {chipsContent({
          emptyText,
          onRemove: actions.removeTag,
          value,
        })}
        {Boolean(value.length > 0 && showClearAll) && (
          <button
            aria-label="Clear all tags"
            className="table-filter-clear-all"
            onClick={() => {
              onChange([]);
              requestAnimationFrame(actions.focusInput);
            }}
            title="Clear all tags"
            type="button"
          >
            Clear all
          </button>
        )}
        <input
          {...inputProps}
          aria-controls={ariaControlsFor(core.isOpen, core.dropdownId)}
          aria-expanded={core.isOpen}
          aria-label={label ?? ariaLabel}
          autoComplete="off"
          className="filter-input tags-filter-input"
          id={core.inputId}
          onChange={(event) => {
            core.setInput(event.target.value);
            core.setIsOpen(true);
            core.setHighlighted(-1);
          }}
          onBlur={(event) => {
            // Focus moving into the portaled dropdown (clicking a
            // Suggestion) keeps it open; anything else closes it.
            if (core.dropdownRef.current?.contains(event.relatedTarget)) {
              return;
            }
            actions.closeSuggestions();
          }}
          onDoubleClick={() => core.setIsOpen(true)}
          onKeyDown={keyboard.handleKeyDown}
          onPaste={keyboard.handlePaste}
          placeholder={placeholderFor(value.length > 0, placeholder)}
          ref={core.inputRef}
          role="combobox"
          value={core.input}
        />
      </div>
    );
  },
  // Controlled tags field in the Table screen filter's visual language:
  // Chips + inline input in one box, portal dropdown anchored under it.
  // No data fetching inside — the parent owns `vocabulary` and can refilter
  // It from a server via `onSearch`.
  TagsField = forwardRef<TagsFieldHandle, TagsFieldProperties>(
    function TagsField(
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
      forwardedReference: ForwardedRef<TagsFieldHandle>,
    ) {
      const core = useTagsFieldCore({
          inputId: inputProps?.id,
          onHeightChange,
          onSearch,
        }),
        suggestions = useTagsFieldSuggestions({
          containerRef: core.containerRef,
          dropdownRef: core.dropdownRef,
          input: core.input,
          isOpen: core.isOpen,
          maxSuggestions,
          setIsOpen: core.setIsOpen,
          value,
          vocabulary,
        }),
        actions = useTagsFieldActions({
          containerRef: core.containerRef,
          forwardedRef: forwardedReference,
          input: core.input,
          inputRef: core.inputRef,
          maxLength,
          maxTags,
          onChange,
          onCreate,
          selectedKeys: suggestions.selectedKeys,
          setHighlighted: core.setHighlighted,
          setInput: core.setInput,
          setIsOpen: core.setIsOpen,
          setNotice: core.setNotice,
          trimmed: suggestions.trimmed,
          value,
          vocabularyKeys: suggestions.vocabularyKeys,
        }),
        keyboard = useTagsFieldKeyboard({
          closeSuggestions: actions.closeSuggestions,
          commitRaw: actions.commitRaw,
          highlighted: core.highlighted,
          input: core.input,
          isOpen: core.isOpen,
          navList: suggestions.navList,
          onArrowDown,
          pick: actions.pick,
          removeTag: actions.removeTag,
          setHighlighted: core.setHighlighted,
          setIsOpen: core.setIsOpen,
          value,
        });

      return (
        <div>
          <TagsFieldLabel
            inputId={core.inputId}
            label={label}
            maxTags={maxTags}
            value={value}
          />
          <div className="tags-filter-combobox" ref={core.containerRef}>
            <TagsFieldChipsScroll
              actions={actions}
              ariaLabel={ariaLabel}
              core={core}
              emptyText={emptyText}
              inputProps={inputProps}
              keyboard={keyboard}
              label={label}
              onChange={onChange}
              placeholder={placeholder}
              showClearAll={showClearAll}
              value={value}
            />
            <TagSuggestionsToggle
              extraClass="tags-filter-toggle"
              controlsId={core.dropdownId}
              expanded={core.isOpen}
              onClick={() => {
                actions.toggleSuggestions();
                actions.focusInput();
              }}
            />
          </div>
          {Boolean(core.isOpen && suggestions.position) && (
            <TagsFilterDropdown
              dropdownId={core.dropdownId}
              dropdownRef={core.dropdownRef}
              filtered={suggestions.filtered}
              highlighted={core.highlighted}
              navList={suggestions.navList}
              onHighlight={core.setHighlighted}
              onPick={actions.pick}
              position={suggestions.position}
              scrollOptionIntoView={keyboard.navigation.scrollOptionIntoView}
              showCreate={suggestions.showCreate}
              suggestionCounts={suggestionCounts}
              suggestionTotal={suggestionTotal}
              trimmed={suggestions.trimmed}
            />
          )}
          <TagsFieldNoticeView notice={core.notice} />
        </div>
      );
    },
  ),
  tagsFieldModule = {
    HighlightMatch,
    TagsField,
    rankTagSuggestions,
  };

interface HighlightMatchProperties {
  text: string;
  query: string;
}

interface TagsFieldHandle {
  focus: () => void;
  select: () => void;
  add: (raw: string) => void;
}

interface TagsFieldProperties {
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

export default tagsFieldModule;
