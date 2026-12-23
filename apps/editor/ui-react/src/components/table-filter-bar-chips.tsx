import ChipRemoveButton from "./chip-remove-button";
import type DomainTypes from "../types/domain";
import type { JSX } from "react";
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
  FilterChipEditInput = function FilterChipEditInput({
    conditionDraft,
    field,
    filterInputId,
    onCancelEdit,
    onChangeDraft,
    onCommitEdit,
  }: FilterChipEditInputProperties): JSX.Element {
    return (
      <input
        aria-label={`Edit ${filterFieldLabel(field)} filter`}
        autoFocus
        className="table-filter-chip-input"
        id={`${filterInputId}-value`}
        name="filter value"
        onBlur={onCommitEdit}
        onChange={(event: LockedReactChangeEvent<LockedHTMLInputElement>) => {
          onChangeDraft(event.target.value);
        }}
        onFocus={(event: LockedReactFocusEvent<LockedHTMLInputElement>) => {
          event.currentTarget.select();
        }}
        onKeyDown={(
          event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
        ) => {
          if (event.key === "Enter") {
            event.preventDefault();
            onCommitEdit();
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            onCancelEdit();
          }
        }}
        value={conditionDraft}
      />
    );
  },
  FilterChipDisplay = function FilterChipDisplay({
    condition,
    field,
    onRemove,
    onStartEdit,
  }: FilterChipDisplayProperties): JSX.Element {
    const resolvedLabel = negatedChipLabel(condition.negated);

    return (
      <>
        {/* The chip clips a long value, so its tooltip carries the whole
            of it — and still says the chip is a control, which a bare
            value does not. */}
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
        <ChipRemoveButton
          label={`Remove ${filterFieldLabel(field)} ${resolvedLabel}${condition.value}`}
          onClick={() => {
            onRemove(condition.id);
          }}
        />
      </>
    );
  },
  FilterChipUnitView = function FilterChipUnitView({
    chip,
    conditionDraft,
    editingConditionId,
    filterInputId,
    onCancelEdit,
    onChangeDraft,
    onCommitEdit,
    onRemove,
    onStartEdit,
  }: FilterChipUnitViewProperties): JSX.Element {
    const { condition, field, groupIndex, index } = chip;

    return (
      <span className="table-filter-unit">
        {groupIndex > 0 && index === 0 && (
          <span className="table-filter-and">and</span>
        )}
        <FilterChipLead field={field} index={index} />
        <span
          className={`table-filter-chip${negatedChipClassName(condition.negated)}`}
        >
          {editingConditionId === condition.id && (
            <FilterChipEditInput
              conditionDraft={conditionDraft}
              field={field}
              filterInputId={filterInputId}
              onCancelEdit={onCancelEdit}
              onChangeDraft={onChangeDraft}
              onCommitEdit={onCommitEdit}
            />
          )}
          {editingConditionId !== condition.id && (
            <FilterChipDisplay
              condition={condition}
              field={field}
              onRemove={onRemove}
              onStartEdit={onStartEdit}
            />
          )}
        </span>
      </span>
    );
  };

export default FilterChipUnitView;
