"use no memo";

import { type JSX, forwardRef } from "react";
import DEFAULT_SUGGESTION_LIMIT from "../lib/tag-suggestions";
import HighlightMatch from "./highlight-match";
import tagsFieldHelpersModule from "./tags-field-helpers";
import tagsFieldViewModule from "./tags-field-view";
import useTagsFieldActions from "./use-tags-field-actions";
import useTagsFieldCore from "./use-tags-field-core";
import useTagsFieldKeyboard from "./use-tags-field-keyboard";
import useTagsFieldSuggestions from "./use-tags-field-suggestions";

interface TagsFieldInputProperties {
  readonly id?: string;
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

type TagsFieldCoreModel = ReturnType<typeof useTagsFieldCore>;
type TagsFieldSuggestionsModel = ReturnType<typeof useTagsFieldSuggestions>;
type ActionsModel = ReturnType<typeof useTagsFieldActions>;
type TagsFieldKeyboardModel = ReturnType<typeof useTagsFieldKeyboard>;

interface TagsFieldModel {
  readonly actions: ActionsModel;
  readonly core: TagsFieldCoreModel;
  readonly keyboard: TagsFieldKeyboardModel;
  readonly suggestions: TagsFieldSuggestionsModel;
}

interface ActionsSuggestions {
  readonly selectedKeys: Readonly<ReadonlySet<string>>;
  readonly trimmed: string;
  readonly vocabularyKeys: Readonly<ReadonlySet<string>>;
}

interface ActionsInput {
  readonly core: TagsFieldCoreModel;
  readonly forwardedReference: LockedForwardedReference<TagsFieldHandle>;
  readonly properties: TagsFieldProperties;
  readonly suggestions: ActionsSuggestions;
}

interface KeyboardSuggestions {
  readonly navList: readonly string[];
}

interface KeyboardInput {
  readonly actions: ActionsModel;
  readonly core: TagsFieldCoreModel;
  readonly properties: TagsFieldProperties;
  readonly suggestions: KeyboardSuggestions;
}

const { rankTagSuggestions } = tagsFieldHelpersModule,
  { TagsFieldView } = tagsFieldViewModule,
  // Controlled tags field in the Table screen filter's visual language:
  // Chips + inline input in one box, portal dropdown anchored under it.
  // No data fetching inside — the parent owns `vocabulary` and can refilter
  // It from a server via `onSearch`.
  useCore = function useCore(
    properties: TagsFieldProperties,
  ): TagsFieldCoreModel {
    return useTagsFieldCore({
      inputId: properties.inputProps?.id,
      onHeightChange: properties.onHeightChange,
      onSearch: properties.onSearch,
    });
  },
  useSuggestions = function useSuggestions(
    properties: TagsFieldProperties,
    core: TagsFieldCoreModel,
  ): TagsFieldSuggestionsModel {
    return useTagsFieldSuggestions({
      containerRef: core.containerRef,
      dropdownRef: core.dropdownRef,
      input: core.input,
      isOpen: core.isOpen,
      maxSuggestions: properties.maxSuggestions ?? DEFAULT_SUGGESTION_LIMIT,
      setIsOpen: core.setIsOpen,
      value: properties.value ?? [],
      vocabulary: properties.vocabulary ?? [],
    });
  },
  useActions = function useActions(input: ActionsInput): ActionsModel {
    return useTagsFieldActions({
      containerRef: input.core.containerRef,
      forwardedRef: input.forwardedReference,
      input: input.core.input,
      inputRef: input.core.inputRef,
      maxLength: input.properties.maxLength,
      maxTags: input.properties.maxTags,
      onChange: input.properties.onChange,
      onCreate: input.properties.onCreate,
      selectedKeys: input.suggestions.selectedKeys,
      setHighlighted: input.core.setHighlighted,
      setInput: input.core.setInput,
      setIsOpen: input.core.setIsOpen,
      setNotice: input.core.setNotice,
      trimmed: input.suggestions.trimmed,
      value: input.properties.value ?? [],
      vocabularyKeys: input.suggestions.vocabularyKeys,
    });
  },
  useKeyboard = function useKeyboard(
    input: KeyboardInput,
  ): TagsFieldKeyboardModel {
    return useTagsFieldKeyboard({
      closeSuggestions: input.actions.closeSuggestions,
      commitRaw: input.actions.commitRaw,
      highlighted: input.core.highlighted,
      input: input.core.input,
      isOpen: input.core.isOpen,
      navList: input.suggestions.navList,
      onArrowDown: input.properties.onArrowDown,
      pick: input.actions.pick,
      removeTag: input.actions.removeTag,
      setHighlighted: input.core.setHighlighted,
      setIsOpen: input.core.setIsOpen,
      value: input.properties.value ?? [],
    });
  },
  useTagsFieldModel = function useTagsFieldModel(
    properties: TagsFieldProperties,
    forwardedReference: LockedForwardedReference<TagsFieldHandle>,
  ): TagsFieldModel {
    const core = useCore(properties),
      suggestions = useSuggestions(properties, core),
      actions = useActions({
        core,
        forwardedReference,
        properties,
        suggestions,
      }),
      keyboard = useKeyboard({ actions, core, properties, suggestions });
    return { actions, core, keyboard, suggestions };
  },
  TagsFieldRender = function TagsFieldRender(
    properties: TagsFieldProperties,
    forwardedReference: LockedForwardedReference<TagsFieldHandle>,
  ): JSX.Element {
    const model = useTagsFieldModel(properties, forwardedReference);
    return (
      <TagsFieldView
        field={properties}
        model={model}
        suggestions={{
          filtered: model.suggestions.filtered,
          getPosition: () => model.suggestions.position,
          navList: model.suggestions.navList,
          showCreate: model.suggestions.showCreate,
          trimmed: model.suggestions.trimmed,
        }}
      />
    );
  },
  TagsField = forwardRef<TagsFieldHandle, TagsFieldProperties>(TagsFieldRender),
  tagsFieldModule = {
    HighlightMatch,
    TagsField,
    rankTagSuggestions,
  };

export default tagsFieldModule;
