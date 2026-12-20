import { MenuIcon } from "./MenuIcon";
import { SelectField } from "./SelectField";
import type { SelectOption } from "./SelectField";
import type { Category } from "../types/domain";

// The name field shared by the showcase's create and rename dialogs. It is the
// App's one select in free-text mode: the same box and chevron, the pool ranked
// As options, and an option list that never traps a typed name. An unplaced
// Pool label also carries a delete action, so the pool can be pruned from the
// Same list that offers it.
interface ShowcaseNameOption extends SelectOption {
  ariaLabel: string;
  label: string;
  suggestion: Category;
  value: string;
}

interface ShowcaseNameFieldProps {
  deletingSuggestionId?: number | null;
  label: string;
  onChange: (name: string) => void;
  onDelete?: (suggestion: Category) => void;
  suggestions?: Category[];
  suggestionsLabel?: string | null;
  value: string;
}

const showcaseUsage = function showcaseUsage(suggestion: Category) {
    let text;
    if (suggestion.showcase_count === 1) {
      text = "showcase";
    } else {
      text = "showcases";
    }
    return `${suggestion.showcase_count} ${text}`;
  },
  suggestionLabel = function suggestionLabel(suggestion: Category) {
    if (suggestion.showcase_count > 0) {
      return `${suggestion.name}, placed in ${showcaseUsage(suggestion)}`;
    }
    return suggestion.name;
  },
  ShowcaseNameField = function ShowcaseNameField({
    deletingSuggestionId = null,
    label,
    onChange,
    onDelete,
    suggestions = [],
    suggestionsLabel = "Name suggestions",
    value,
  }: ShowcaseNameFieldProps) {
    const options: ShowcaseNameOption[] = suggestions.map((suggestion) => ({
      ariaLabel: suggestionLabel(suggestion),
      label: suggestion.name,
      suggestion,
      value: suggestion.name,
    }));

    let canDelete = function canDelete(suggestion: Category) {
        // Older payloads may omit the count; treat an unknown count as unused so
        // The action stays reachable, and let the server reject a used label.
        return Boolean(onDelete) && suggestion.showcase_count === 0;
      },
      suggestionFor = function suggestionFor(
        option: SelectOption,
      ): Category | undefined {
        // SelectField hands back the option object it was given, so the category
        // It was built from is still attached.
        return (option as ShowcaseNameOption).suggestion;
      },
      deleteSuggestion = function deleteSuggestion(option: SelectOption) {
        const suggestion = suggestionFor(option);

        if (
          !suggestion ||
          !canDelete(suggestion) ||
          (deletingSuggestionId != null &&
            deletingSuggestionId === suggestion.id)
        ) {
          return;
        }

        onDelete?.(suggestion);
      },
      renderOptionAction = function renderOptionAction(option: SelectOption) {
        const suggestion = suggestionFor(option);

        if (!suggestion) {
          return null;
        }

        if (canDelete(suggestion)) {
          return (
            <button
              aria-keyshortcuts="Delete"
              aria-label={`Delete ${suggestion.name} from the category pool`}
              className="showcase-name-suggestion-delete"
              disabled={deletingSuggestionId != null}
              onClick={(event) => {
                event.stopPropagation();
                deleteSuggestion(option);
              }}
              onMouseDown={(event) => event.preventDefault()}
              title="Delete from the category pool"
              type="button"
            >
              <MenuIcon
                className="showcase-name-suggestion-delete-icon"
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

        return null;
      },
      resolvedOnDeleteOption,
      resolvedRenderOptionAction;

    if (onDelete) {
      resolvedOnDeleteOption = deleteSuggestion;
    } else {
      resolvedOnDeleteOption = undefined;
    }

    if (onDelete) {
      resolvedRenderOptionAction = renderOptionAction;
    } else {
      resolvedRenderOptionAction = undefined;
    }
    return (
      <div className="field-block">
        <span>{label}</span>
        <SelectField
          ariaLabel={label}
          autoFocus
          freeText
          listboxLabel={suggestionsLabel}
          onChange={(value) => onChange(String(value))}
          onDeleteOption={resolvedOnDeleteOption}
          options={options}
          renderOptionAction={resolvedRenderOptionAction}
          value={value}
        />
      </div>
    );
  };

export { ShowcaseNameField };
