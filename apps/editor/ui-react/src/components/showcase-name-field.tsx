import SelectField, { type SelectOption } from "./select-field";
import type DomainTypes from "../types/domain";
import type { JSX } from "react";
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

const chooseWhen = function chooseWhen<Value>(
    isEnabled: boolean,
    value: Value,
  ): Value | undefined {
    if (isEnabled) {
      return value;
    }
    return undefined;
  },
  showcaseUsage = function showcaseUsage(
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
  ShowcaseNameField = function ShowcaseNameField({
    deletingSuggestionId,
    label,
    onChange,
    onDelete,
    suggestions = [],
    suggestionsLabel = "Name suggestions",
    value,
  }: ShowcaseNameFieldProperties): JSX.Element {
    const options: ShowcaseNameOption[] = suggestions.map((suggestion) => {
        const returnValue = {
          ariaLabel: suggestionLabel(suggestion),
          label: suggestion.name,
          suggestion,
          value: suggestion.name,
        };
        return returnValue;
      }),
      canDelete = function canDelete(
        suggestion: DomainTypes.Category,
      ): boolean {
        // Older payloads may omit the count; treat an unknown count as unused so
        // The action stays reachable, and let the server reject a used label.
        return Boolean(onDelete) && suggestion.showcase_count === 0;
      },
      suggestionFor = function suggestionFor(
        option: SelectOption,
      ): DomainTypes.Category | undefined {
        // SelectField hands back the option object it was given, so the category
        // It was built from is still attached.
        const match = options.find((candidate) => candidate === option);
        return match?.suggestion;
      },
      deleteSuggestion = function deleteSuggestion(option: SelectOption): void {
        const suggestion = suggestionFor(option);

        if (
          !suggestion ||
          !canDelete(suggestion) ||
          (deletingSuggestionId !== undefined &&
            deletingSuggestionId === suggestion.id)
        ) {
          return;
        }

        onDelete?.(suggestion);
      },
      renderOptionAction = function renderOptionAction(
        option: SelectOption,
      ): JSX.Element | undefined {
        const suggestion = suggestionFor(option);

        if (!suggestion) {
          return undefined;
        }

        if (canDelete(suggestion)) {
          return (
            <button
              aria-keyshortcuts="Delete"
              aria-label={`Delete ${suggestion.name} from the category pool`}
              className="showcase-name-suggestion-delete"
              disabled={deletingSuggestionId !== undefined}
              onClick={(
                event: LockedReactMouseEvent<LockedHTMLButtonElement>,
              ) => {
                event.stopPropagation();
                deleteSuggestion(option);
              }}
              onMouseDown={(
                event: LockedReactMouseEvent<LockedHTMLButtonElement>,
              ) => {
                event.preventDefault();
              }}
              title="Delete from the category pool"
              type="button"
            >
              <MenuIcon
                elementClass="showcase-name-suggestion-delete-icon"
                name="delete"
              />
            </button>
          );
        }

        if (suggestion.showcase_count > 0) {
          return (
            <span className="tags-filter-option-count">
              {showcaseUsage(suggestion)}
            </span>
          );
        }

        return undefined;
      },
      resolvedOnDeleteOption = chooseWhen(Boolean(onDelete), deleteSuggestion),
      resolvedRenderOptionAction = chooseWhen(
        Boolean(onDelete),
        renderOptionAction,
      );
    return (
      <div className="field-block">
        <span>{label}</span>
        <SelectField
          ariaLabel={label}
          autoFocus
          freeText
          listboxLabel={suggestionsLabel}
          onChange={(value) => {
            onChange(String(value));
          }}
          onDeleteOption={resolvedOnDeleteOption}
          options={options}
          renderOptionAction={resolvedRenderOptionAction}
          value={value}
        />
      </div>
    );
  };

export default ShowcaseNameField;
