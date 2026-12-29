/* oxlint-disable eslint/arrow-body-style, eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, unicorn-js/no-adjacent-block-comments -- The name field turns the category pool into select options with usage hints and a delete action. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { createMemo } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import MenuIcon from "./menu-icon";
/* jscpd:ignore-start */
import SelectField, { type SelectOption } from "./select-field";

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

interface NameDeleteButtonProperties {
  /* jscpd:ignore-end */
  readonly context: NameFieldContext;
  readonly suggestion: DomainTypes.Category;
}

interface ShowcaseNameUsageCountProperties {
  readonly suggestion: DomainTypes.Category;
}

const showcaseUsageSolid = function showcaseUsageSolid(
    suggestion: DomainTypes.Category,
  ): string {
    let text = "showcases";
    if (suggestion.showcase_count === 1) {
      text = "showcase";
    }
    return `${suggestion.showcase_count} ${text}`;
  },
  suggestionLabelSolid = function suggestionLabelSolid(
    suggestion: DomainTypes.Category,
  ): string {
    if (suggestion.showcase_count > 0) {
      return `${suggestion.name}, placed in ${showcaseUsageSolid(suggestion)}`;
    }
    return suggestion.name;
  },
  buildNameOptionsSolid = function buildNameOptionsSolid(
    suggestions: readonly DomainTypes.Category[],
  ): ShowcaseNameOption[] {
    return suggestions.map((suggestion) => {
      return {
        ariaLabel: suggestionLabelSolid(suggestion),
        label: suggestion.name,
        suggestion,
        value: suggestion.name,
      };
    });
  },
  suggestionForOptionSolid = function suggestionForOptionSolid(
    options: readonly ShowcaseNameOption[],
    option: SelectOption,
  ): DomainTypes.Category | undefined {
    const match = options.find((candidate) => candidate === option);
    return match?.suggestion;
  },
  isDeleteEnabledSolid = function isDeleteEnabledSolid(
    suggestion: DomainTypes.Category,
    onDelete: ((suggestion: DomainTypes.Category) => void) | undefined,
  ): boolean {
    return Boolean(onDelete) && suggestion.showcase_count === 0;
  },
  deleteSuggestionSolid = function deleteSuggestionSolid(
    suggestion: DomainTypes.Category,
    context: NameFieldContext,
  ): void {
    if (
      !context.onDelete ||
      !isDeleteEnabledSolid(suggestion, context.onDelete) ||
      (context.deletingSuggestionId !== undefined &&
        context.deletingSuggestionId === suggestion.id)
    ) {
      return;
    }
    context.onDelete(suggestion);
  },
  deleteOptionSolid = function deleteOptionSolid(
    option: SelectOption,
    context: NameFieldContext,
  ): void {
    const suggestion = suggestionForOptionSolid(context.options, option);
    if (!suggestion) {
      return;
    }
    deleteSuggestionSolid(suggestion, context);
  },
  createDeleteOptionHandlerSolid = function createDeleteOptionHandlerSolid(
    context: NameFieldContext,
  ): ((option: SelectOption) => void) | undefined {
    if (context.onDelete === undefined) {
      return undefined;
    }
    return function deleteOptionHandlerSolid(option: SelectOption): void {
      deleteOptionSolid(option, context);
    };
  },
  preventMouseDownSolid = function preventMouseDownSolid(
    event: LockedDOMMouseEvent<LockedHTMLButtonElement>,
  ): void {
    event.preventDefault();
  },
  DeleteMenuIconSolid = function DeleteMenuIconSolid(): JSX.Element {
    return (
      <MenuIcon
        elementClass="showcase-name-suggestion-delete-icon"
        name="delete"
      />
    );
  },
  NameDeleteButtonSolid = function NameDeleteButtonSolid(
    properties: NameDeleteButtonProperties,
  ): JSX.Element {
    return (
      <button
        aria-keyshortcuts="Delete"
        aria-label={`Delete ${properties.suggestion.name} from the category pool`}
        class="showcase-name-suggestion-delete"
        disabled={properties.context.deletingSuggestionId !== undefined}
        onClick={(
          event: LockedDOMMouseEvent<LockedHTMLButtonElement>,
        ): void => {
          event.stopPropagation();
          deleteSuggestionSolid(properties.suggestion, properties.context);
        }}
        onMouseDown={preventMouseDownSolid}
        title="Delete from the category pool"
        type="button"
      >
        <DeleteMenuIconSolid />
      </button>
    );
  },
  ShowcaseNameUsageCountSolid = function ShowcaseNameUsageCountSolid(
    properties: ShowcaseNameUsageCountProperties,
  ): JSX.Element {
    return (
      <span class="tags-filter-option-count">
        {showcaseUsageSolid(properties.suggestion)}
      </span>
    );
  },
  renderNameOptionActionSolid = function renderNameOptionActionSolid(
    context: NameFieldContext,
    option: SelectOption,
  ): JSX.Element | undefined {
    const suggestion = suggestionForOptionSolid(context.options, option);
    if (!suggestion) {
      return undefined;
    }
    if (isDeleteEnabledSolid(suggestion, context.onDelete)) {
      return (
        <NameDeleteButtonSolid context={context} suggestion={suggestion} />
      );
    }
    if (suggestion.showcase_count > 0) {
      return <ShowcaseNameUsageCountSolid suggestion={suggestion} />;
    }
    return undefined;
  },
  createOptionActionRendererSolid = function createOptionActionRendererSolid(
    context: NameFieldContext,
  ): ((option: SelectOption) => JSX.Element | undefined) | undefined {
    if (context.onDelete === undefined) {
      return undefined;
    }
    return function renderOptionActionSolid(
      option: SelectOption,
    ): JSX.Element | undefined {
      return renderNameOptionActionSolid(context, option);
    };
  },
  ShowcaseNameField = function ShowcaseNameField(
    properties: ShowcaseNameFieldProperties,
  ): JSX.Element {
    const optionsSolid = createMemo(() =>
        buildNameOptionsSolid(properties.suggestions ?? []),
      ),
      context: NameFieldContext = {
        get deletingSuggestionId(): number | undefined {
          return properties.deletingSuggestionId;
        },
        get onDelete():
          | ((suggestion: DomainTypes.Category) => void)
          | undefined {
          return properties.onDelete;
        },
        get options(): readonly ShowcaseNameOption[] {
          return optionsSolid();
        },
      };
    return (
      <div class="field-block">
        <span>{properties.label}</span>
        <SelectField
          ariaLabel={properties.label}
          autoFocus
          freeText
          listboxLabel={properties.suggestionsLabel ?? "Name suggestions"}
          onChange={(value): void => {
            properties.onChange(String(value));
          }}
          onDeleteOption={createDeleteOptionHandlerSolid(context)}
          options={context.options}
          renderOptionAction={createOptionActionRendererSolid(context)}
          value={properties.value}
        />
      </div>
    );
  };

export default ShowcaseNameField;
