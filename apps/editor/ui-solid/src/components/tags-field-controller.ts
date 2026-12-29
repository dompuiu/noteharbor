/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, typescript/prefer-readonly-parameter-types -- Tags field controller composes input state, suggestions, and commit handlers for one widget. */
import {
  type Accessor,
  createEffect,
  createMemo,
  createSignal,
  onSettled,
} from "solid-js";
import tagsFieldHelpersModule, {
  type TagsFieldNotice,
} from "./tags-field-helpers";
import DEFAULT_SUGGESTION_LIMIT from "../lib/tag-suggestions";
import domTypeGuards from "../lib/dom-guards";
import floatingListModule from "../lib/floating-list";
import reactiveModule from "../lib/reactive";
import tagsModule from "../lib/tags";
import useDismissOnOutsideClick from "../lib/use-dismiss-on-outside-click";
import useFloatingList from "../lib/use-floating-list";
import useListboxNavigation from "../lib/use-listbox-navigation";

interface TagsFieldInputProperties {
  readonly "data-note-editor-context-field"?: string;
  readonly id?: string;
  readonly onContextMenu?: (event: LockedDOMMouseEvent) => void;
}

interface TagsFieldHandle {
  readonly add: (raw: string) => void;
  readonly focus: () => void;
  readonly select: () => void;
}

interface TagsFieldProperties {
  readonly ariaLabel?: string;
  readonly emptyText?: string;
  readonly inputProps?: TagsFieldInputProperties;
  readonly label?: string;
  readonly maxLength?: number;
  readonly maxSuggestions?: number;
  readonly maxTags?: number;
  readonly onArrowDown?: (event: LockedDOMKeyboardEvent) => void;
  readonly onChange: (value: readonly string[]) => void;
  readonly onCreate?: (tags: readonly string[]) => void;
  readonly onHandle?: (handle?: TagsFieldHandle) => void;
  readonly onHeightChange?: (height: number) => void;
  readonly onSearch?: (query: string) => void;
  readonly placeholder?: string;
  readonly showClearAll?: boolean;
  readonly suggestionCounts?: Readonly<Record<string, number>>;
  readonly suggestionTotal?: number;
  readonly value?: readonly string[];
  readonly vocabulary?: readonly string[];
}

interface ElementBox<T> {
  current?: T;
}

interface FloatingListPosition {
  readonly bottom?: number;
  readonly left: number;
  readonly maxHeight: number;
  readonly top?: number;
  readonly width: number;
}

interface TagsFieldController {
  readonly closeSuggestions: () => void;
  readonly commitRaw: (raw: string) => void;
  readonly containerReference: ElementBox<LockedHTMLDivElement>;
  readonly dropdownId: Accessor<string>;
  readonly dropdownReference: ElementBox<LockedHTMLDivElement>;
  readonly filtered: Accessor<readonly string[]>;
  readonly focusInput: () => void;
  readonly handle: TagsFieldHandle;
  readonly handleBlur: (event: LockedDOMInputFocusEvent) => void;
  readonly handleInput: (event: LockedDOMInputElementEvent) => void;
  readonly handleKeyDown: (event: LockedDOMKeyboardEvent) => void;
  readonly handlePaste: (event: LockedDOMClipboardEvent) => void;
  readonly highlighted: Accessor<number>;
  readonly input: Accessor<string>;
  readonly inputId: Accessor<string>;
  readonly inputReference: ElementBox<LockedHTMLInputElement>;
  readonly isOpen: Accessor<boolean>;
  readonly navList: Accessor<readonly string[]>;
  readonly notice: Accessor<TagsFieldNotice | undefined>;
  readonly pick: (entry?: string) => void;
  readonly position: Accessor<FloatingListPosition | undefined>;
  readonly removeTag: (tag: string) => void;
  readonly scrollOptionIntoView: (element?: LockedHTMLElement | null) => void;
  readonly setHighlighted: (
    highlightedUpdate: number | ((highlightedCurrent: number) => number),
  ) => void;
  readonly setIsOpen: (
    isOpenUpdate: boolean | ((isOpenCurrent: boolean) => boolean),
  ) => void;
  readonly showCreate: Accessor<boolean>;
  readonly toggleSuggestions: () => void;
  readonly trimmed: Accessor<string>;
  readonly value: Accessor<readonly string[]>;
  readonly vocabularyKeys: Accessor<ReadonlySet<string>>;
}

