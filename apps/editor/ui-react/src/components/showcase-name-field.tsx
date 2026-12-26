"use no memo";

import type { ComponentProps, JSX } from "react";
import SelectField, { type SelectOption } from "./select-field";
import type DomainTypes from "../types/domain";
import MenuIcon from "./menu-icon";

// The name field shared by the showcase's create and rename dialogs. It is the
// App's one select in free-text mode: the same box and chevron, the pool ranked
// As options, and an option list that never traps a typed name. An unplaced
// Pool label also carries a delete action, so the pool can be pruned from the
// Same list that offers it.
interface ShowcaseNameOption extends SelectOption {
  readonly ariaLabel: string;
  readonly label: string;
  readonly suggestion: DomainTypes.Category;
  readonly value: string;
}

interface ShowcaseNameFieldProperties {
  readonly deletingSuggestionId?: number;
  readonly label: string;
  readonly onChange: (name: string) => void;
  readonly onDelete?: (suggestion: DomainTypes.Category) => void;
  readonly suggestions?: readonly DomainTypes.Category[];
  readonly suggestionsLabel?: string;
  readonly value: string;
}

interface NameFieldContext {
  readonly deletingSuggestionId: number | undefined;
  readonly onDelete: ((suggestion: DomainTypes.Category) => void) | undefined;
  readonly options: readonly ShowcaseNameOption[];
}

interface ShowcaseNameOptionActionProperties {
  readonly context: NameFieldContext;
  readonly option: SelectOption;
}

interface NameDeleteButtonProperties {
  readonly context: NameFieldContext;
  readonly suggestion: DomainTypes.Category;
}

interface ShowcaseNameUsageCountProperties {
  readonly suggestion: DomainTypes.Category;
}

interface NameSelectFieldProperties {
  readonly context: NameFieldContext;
  readonly properties: ShowcaseNameFieldProperties;
}

