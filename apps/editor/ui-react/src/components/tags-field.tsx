import {
  type CSSProperties,
  type Dispatch,
  type JSX,
  type ReactPortal,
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

interface TagsClipboardEvent {
  readonly clipboardData: { readonly getData: (format: string) => string };
  readonly preventDefault: () => void;
}

interface TagsFieldInputProperties {
  readonly id?: string;
}

interface TagsFieldNotice {
  readonly kind: "duplicate" | "error";
  readonly text: string;
}

interface TagPartOutcome {
  readonly action: TagPartAction;
  readonly notice?: TagsFieldNotice;
}

interface TagCollectContext {
  readonly batchKeys: Readonly<Set<string>>;
  readonly fresh: readonly string[];
  readonly maxLength: number | undefined;
  readonly maxTags: number | undefined;
  readonly selectedKeys: Readonly<ReadonlySet<string>>;
  readonly setNotice: Dispatch<SetStateAction<TagsFieldNotice | undefined>>;
  readonly valueLength: number;
}

interface TagCollectOptions {
  readonly maxLength: number | undefined;
  readonly maxTags: number | undefined;
  readonly selectedKeys: Readonly<ReadonlySet<string>>;
  readonly setNotice: Dispatch<SetStateAction<TagsFieldNotice | undefined>>;
  readonly value: readonly string[];
}

interface TagsFieldCoreOptions {
  readonly inputId: string | undefined;
  readonly onHeightChange: ((height: number) => void) | undefined;
  readonly onSearch: ((query: string) => void) | undefined;
}

interface TagsFieldCoreState {
  readonly containerRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly dropdownId: string;
  readonly dropdownRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly highlighted: number;
  readonly input: string;
  readonly inputId: string;
  readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly isOpen: boolean;
  readonly notice: TagsFieldNotice | undefined;
  readonly setHighlighted: Dispatch<SetStateAction<number>>;
  readonly setInput: Dispatch<SetStateAction<string>>;
  readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
  readonly setNotice: Dispatch<SetStateAction<TagsFieldNotice | undefined>>;
}

interface TagsFieldSuggestionsOptions {
  readonly containerRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly dropdownRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly input: string;
  readonly isOpen: boolean;
  readonly maxSuggestions: number;
  readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
  readonly value: readonly string[];
  readonly vocabulary: readonly string[];
}

interface TagsFieldActionsOptions {
  readonly containerRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly forwardedRef: LockedForwardedReference<TagsFieldHandle>;
  readonly input: string;
  readonly inputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly maxLength: number | undefined;
  readonly maxTags: number | undefined;
  readonly onChange: (value: readonly string[]) => void;
  readonly onCreate: ((tags: readonly string[]) => void) | undefined;
  readonly selectedKeys: Readonly<ReadonlySet<string>>;
  readonly setHighlighted: Dispatch<SetStateAction<number>>;
  readonly setInput: Dispatch<SetStateAction<string>>;
  readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
  readonly setNotice: Dispatch<SetStateAction<TagsFieldNotice | undefined>>;
  readonly trimmed: string;
  readonly value: readonly string[];
  readonly vocabularyKeys: Readonly<ReadonlySet<string>>;
}

interface TagsFieldKeyboardOptions {
  readonly closeSuggestions: () => void;
  readonly commitRaw: (raw: string) => void;
  readonly highlighted: number;
  readonly input: string;
  readonly isOpen: boolean;
  readonly navList: readonly string[];
  readonly onArrowDown:
    | ((event: LockedReactKeyboardEvent<LockedHTMLInputElement>) => void)
    | undefined;
  readonly pick: (entry?: string) => void;
  readonly removeTag: (tag: string) => void;
  readonly setHighlighted: Dispatch<SetStateAction<number>>;
  readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
  readonly value: readonly string[];
}

interface TagsFieldLabelProperties {
  readonly inputId: string;
  readonly label: string | undefined;
  readonly maxTags: number | undefined;
  readonly value: readonly string[];
}

interface TagsFieldChipsProperties {
  readonly emptyText: string;
  readonly onRemove: (tag: string) => void;
  readonly value: readonly string[];
}

interface TagsFieldChipsScrollProperties {
  readonly actions: ReturnType<typeof useTagsFieldActions>;
  readonly ariaLabel: string | undefined;
  readonly core: ReturnType<typeof useTagsFieldCore>;
  readonly emptyText: string;
  readonly inputProps: TagsFieldInputProperties | undefined;
  readonly keyboard: ReturnType<typeof useTagsFieldKeyboard>;
  readonly label: string | undefined;
  readonly onChange: (value: readonly string[]) => void;
  readonly placeholder: string;
  readonly showClearAll: boolean;
  readonly value: readonly string[];
}

interface TagsFieldNoticeProperties {
  readonly notice: TagsFieldNotice | undefined;
}

interface TagsFilterCreateOptionProperties {
  readonly filteredLength: number;
  readonly highlighted: number;
  readonly onHighlight: (index: number) => void;
  readonly onPick: (entry?: string) => void;
  readonly scrollOptionIntoView: (
    element: LockedHTMLElement | null | undefined,
  ) => void;
  readonly trimmed: string;
}

interface RankTagSuggestionsOptions {
  readonly limit?: number;
  readonly query: string;
  readonly selectedKeys: Readonly<ReadonlySet<string>>;
  readonly vocabulary: readonly string[];
}

interface TagsFilterOptionProperties {
  readonly count: number;
  readonly highlighted: number;
  readonly navList: readonly string[];
  readonly onHighlight: (index: number) => void;
  readonly onPick: (entry?: string) => void;
  readonly scrollOptionIntoView: (
    element: LockedHTMLElement | null | undefined,
  ) => void;
  readonly suggestionTotal: number | undefined;
  readonly tag: string;
  readonly trimmed: string;
}

interface TagsFilterDropdownProperties {
  readonly dropdownId: string;
  readonly dropdownRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly filtered: readonly string[];
  readonly highlighted: number;
  readonly navList: readonly string[];
  readonly onHighlight: (index: number) => void;
  readonly onPick: (entry?: string) => void;
  readonly getPosition: () => CSSProperties | undefined;
  readonly scrollOptionIntoView: (
    element: LockedHTMLElement | null | undefined,
  ) => void;
  readonly showCreate: boolean;
  readonly suggestionCounts: Readonly<Record<string, number>> | undefined;
  readonly suggestionTotal: number | undefined;
  readonly trimmed: string;
}

const { ariaControlsFor, highlightedClassName, optionRefFor } =
    listboxChromeModule,
  { normalizeTag, splitTagInput, tagKey } = tagsModule,
  { estimatedListHeight } = floatingListModule,
  TAG_SEARCH_DEBOUNCE_MS = 250,
  tagNavList = function tagNavList(
    filtered: readonly string[],
    trimmed: string,
    isShowCreate: boolean,
  ): readonly string[] {
    if (isShowCreate) {
      return [...filtered, `__create:${trimmed}`];
    }
    return filtered;
  },
  matchingTagSuggestions = function matchingTagSuggestions(
    pool: readonly string[],
    normalizedQuery: string,
  ): readonly string[] {
    if (!normalizedQuery) {
      return pool;
    }
    return pool.filter((tag) => tag.toLowerCase().includes(normalizedQuery));
  },
  sortTagSuggestions = function sortTagSuggestions(
    matching: readonly string[],
    normalizedQuery: string,
    limit: number,
  ): readonly string[] {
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
  rankTagSuggestions = function rankTagSuggestions({
    limit = DEFAULT_SUGGESTION_LIMIT,
    query,
    selectedKeys,
    vocabulary,
  }: RankTagSuggestionsOptions): readonly string[] {
    const normalizedQuery = normalizeTag(query).toLowerCase(),
      pool = vocabulary
        .map((tag) => normalizeTag(tag))
        .filter(Boolean)
        .filter((tag) => !selectedKeys.has(tag.toLowerCase())),
      matching = matchingTagSuggestions(pool, normalizedQuery);
    return sortTagSuggestions(matching, normalizedQuery, limit);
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
    parts: readonly string[],
    options: TagCollectOptions,
  ): readonly string[] {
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
      },
      shouldAcceptPart = function shouldAcceptPart(part: string): boolean {
        const action = processTagPart(part, context);
        if (action === "stop") {
          return false;
        }
        if (action === "accept") {
          batchKeys.add(part.toLowerCase());
          fresh.push(part);
        }
        return true;
      };
    for (const part of parts) {
      if (!shouldAcceptPart(part)) {
        break;
      }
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

    useLayoutEffect((): (() => void) | undefined => {
      const element = containerReference.current;
      if (!element || !onHeightChange) {
        return undefined;
      }
      onHeightChange(element.offsetHeight);
      {
        const observer = new ResizeObserver(() => {
          onHeightChange(element.offsetHeight);
        });
        observer.observe(element);
        return (): void => {
          observer.disconnect();
        };
      }
    }, [onHeightChange]);

    useEffect(() => {
      const timer = setTimeout(
        () => onSearch?.(normalizeTag(input)),
        TAG_SEARCH_DEBOUNCE_MS,
      );
      return (): void => {
        clearTimeout(timer);
      };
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
  }: TagsFieldSuggestionsOptions): {
    readonly filtered: readonly string[];
    readonly navList: readonly string[];
    readonly position: CSSProperties | undefined;
    readonly selectedKeys: Set<string>;
    readonly showCreate: boolean;
    readonly trimmed: string;
    readonly vocabularyKeys: Set<string>;
  } {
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
  }: TagsFieldActionsOptions): {
    readonly closeSuggestions: () => void;
    readonly commitRaw: (raw: string) => void;
    readonly focusInput: () => void;
    readonly pick: (entry?: string) => void;
    readonly removeTag: (tag: string) => void;
    readonly toggleSuggestions: () => void;
  } {
    const focusInput = function focusInput(): void {
        const active = document.activeElement;

        // The deferred focus returns from a click whose control may unmount.
        // If the click already moved focus elsewhere, leave it there instead of
        // Pulling it back into this field.
        if (
          !active ||
          active === document.body ||
          containerRef.current?.contains(active) === true
        ) {
          inputRef.current?.focus();
        }
      },
      applyFreshTags = function applyFreshTags(fresh: readonly string[]): void {
        setNotice(undefined);
        onChange([...value, ...fresh]);
        const unknown = fresh.filter(
          (tag) => !vocabularyKeys.has(tag.toLowerCase()),
        );
        if (unknown.length > 0) {
          onCreate?.(unknown);
        }
      },
      resetTagInput = function resetTagInput(): void {
        setInput("");
        setHighlighted(-1);
        requestAnimationFrame(focusInput);
      },
      closeSuggestions = function closeSuggestions(): void {
        setIsOpen(false);
        setHighlighted(-1);
      },
      toggleSuggestions = function toggleSuggestions(): void {
        setIsOpen((current) => !current);
        setHighlighted(-1);
      },
      commitRaw = function commitRaw(raw: string): void {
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
      removeTag = function removeTag(tag: string): void {
        onChange(value.filter((item) => tagKey(item) !== tagKey(tag)));
        requestAnimationFrame(focusInput);
      },
      pick = function pick(entry?: string): void {
        if (entry?.startsWith("__create:") === true) {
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
        add: (raw) => {
          commitRaw(raw);
        },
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
  }: TagsFieldKeyboardOptions): {
    readonly handleKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ) => void;
    readonly handlePaste: (event: TagsClipboardEvent) => void;
    readonly navigation: {
      readonly handleKeyDown: (
        event: LockedReactKeyboardEvent<LockedHTMLElement>,
      ) => boolean;
      readonly scrollOptionIntoView: (
        element?: LockedHTMLElement | null,
      ) => void;
    };
  } {
    const navigation = useListboxNavigation({
        closedArrow: "openAndMove",
        highlighted,
        isOpen,
        onOpen: () => {
          setIsOpen(true);
        },
        onPick: (index) => {
          pick(navList[index]);
        },
        optionCount: navList.length,
        setHighlighted,
      }),
      doesHandleBackspaceKey = function doesHandleBackspaceKey(
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      ): boolean {
        if (event.key !== "Backspace" || input || value.length === 0) {
          return false;
        }
        event.preventDefault();
        removeTag(value.at(-1) ?? "");
        return true;
      },
      doesHandleArrowDownKey = function doesHandleArrowDownKey(
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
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
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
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
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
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
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      ): boolean {
        if (event.key !== "Enter" && event.key !== ",") {
          return false;
        }
        event.preventDefault();
        pick();
        return true;
      },
      doesHandleTagsEditKey = function doesHandleTagsEditKey(
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      ): boolean {
        return (
          doesHandleBackspaceKey(event) ||
          doesHandleArrowDownKey(event) ||
          doesHandleEscapeKey(event) ||
          doesHandleDismissedEnterKey(event)
        );
      },
      handleKeyDown = function handleKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      ): void {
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
      handlePaste = function handlePaste(event: TagsClipboardEvent): void {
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
  }: TagsFieldLabelProperties): JSX.Element | undefined {
    if (label === undefined || label === "") {
      return undefined;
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
  }: TagsFieldChipsProperties): JSX.Element | JSX.Element[] {
    if (value.length > 0) {
      return value.map((tag) => {
        const returnValue = (
          // Same chip as the table filter's, but the value is not an
          // In-place editor here: the drawn cross is the only control.
          <span className="tags-filter-chip table-filter-chip" key={tag}>
            <span className="table-filter-chip-value">{tag}</span>
            <ChipRemoveButton
              label={`Remove ${tag}`}
              onClick={() => {
                onRemove(tag);
              }}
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
  }: TagsFieldNoticeProperties): JSX.Element | undefined {
    if (!notice) {
      return undefined;
    }
    let resolvedClassName = "error-text";
    if (notice.kind === "duplicate") {
      resolvedClassName = "warning-text";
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
  }: TagsFilterCreateOptionProperties): JSX.Element {
    const isHighlighted = highlighted === filteredLength;
    return (
      <button
        aria-selected={isHighlighted}
        className={`tags-filter-option tags-filter-option--create${highlightedClassName(isHighlighted)}`}
        onClick={() => {
          onPick(`__create:${trimmed}`);
        }}
        onMouseEnter={() => {
          onHighlight(filteredLength);
        }}
        ref={optionRefFor(isHighlighted, scrollOptionIntoView)}
        role="option"
        type="button"
      >
        + Create “{trimmed}”
      </button>
    );
  },
  HighlightMatch = function HighlightMatch({
    text,
    query,
  }: HighlightMatchProperties): string | JSX.Element {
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
  }: TagsFilterOptionProperties): JSX.Element {
    const index = navList.indexOf(tag),
      isHighlighted = index === highlighted;
    return (
      <button
        aria-selected={isHighlighted}
        className={`tags-filter-option${highlightedClassName(isHighlighted)}`}
        onClick={() => {
          onPick(tag);
        }}
        onMouseEnter={() => {
          onHighlight(index);
        }}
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
    getPosition,
    onHighlight,
    onPick,
    scrollOptionIntoView,
    showCreate,
    suggestionCounts,
    suggestionTotal,
    trimmed,
  }: TagsFilterDropdownProperties): ReactPortal {
    const position = getPosition();
    return createPortal(
      <div
        aria-label="Tag suggestions"
        className="tags-filter-dropdown"
        id={dropdownId}
        ref={(element: LockedHTMLDivElement | null): void => {
          Reflect.set(dropdownRef, "current", element);
        }}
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
        {showCreate && (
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
  }: TagsFieldChipsScrollProperties): JSX.Element {
    return (
      <div className="tags-filter-chips-scroll">
        {chipsContent({
          emptyText,
          onRemove: actions.removeTag,
          value,
        })}
        {value.length > 0 && showClearAll && (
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
          onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) => {
            core.setInput(event.target.value);
            core.setIsOpen(true);
            core.setHighlighted(-1);
          }}
          onBlur={(event: LockedReactFocusEvent<LockedHTMLInputElement>) => {
            // Focus moving into the portaled dropdown (clicking a
            // Suggestion) keeps it open; anything else closes it.
            if (
              event.relatedTarget instanceof Node &&
              core.dropdownRef.current?.contains(event.relatedTarget) === true
            ) {
              return;
            }
            actions.closeSuggestions();
          }}
          onDoubleClick={() => {
            core.setIsOpen(true);
          }}
          onKeyDown={keyboard.handleKeyDown}
          onPaste={keyboard.handlePaste}
          placeholder={placeholderFor(value.length > 0, placeholder)}
          ref={(element: LockedHTMLInputElement | null): void => {
            Reflect.set(core.inputRef, "current", element);
          }}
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
      forwardedReference: LockedForwardedReference<TagsFieldHandle>,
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
          <div
            className="tags-filter-combobox"
            ref={(element: LockedHTMLDivElement | null): void => {
              Reflect.set(core.containerRef, "current", element);
            }}
          >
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
              getPosition={() => suggestions.position}
              onPick={actions.pick}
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
  readonly text: string;
  readonly query: string;
}

interface TagsFieldHandle {
  readonly focus: () => void;
  readonly select: () => void;
  readonly add: (raw: string) => void;
}

interface TagsFieldProperties {
  readonly ariaLabel?: string;
  readonly emptyText?: string;
  readonly inputProps?: TagsFieldInputProperties;
  readonly label?: string;
  readonly maxLength?: number;
  readonly maxSuggestions?: number;
  readonly maxTags?: number;
  readonly onArrowDown?: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly onChange: (value: readonly string[]) => void;
  readonly onCreate?: (tags: readonly string[]) => void;
  readonly onHeightChange?: (height: number) => void;
  readonly onSearch?: (query: string) => void;
  readonly placeholder?: string;
  readonly showClearAll?: boolean;
  readonly suggestionCounts?: Readonly<Record<string, number>>;
  readonly suggestionTotal?: number;
  readonly value?: readonly string[];
  readonly vocabulary?: readonly string[];
}

export default tagsFieldModule;