const { estimatedListHeight } = floatingListModule,
  { collectFreshTagParts, rankTagSuggestions, tagNavList } =
    tagsFieldHelpersModule,
  { normalizeTag, splitTagInput, tagKey } = tagsModule,
  { TAG_SEARCH_DEBOUNCE_MS } = tagsFieldHelpersModule,
  { createDomId } = reactiveModule,
  isCreatableTag = function isCreatableTag(
    trimmed: string,
    selectedKeys: ReadonlySet<string>,
    vocabularyKeys: ReadonlySet<string>,
  ): boolean {
    if (trimmed.length === 0) {
      return false;
    }
    const key = trimmed.toLowerCase();
    return !selectedKeys.has(key) && !vocabularyKeys.has(key);
  },
  resolveUnknownTags = function resolveUnknownTags(
    fresh: readonly string[],
    vocabularyKeys: ReadonlySet<string>,
  ): readonly string[] {
    return fresh.filter((tag) => !vocabularyKeys.has(tag.toLowerCase()));
  },
  createTagsFieldController = function createTagsFieldController(
    properties: TagsFieldProperties,
  ): TagsFieldController {
    const [input, setInput] = createSignal(""),
      [isOpen, setIsOpenSignal] = createSignal(false),
      [highlighted, setHighlightedSignal] = createSignal(-1),
      [notice, setNotice] = createSignal<TagsFieldNotice | undefined>(),
      containerReference: ElementBox<LockedHTMLDivElement> = {},
      dropdownReference: ElementBox<LockedHTMLDivElement> = {},
      inputReference: ElementBox<LockedHTMLInputElement> = {},
      autoId = createDomId("tags"),
      inputId = createMemo(() => properties.inputProps?.id ?? autoId),
      dropdownId = createMemo(() => `${inputId()}-suggestions`),
      value = (): readonly string[] => properties.value ?? [],
      vocabulary = (): readonly string[] => properties.vocabulary ?? [],
      selectedKeys = createMemo(
        () => new Set(value().map((tag) => tagKey(tag))),
      ),
      vocabularyKeys = createMemo(
        () => new Set(vocabulary().map((tag) => tagKey(tag))),
      ),
      trimmed = createMemo(() => normalizeTag(input())),
      filtered = createMemo(() => {
        const ranked = rankTagSuggestions({
          allTags: vocabulary(),
          chosenKeys: selectedKeys(),
          maxResults: properties.maxSuggestions ?? DEFAULT_SUGGESTION_LIMIT,
          rawQuery: input(),
        });
        return ranked;
      }),
      showCreate = createMemo(() =>
        isCreatableTag(trimmed(), selectedKeys(), vocabularyKeys()),
      ),
      navList = createMemo(() =>
        tagNavList(filtered(), trimmed(), showCreate()),
      ),
      position = useFloatingList(isOpen, containerReference, () =>
        estimatedListHeight(navList().length),
      ),
      setIsOpen = function setIsOpen(
        isOpenUpdate: boolean | ((isOpenCurrent: boolean) => boolean),
      ): void {
        setIsOpenSignal(isOpenUpdate);
      },
      setNoticeValue = function setNoticeValue(
        nextNotice: TagsFieldNotice | undefined,
      ): void {
        setNotice(nextNotice);
      },
      closeSuggestions = function closeSuggestions(): void {
        setIsOpenSignal(false);
        setHighlightedSignal(-1);
      },
      setHighlighted = function setHighlighted(
        highlightedUpdate: number | ((highlightedCurrent: number) => number),
      ): void {
        setHighlightedSignal(highlightedUpdate);
      },
      setOpenValue = function setOpenValue(isOpenValue: boolean): void {
        setIsOpenSignal(isOpenValue);
      },
      focusInput = function focusInput(): void {
        const active = document.activeElement;
        if (
          !active ||
          active === document.body ||
          containerReference.current?.contains(active) === true
        ) {
          inputReference.current?.focus();
        }
      },
      resetTagInput = function resetTagInput(): void {
        setInput("");
        setHighlightedSignal(-1);
        requestAnimationFrame(focusInput);
      },
      applyFreshTags = function applyFreshTags(fresh: readonly string[]): void {
        setNotice(undefined);
        properties.onChange([...value(), ...fresh]);
        const unknown = resolveUnknownTags(fresh, vocabularyKeys());
        if (unknown.length > 0) {
          properties.onCreate?.(unknown);
        }
      },
      commitRaw = function commitRaw(raw: string): void {
        const parts = splitTagInput(raw),
          fresh = collectFreshTagParts(parts, {
            chosenKeys: selectedKeys(),
            currentTags: value(),
            lengthLimit: properties.maxLength,
            reportNotice: setNoticeValue,
            tagLimit: properties.maxTags,
          });
        if (parts.length === 0 || fresh.length === 0) {
          return;
        }
        applyFreshTags(fresh);
        resetTagInput();
      },
      toggleSuggestions = function toggleSuggestions(): void {
        setIsOpenSignal((current) => !current);
        setHighlightedSignal(-1);
      },
      removeTag = function removeTag(tag: string): void {
        properties.onChange(
          value().filter((item) => tagKey(item) !== tagKey(tag)),
        );
        requestAnimationFrame(focusInput);
      },
      pick = function pick(entry?: string): void {
        if (entry?.startsWith("__create:") === true) {
          commitRaw(trimmed());
        } else {
          commitRaw(entry ?? input());
        }
        setIsOpenSignal(false);
      },
      navigation = useListboxNavigation({
        closedArrow: "openAndMove",
        highlighted,
        isOpen,
        onOpen: (): void => {
          setIsOpenSignal(true);
        },
        onPick: (index): void => {
          pick(navList()[index]);
        },
        optionCount: () => navList().length,
        setHighlighted,
      }),
      handleKeyDown = function handleKeyDown(
        event: LockedDOMKeyboardEvent,
      ): void {
        if (event.key === "Backspace" && !input() && value().length > 0) {
          event.preventDefault();
          removeTag(value().at(-1) ?? "");
          return;
        }
        if (
          event.key === "ArrowDown" &&
          properties.onArrowDown &&
          !(isOpen() && navList().length > 0)
        ) {
          properties.onArrowDown(event);
          return;
        }
        if (event.key === "Escape" && isOpen()) {
          closeSuggestions();
          event.stopPropagation();
          return;
        }
        const highlightedSuggestion = navList()[highlighted()];
        if (
          event.key === "Enter" &&
          !isOpen() &&
          highlighted() >= 0 &&
          highlightedSuggestion
        ) {
          event.preventDefault();
          pick(highlightedSuggestion);
          return;
        }
        if (navigation.handleKeyDown(event)) {
          return;
        }
        if (!(event.key === "Enter" || event.key === ",")) {
          return;
        }

        event.preventDefault();
        pick();
      },
      handleInput = function handleInput(
        event: LockedDOMInputElementEvent,
      ): void {
        setInput(event.currentTarget.value);
        setIsOpenSignal(true);
        setHighlightedSignal(-1);
      },
      handleBlur = function handleBlur(event: LockedDOMInputFocusEvent): void {
        if (
          event.relatedTarget instanceof Node &&
          dropdownReference.current?.contains(event.relatedTarget) === true
        ) {
          return;
        }
        closeSuggestions();
      },
      handlePaste = function handlePaste(event: LockedDOMClipboardEvent): void {
        const text = event.clipboardData?.getData("text") ?? "";
        if (!text.includes(",")) {
          return;
        }
        event.preventDefault();
        commitRaw(input() + text);
        setIsOpenSignal(false);
      },
      handle: TagsFieldHandle = {
        add: commitRaw,
        focus: (): void => {
          inputReference.current?.focus();
        },
        select: (): void => {
          inputReference.current?.select();
        },
      },
      observerState: { observer?: ResizeObserver } = {};

    useDismissOnOutsideClick({
      containerReference,
      dropdownReference,
      isOpen,
      setOpen: setOpenValue,
    });

    createEffect(input, (current) => {
      const timer = setTimeout(() => {
        properties.onSearch?.(normalizeTag(current));
      }, TAG_SEARCH_DEBOUNCE_MS);
      return (): void => {
        clearTimeout(timer);
      };
    });

    onSettled(() => {
      const element = containerReference.current,
        observerCallback = function observerCallback(): void {
          if (element) {
            properties.onHeightChange?.(element.offsetHeight);
          }
        };
      if (element && typeof ResizeObserver === "function") {
        observerState.observer = new ResizeObserver(observerCallback);
        observerState.observer.observe(domTypeGuards.requireElement(element));
      }
      properties.onHeightChange?.(element?.offsetHeight ?? 0);
      properties.onHandle?.(handle);
      return (): void => {
        observerState.observer?.disconnect();
        properties.onHandle?.();
      };
    });

    return {
      closeSuggestions,
      commitRaw,
      containerReference,
      dropdownId,
      dropdownReference,
      filtered,
      focusInput,
      handle,
      handleBlur,
      handleInput,
      handleKeyDown,
      handlePaste,
      highlighted,
      input,
      inputId,
      inputReference,
      isOpen,
      navList,
      notice,
      pick,
      position,
      removeTag,
      scrollOptionIntoView: navigation.scrollOptionIntoView,
      setHighlighted,
      setIsOpen,
      showCreate,
      toggleSuggestions,
      trimmed,
      value,
      vocabularyKeys,
    };
  };

export default createTagsFieldController;

// eslint-disable-next-line import/no-named-export -- Named types: callers hold the tags field contract.
export type { TagsFieldController, TagsFieldHandle, TagsFieldProperties };
