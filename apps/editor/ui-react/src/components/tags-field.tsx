import { type JSX, forwardRef } from "react";
import DEFAULT_SUGGESTION_LIMIT from "../lib/tag-suggestions";
import HighlightMatch from "./highlight-match";
import TagSuggestionsToggle from "./tag-suggestions-toggle";
import TagsFieldChipsScroll from "./tags-field-chips";
import TagsFieldLabel from "./tags-field-label";
import TagsFieldNoticeView from "./tags-field-notice";
import TagsFilterDropdown from "./tags-field-dropdown";
import tagsFieldHelpersModule from "./tags-field-helpers";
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

const { rankTagSuggestions } = tagsFieldHelpersModule,
  // Controlled tags field in the Table screen filter's visual language:
  // Chips + inline input in one box, portal dropdown anchored under it.
  // No data fetching inside — the parent owns `vocabulary` and can refilter
  // It from a server via `onSearch`.
  TagsFieldRender = function TagsFieldRender(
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
    }: TagsFieldProperties,
    forwardedReference: LockedForwardedReference<TagsFieldHandle>,
  ): JSX.Element {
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
  TagsField = forwardRef<TagsFieldHandle, TagsFieldProperties>(TagsFieldRender),
  tagsFieldModule = {
    HighlightMatch,
    TagsField,
    rankTagSuggestions,
  };

export default tagsFieldModule;