const showcaseUsage = function showcaseUsage(
    suggestion: DomainTypes.Category,
  ): string {
    let text = "showcases";
    if (suggestion.showcase_count === 1) {
      text = "showcase";
    }
    return `${suggestion.showcase_count} ${text}`;
  },
  suggestionLabel = function suggestionLabel(
    suggestion: DomainTypes.Category,
  ): string {
    if (suggestion.showcase_count > 0) {
      return `${suggestion.name}, placed in ${showcaseUsage(suggestion)}`;
    }
    return suggestion.name;
  },
  buildNameOptions = function buildNameOptions(
    suggestions: readonly DomainTypes.Category[],
  ): ShowcaseNameOption[] {
    return suggestions.map((suggestion) => {
      const returnValue = {
        ariaLabel: suggestionLabel(suggestion),
        label: suggestion.name,
        suggestion,
        value: suggestion.name,
      };
      return returnValue;
    });
  },
  suggestionForOption = function suggestionForOption(
    options: readonly ShowcaseNameOption[],
    option: SelectOption,
  ): DomainTypes.Category | undefined {
    const match = options.find((candidate) => candidate === option);
    return match?.suggestion;
  },
  isDeleteEnabled = function isDeleteEnabled(
    suggestion: DomainTypes.Category,
    onDelete: ((suggestion: DomainTypes.Category) => void) | undefined,
  ): boolean {
    return Boolean(onDelete) && suggestion.showcase_count === 0;
  },
  deleteSuggestion = function deleteSuggestion(
    suggestion: DomainTypes.Category,
    context: NameFieldContext,
  ): void {
    if (
      !context.onDelete ||
      !isDeleteEnabled(suggestion, context.onDelete) ||
      (context.deletingSuggestionId !== undefined &&
        context.deletingSuggestionId === suggestion.id)
    ) {
      return;
    }
    context.onDelete(suggestion);
  },
  deleteOption = function deleteOption(
    option: SelectOption,
    context: NameFieldContext,
  ): void {
    const suggestion = suggestionForOption(context.options, option);
    if (!suggestion) {
      return;
    }
    deleteSuggestion(suggestion, context);
  },
  createDeleteOptionHandler = function createDeleteOptionHandler(
    context: NameFieldContext,
  ): ((option: SelectOption) => void) | undefined {
    if (context.onDelete === undefined) {
      return undefined;
    }
    return function deleteOptionHandler(option: SelectOption): void {
      deleteOption(option, context);
    };
  },
  createDeleteClick = function createDeleteClick(
    suggestion: DomainTypes.Category,
    context: NameFieldContext,
  ): (event: LockedReactMouseEvent<LockedHTMLButtonElement>) => void {
    return (event): void => {
      event.stopPropagation();
      deleteSuggestion(suggestion, context);
    };
  },
  preventMouseDown = function preventMouseDown(
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ): void {
    event.preventDefault();
  },
  DeleteMenuIcon = function DeleteMenuIcon(): JSX.Element {
    return (
      <MenuIcon
        elementClass="showcase-name-suggestion-delete-icon"
        name="delete"
      />
    );
  },
  NameDeleteButton = function NameDeleteButton({
    context,
    suggestion,
  }: NameDeleteButtonProperties): JSX.Element {
    return (
      <button
        aria-keyshortcuts="Delete"
        aria-label={`Delete ${suggestion.name} from the category pool`}
        className="showcase-name-suggestion-delete"
        disabled={context.deletingSuggestionId !== undefined}
        onClick={createDeleteClick(suggestion, context)}
        onMouseDown={preventMouseDown}
        title="Delete from the category pool"
        type="button"
      >
        <DeleteMenuIcon />
      </button>
    );
  },
  ShowcaseNameUsageCount = function ShowcaseNameUsageCount({
    suggestion,
  }: ShowcaseNameUsageCountProperties): JSX.Element {
    return (
      <span className="tags-filter-option-count">
        {showcaseUsage(suggestion)}
      </span>
    );
  },
  ShowcaseNameOptionAction = function ShowcaseNameOptionAction({
    context,
    option,
  }: ShowcaseNameOptionActionProperties): JSX.Element | undefined {
    const suggestion = suggestionForOption(context.options, option);
    if (!suggestion) {
      return undefined;
    }
    if (isDeleteEnabled(suggestion, context.onDelete)) {
      return <NameDeleteButton context={context} suggestion={suggestion} />;
    }
    if (suggestion.showcase_count > 0) {
      return <ShowcaseNameUsageCount suggestion={suggestion} />;
    }
    return undefined;
  },
  createOptionActionRenderer = function createOptionActionRenderer(
    context: NameFieldContext,
  ): ((option: SelectOption) => JSX.Element | undefined) | undefined {
    if (context.onDelete === undefined) {
      return undefined;
    }
    return function renderOptionAction(
      option: SelectOption,
    ): JSX.Element | undefined {
      const returnValue = (
        <ShowcaseNameOptionAction context={context} option={option} />
      );
      return returnValue;
    };
  },
  nameSelectProperties = function nameSelectProperties(
    context: NameFieldContext,
    properties: ShowcaseNameFieldProperties,
  ): ComponentProps<typeof SelectField> {
    return {
      ariaLabel: properties.label,
      autoFocus: true,
      freeText: true,
      listboxLabel: properties.suggestionsLabel ?? "Name suggestions",
      onChange: (value): void => {
        properties.onChange(String(value));
      },
      onDeleteOption: createDeleteOptionHandler(context),
      options: context.options,
      renderOptionAction: createOptionActionRenderer(context),
      value: properties.value,
    };
  },
  NameSelectField = function NameSelectField({
    context,
    properties,
  }: NameSelectFieldProperties): JSX.Element {
    return <SelectField {...nameSelectProperties(context, properties)} />;
  },
  ShowcaseNameField = function ShowcaseNameField(
    properties: ShowcaseNameFieldProperties,
  ): JSX.Element {
    const options = buildNameOptions(properties.suggestions ?? []),
      context: NameFieldContext = {
        deletingSuggestionId: properties.deletingSuggestionId,
        onDelete: properties.onDelete,
        options,
      };
    return (
      <div className="field-block">
        <span>{properties.label}</span>
        <NameSelectField context={context} properties={properties} />
      </div>
    );
  };

export default ShowcaseNameField;
