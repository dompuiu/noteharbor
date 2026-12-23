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

const { rankTagSuggestions, tagNavList } = tagsFieldHelpersModule,
  { normalizeTag, tagKey } = tagsModule,
  { estimatedListHeight } = floatingListModule,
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
  };

export default useTagsFieldSuggestions;
