"use no memo";

import type { CSSProperties, Dispatch, SetStateAction } from "react";
import floatingListModule from "../lib/floating-list";
import tagsFieldHelpersModule from "./tags-field-helpers";
import tagsModule from "../lib/tags";
import useDismissOnOutsideClick from "../lib/use-dismiss-on-outside-click";
import useFloatingList from "../lib/use-floating-list";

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

interface TagSuggestionState {
  readonly filtered: readonly string[];
  readonly navList: readonly string[];
  readonly showCreate: boolean;
  readonly trimmed: string;
  readonly vocabularyKeys: Set<string>;
}

interface TagsFieldSuggestionsState extends TagSuggestionState {
  readonly position: CSSProperties | undefined;
  readonly selectedKeys: Set<string>;
}

interface SuggestionFloatingOptions {
  readonly containerRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly dropdownRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly isOpen: boolean;
  readonly navCount: number;
  readonly setIsOpen: Dispatch<SetStateAction<boolean>>;
}

type TagKeySet = Readonly<ReadonlySet<string>>;

const { rankTagSuggestions, tagNavList } = tagsFieldHelpersModule,
  { normalizeTag, tagKey } = tagsModule,
  { estimatedListHeight } = floatingListModule,
  isCreatableTag = function isCreatableTag(
    trimmed: string,
    selectedKeys: TagKeySet,
    vocabularyKeys: TagKeySet,
  ): boolean {
    if (trimmed.length === 0) {
      return false;
    }
    const key = trimmed.toLowerCase();
    return !selectedKeys.has(key) && !vocabularyKeys.has(key);
  },
  tagVocabularyKeys = function tagVocabularyKeys(
    vocabulary: readonly string[],
  ): Set<string> {
    return new Set(vocabulary.map((tag) => tagKey(tag)));
  },
  tagRankOptions = function tagRankOptions(
    options: TagsFieldSuggestionsOptions,
    selectedKeys: TagKeySet,
  ): Parameters<typeof rankTagSuggestions>[0] {
    return {
      limit: options.maxSuggestions,
      query: options.input,
      selectedKeys,
      vocabulary: options.vocabulary,
    };
  },
  buildTagSuggestions = function buildTagSuggestions(
    options: TagsFieldSuggestionsOptions,
    selectedKeys: TagKeySet,
  ): TagSuggestionState {
    const filtered = rankTagSuggestions(tagRankOptions(options, selectedKeys)),
      trimmed = normalizeTag(options.input),
      vocabularyKeys = tagVocabularyKeys(options.vocabulary),
      hasCreate = isCreatableTag(trimmed, selectedKeys, vocabularyKeys),
      navList = tagNavList(filtered, trimmed, hasCreate);
    return {
      filtered,
      navList,
      showCreate: hasCreate,
      trimmed,
      vocabularyKeys,
    };
  },
  useSuggestionFloating = function useSuggestionFloating(
    options: SuggestionFloatingOptions,
  ): CSSProperties | undefined {
    const position = useFloatingList(
      options.isOpen,
      options.containerRef,
      estimatedListHeight(options.navCount),
    );

    useDismissOnOutsideClick({
      containerRef: options.containerRef,
      dropdownRef: options.dropdownRef,
      isOpen: options.isOpen,
      setOpen: options.setIsOpen,
    });
    return position;
  },
  useTagSuggestionState = function useTagSuggestionState(
    options: TagsFieldSuggestionsOptions,
  ): TagsFieldSuggestionsState {
    const selectedKeys = new Set(options.value.map((tag) => tagKey(tag))),
      suggestionState = buildTagSuggestions(options, selectedKeys),
      position = useSuggestionFloating({
        containerRef: options.containerRef,
        dropdownRef: options.dropdownRef,
        isOpen: options.isOpen,
        navCount: suggestionState.navList.length,
        setIsOpen: options.setIsOpen,
      });
    return { ...suggestionState, position, selectedKeys };
  },
  useTagsFieldSuggestions = function useTagsFieldSuggestions(
    options: TagsFieldSuggestionsOptions,
  ): TagsFieldSuggestionsState {
    return useTagSuggestionState(options);
  };

export default useTagsFieldSuggestions;
