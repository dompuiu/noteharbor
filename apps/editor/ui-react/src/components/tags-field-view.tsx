"use no memo";

import type { CSSProperties, JSX } from "react";
import TagSuggestionsToggle from "./tag-suggestions-toggle";
import TagsFieldChipsScroll from "./tags-field-chips";
import TagsFieldLabel from "./tags-field-label";
import TagsFieldNoticeView from "./tags-field-notice";
import TagsFilterDropdown from "./tags-field-dropdown";
import type useTagsFieldActions from "./use-tags-field-actions";
import type useTagsFieldCore from "./use-tags-field-core";
import type useTagsFieldKeyboard from "./use-tags-field-keyboard";

interface TagsFieldInputProperties {
  readonly id?: string;
}

interface TagsFieldFieldProperties {
  readonly ariaLabel?: string;
  readonly emptyText?: string;
  readonly inputProps?: TagsFieldInputProperties;
  readonly label?: string;
  readonly maxTags?: number;
  readonly onChange: (value: readonly string[]) => void;
  readonly placeholder?: string;
  readonly showClearAll?: boolean;
  readonly suggestionCounts?: Readonly<Record<string, number>>;
  readonly suggestionTotal?: number;
  readonly value?: readonly string[];
}

interface TagsFieldSuggestionsView {
  readonly filtered: readonly string[];
  readonly getPosition: () => CSSProperties | undefined;
  readonly navList: readonly string[];
  readonly showCreate: boolean;
  readonly trimmed: string;
}

interface TagsFieldViewModel {
  readonly actions: ReturnType<typeof useTagsFieldActions>;
  readonly core: ReturnType<typeof useTagsFieldCore>;
  readonly keyboard: ReturnType<typeof useTagsFieldKeyboard>;
}

interface TagsFieldViewProperties {
  readonly field: TagsFieldFieldProperties;
  readonly model: TagsFieldViewModel;
  readonly suggestions: TagsFieldSuggestionsView;
}

interface TagsFieldViewDefaults {
  readonly ariaLabel: string;
  readonly emptyText: string;
  readonly placeholder: string;
  readonly showClearAll: boolean;
  readonly value: readonly string[];
}

interface TagsFieldComboboxProperties {
  readonly defaults: TagsFieldViewDefaults;
  readonly model: TagsFieldViewModel;
  readonly properties: TagsFieldFieldProperties;
}

interface TagsFieldToggleProperties {
  readonly actions: ReturnType<typeof useTagsFieldActions>;
  readonly core: ReturnType<typeof useTagsFieldCore>;
}

type SuggestionDropdownProperties = Pick<
  Parameters<typeof TagsFilterDropdown>[0],
  "filtered" | "getPosition" | "navList" | "showCreate" | "trimmed"
>;

