import type { ComponentProps, JSX } from "react";
import ChipRemoveButton from "./chip-remove-button";
import type DomainTypes from "../types/domain";
import type TableFilterBarTypes from "./table-filter-bar.types";
import tableFilterBarHelpersModule from "./table-filter-bar-helpers";
import tableFiltersModule from "../lib/table-filters";

type FilterChipUnit = TableFilterBarTypes["filterChipUnit"];

interface FilterChipLeadProperties {
  readonly field: DomainTypes.FilterField;
  readonly index: number;
}

interface FilterChipEditInputProperties {
  readonly conditionDraft: string;
  readonly field: DomainTypes.FilterField;
  readonly filterInputId: string;
  readonly onCancelEdit: () => void;
  readonly onChangeDraft: (value: string) => void;
  readonly onCommitEdit: () => void;
}

interface FilterChipDisplayProperties {
  readonly condition: DomainTypes.FilterCondition;
  readonly field: DomainTypes.FilterField;
  readonly onRemove: (id: string) => void;
  readonly onStartEdit: (condition: DomainTypes.FilterCondition) => void;
}

interface FilterChipBodyProperties {
  readonly field: DomainTypes.FilterField;
  readonly properties: FilterChipUnitViewProperties;
}

interface FilterChipEditButtonProperties {
  readonly condition: DomainTypes.FilterCondition;
  readonly field: DomainTypes.FilterField;
  readonly onStartEdit: (condition: DomainTypes.FilterCondition) => void;
}

interface FilterChipUnitViewProperties {
  readonly chip: FilterChipUnit;
  readonly conditionDraft: string;
  readonly editingConditionId: string | undefined;
  readonly filterInputId: string;
  readonly onCancelEdit: () => void;
  readonly onChangeDraft: (value: string) => void;
  readonly onCommitEdit: () => void;
  readonly onRemove: (id: string) => void;
  readonly onStartEdit: (condition: DomainTypes.FilterCondition) => void;
}

type InputAttributes = Omit<ComponentProps<"input">, "children" | "className">;

const { filterFieldLabel } = tableFiltersModule,
  { negatedChipClassName, negatedChipLabel } = tableFilterBarHelpersModule,
  FilterChipLead = function FilterChipLead({
    field,
    index,
  }: FilterChipLeadProperties): JSX.Element {
    if (index > 0) {
      return <span className="table-filter-or">or</span>;
    }
    return (
      <span className="table-filter-facet-label">
        {filterFieldLabel(field)}
      </span>
    );
  },
  createDraftChangeHandler = function createDraftChangeHandler(
    onChangeDraft: (value: string) => void,
  ): (event: LockedReactChangeEvent<LockedHTMLInputElement>) => void {
    return (event): void => {
      onChangeDraft(event.target.value);
    };
  },
  createFocusSelectHandler = function createFocusSelectHandler(): (
    event: LockedReactFocusEvent<LockedHTMLInputElement>,
  ) => void {
    return (event): void => {
      event.currentTarget.select();
    };
  },
  createEditKeyDownHandler = function createEditKeyDownHandler(
    onCommitEdit: () => void,
    onCancelEdit: () => void,
  ): (event: LockedReactKeyboardEvent<LockedHTMLInputElement>) => void {
    return (event): void => {
      if (event.key === "Enter") {
        event.preventDefault();
        onCommitEdit();
      } else if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCancelEdit();
      }
    };
  },
  editInputAttributes = function editInputAttributes(
    properties: FilterChipEditInputProperties,
  ): InputAttributes {
    return {
      "aria-label": `Edit ${filterFieldLabel(properties.field)} filter`,
      autoFocus: true,
      id: `${properties.filterInputId}-value`,
      name: "filter value",
      onBlur: properties.onCommitEdit,
      onChange: createDraftChangeHandler(properties.onChangeDraft),
      onFocus: createFocusSelectHandler(),
      onKeyDown: createEditKeyDownHandler(
        properties.onCommitEdit,
        properties.onCancelEdit,
      ),
      value: properties.conditionDraft,
    };
  },
  FilterChipEditInput = function FilterChipEditInput(
    properties: FilterChipEditInputProperties,
  ): JSX.Element {
    const attributes = editInputAttributes(properties);
    return <input {...attributes} className="table-filter-chip-input" />;
  },
  FilterChipEditButton = function FilterChipEditButton({
    condition,
    field,
    onStartEdit,
  }: FilterChipEditButtonProperties): JSX.Element {
    return (
      <button
        aria-label={`Edit ${filterFieldLabel(field)} filter ${condition.value}`}
        className="table-filter-chip-value"
        onClick={() => {
          onStartEdit(condition);
        }}
        title={`Edit ${filterFieldLabel(field)} filter: ${condition.value}`}
        type="button"
      >
        {condition.negated && "!"}
        {condition.value}
      </button>
    );
  },
  FilterChipDisplay = function FilterChipDisplay(
    properties: FilterChipDisplayProperties,
  ): JSX.Element {
    const resolvedLabel = negatedChipLabel(properties.condition.negated);
    return (
      <>
        <FilterChipEditButton
          condition={properties.condition}
          field={properties.field}
          onStartEdit={properties.onStartEdit}
        />
        <ChipRemoveButton
          label={`Remove ${filterFieldLabel(properties.field)} ${resolvedLabel}${properties.condition.value}`}
          onClick={() => {
            properties.onRemove(properties.condition.id);
          }}
        />
      </>
    );
  },
  filterChipDisplayProperties = function filterChipDisplayProperties(
    properties: FilterChipUnitViewProperties,
    field: DomainTypes.FilterField,
  ): FilterChipDisplayProperties {
    return {
      condition: properties.chip.condition,
      field,
      onRemove: properties.onRemove,
      onStartEdit: properties.onStartEdit,
    };
  },
  FilterChipBody = function FilterChipBody({
    field,
    properties,
  }: FilterChipBodyProperties): JSX.Element {
    const { condition } = properties.chip;
    return (
      <span
        className={`table-filter-chip${negatedChipClassName(condition.negated)}`}
      >
        {properties.editingConditionId === condition.id && (
          <FilterChipEditInput {...properties} field={field} />
        )}
        {properties.editingConditionId !== condition.id && (
          <FilterChipDisplay
            {...filterChipDisplayProperties(properties, field)}
          />
        )}
      </span>
    );
  },
  FilterChipUnitView = function FilterChipUnitView(
    properties: FilterChipUnitViewProperties,
  ): JSX.Element {
    const { field, groupIndex, index } = properties.chip;
    return (
      <span className="table-filter-unit">
        {groupIndex > 0 && index === 0 && (
          <span className="table-filter-and">and</span>
        )}
        <FilterChipLead field={field} index={index} />
        <FilterChipBody field={field} properties={properties} />
      </span>
    );
  };

export default FilterChipUnitView;