const resolveTagsFieldView = function resolveTagsFieldView(
    properties: TagsFieldFieldProperties,
  ): TagsFieldViewDefaults {
    return {
      ariaLabel: properties.ariaLabel ?? "Tags",
      emptyText: properties.emptyText ?? "",
      placeholder: properties.placeholder ?? "Type a tag and press Enter",
      showClearAll: properties.showClearAll ?? true,
      value: properties.value ?? [],
    };
  },
  createContainerReferenceSetter =
    function createContainerReferenceSetter(reference: {
      readonly current: LockedHTMLDivElement | null;
    }): (element: LockedHTMLDivElement | null) => void {
      return (element): void => {
        Reflect.set(reference, "current", element);
      };
    },
  createToggleClickHandler = function createToggleClickHandler(
    actions: ReturnType<typeof useTagsFieldActions>,
  ): () => void {
    return (): void => {
      actions.toggleSuggestions();
      actions.focusInput();
    };
  },
  TagsFieldToggle = function TagsFieldToggle(
    properties: TagsFieldToggleProperties,
  ): JSX.Element {
    return (
      <TagSuggestionsToggle
        extraClass="tags-filter-toggle"
        controlsId={properties.core.dropdownId}
        expanded={properties.core.isOpen}
        onClick={createToggleClickHandler(properties.actions)}
      />
    );
  },
  chipsScrollProperties = function chipsScrollProperties(
    model: TagsFieldViewModel,
    properties: TagsFieldFieldProperties,
    defaults: TagsFieldViewDefaults,
  ): Parameters<typeof TagsFieldChipsScroll>[0] {
    return {
      actions: model.actions,
      ariaLabel: defaults.ariaLabel,
      core: model.core,
      emptyText: defaults.emptyText,
      inputProps: properties.inputProps,
      keyboard: model.keyboard,
      label: properties.label,
      onChange: properties.onChange,
      placeholder: defaults.placeholder,
      showClearAll: defaults.showClearAll,
      value: defaults.value,
    };
  },
  labelProperties = function labelProperties(
    model: TagsFieldViewModel,
    properties: TagsFieldFieldProperties,
    defaults: TagsFieldViewDefaults,
  ): Parameters<typeof TagsFieldLabel>[0] {
    return {
      inputId: model.core.inputId,
      label: properties.label,
      maxTags: properties.maxTags,
      value: defaults.value,
    };
  },
  comboboxProperties = function comboboxProperties(
    model: TagsFieldViewModel,
    properties: TagsFieldFieldProperties,
    defaults: TagsFieldViewDefaults,
  ): TagsFieldComboboxProperties {
    return { defaults, model, properties };
  },
  toggleProperties = function toggleProperties(
    model: TagsFieldViewModel,
  ): TagsFieldToggleProperties {
    return { actions: model.actions, core: model.core };
  },
  createSuggestionDropdownProperties =
    function createSuggestionDropdownProperties(
      suggestions: TagsFieldSuggestionsView,
    ): SuggestionDropdownProperties {
      return {
        filtered: suggestions.filtered,
        getPosition: suggestions.getPosition,
        navList: suggestions.navList,
        showCreate: suggestions.showCreate,
        trimmed: suggestions.trimmed,
      };
    },
  dropdownProperties = function dropdownProperties(
    model: TagsFieldViewModel,
    properties: TagsFieldFieldProperties,
    suggestions: TagsFieldSuggestionsView,
  ): Parameters<typeof TagsFilterDropdown>[0] {
    return {
      ...createSuggestionDropdownProperties(suggestions),
      dropdownId: model.core.dropdownId,
      dropdownRef: model.core.dropdownRef,
      highlighted: model.core.highlighted,
      onHighlight: model.core.setHighlighted,
      onPick: model.actions.pick,
      scrollOptionIntoView: model.keyboard.navigation.scrollOptionIntoView,
      suggestionCounts: properties.suggestionCounts,
      suggestionTotal: properties.suggestionTotal,
    };
  },
  TagsFieldCombobox = function TagsFieldCombobox(
    properties: TagsFieldComboboxProperties,
  ): JSX.Element {
    const { defaults, model, properties: field } = properties;
    return (
      <div
        className="tags-filter-combobox"
        ref={createContainerReferenceSetter(model.core.containerRef)}
      >
        <TagsFieldChipsScroll
          {...chipsScrollProperties(model, field, defaults)}
        />
        <TagsFieldToggle {...toggleProperties(model)} />
      </div>
    );
  },
  TagsFieldView = function TagsFieldView(
    properties: TagsFieldViewProperties,
  ): JSX.Element {
    const { field, model, suggestions } = properties,
      defaults = resolveTagsFieldView(field);
    return (
      <div>
        <TagsFieldLabel {...labelProperties(model, field, defaults)} />
        <TagsFieldCombobox {...comboboxProperties(model, field, defaults)} />
        {model.core.isOpen && suggestions.getPosition() !== undefined && (
          <TagsFilterDropdown
            {...dropdownProperties(model, field, suggestions)}
          />
        )}
        <TagsFieldNoticeView notice={model.core.notice} />
      </div>
    );
  },
  tagsFieldViewModule = { TagsFieldView };

export default tagsFieldViewModule;
