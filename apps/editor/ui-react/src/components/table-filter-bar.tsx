import {
  type Dispatch,
  type JSX,
  type ReactPortal,
  type RefObject,
  type SetStateAction,
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import AnchoredPopover from "./anchored-popover";
import ChipRemoveButton from "./chip-remove-button";
import type DomainTypes from "../types/domain";
import FilterFieldMenu from "./filter-field-menu";
import TagSuggestionsToggle from "./tag-suggestions-toggle";
import chooseLazy from "../lib/choose-lazy";
import { createPortal } from "react-dom";
import domTypeGuards from "../lib/dom-guards";
import filterCommitModeModule from "../lib/filter-commit-mode";
import listboxChromeModule from "../lib/listbox-chrome";
import tableColumnsModule from "../lib/table-columns";
import tableFilterChipsModule from "../lib/table-filter-chips";
import tableFiltersModule from "../lib/table-filters";
import tagsFieldModule from "./tags-field";
import useListboxNavigation from "../lib/use-listbox-navigation";

interface TagSuggestionPosition {
  readonly left: number;
  readonly top: number;
  readonly width: number;
}

interface UseFilterBarStateOptions {
  readonly defaultField: DomainTypes.FilterField;
  readonly tagNames: readonly string[];
}

interface CreateFilterBarBasicActionsOptions {
  readonly onConditionsChange: TableFilterBarProperties["onConditionsChange"];
  readonly state: FilterBarState;
}

interface UseFilterBarTagStateOptions {
  readonly actions: FilterBarBasicActions;
  readonly state: FilterBarState;
}

interface UseFilterBarChipUnitsOptions {
  readonly chipUnits: readonly FilterChipUnit[] | undefined;
  readonly conditions: readonly DomainTypes.FilterCondition[];
}

interface UseFilterBarChipPlanOptions {
  readonly availableWidth: number | undefined;
  readonly chipUnits: readonly FilterChipUnit[];
}

interface FilterBarEffectsOptions {
  readonly defaultField: DomainTypes.FilterField;
  readonly ref: LockedForwardedReference<TableFilterBarHandle>;
  readonly state: FilterBarState;
  readonly tagListVisible: boolean;
}

interface GuardVisibleFilterFieldOptions {
  readonly defaultField: DomainTypes.FilterField;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly state: FilterBarState;
}

interface SearchKeyDownContext {
  readonly commitFilterDraft: () => void;
  readonly handOffToRows: (
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
  ) => void;
  readonly onEscape?: () => void;
  readonly tagListOpen: boolean;
  readonly tagNavigation: ReturnType<typeof useListboxNavigation>;
  readonly tagsField: boolean;
  readonly toggleCommitMode: () => void;
}

interface CreateFilterBarActionsOptions {
  readonly basicActions: FilterBarBasicActions;
  readonly hasRows: boolean;
  readonly onConditionsChange: TableFilterBarProperties["onConditionsChange"];
  readonly onEscape?: TableFilterBarProperties["onEscape"];
  readonly onFirstRow?: () => void;
  readonly state: FilterBarState;
  readonly tagNavigation: ReturnType<typeof useListboxNavigation>;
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

interface ModeButtonProperties {
  readonly onClick: () => void;
  readonly onMouseDown: (
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly title: string;
}

interface ModeView {
  readonly flipButtonName: string;
  readonly modeButtonName: string;
  readonly modeButtonProps: ModeButtonProperties;
}

interface ResolveModeViewOptions {
  readonly commitMode: ReturnType<typeof loadFilterCommitMode>;
  readonly toggleCommitMode: () => void;
}

interface FilterModeStatusProperties {
  readonly commitMode: ReturnType<typeof loadFilterCommitMode>;
  readonly filterDraft: string;
  readonly modeView: ModeView;
  readonly rangeRefused: boolean;
}

interface FilterEmptyHintProperties {
  readonly commitMode: ReturnType<typeof loadFilterCommitMode>;
}

interface FilterChipRowProperties {
  readonly clearAllFilters: () => void;
  readonly hiddenChipUnits: readonly FilterChipUnit[];
  readonly popoverClassName: string;
  readonly renderChipUnit: (chip: FilterChipUnit) => LockedReactNode;
  readonly visibleChipUnits: readonly FilterChipUnit[];
}

interface FilterHiddenChipsPopoverProperties {
  readonly hiddenChipUnits: readonly FilterChipUnit[];
  readonly popoverClassName: string;
  readonly renderChipUnit: (chip: FilterChipUnit) => LockedReactNode;
}

interface TagSuggestionOptionProperties {
  readonly highlighted: boolean;
  readonly index: number;
  readonly onHighlight: (index: number) => void;
  readonly onPick: (tag: string) => void;
  readonly scrollOptionIntoView: (
    element: LockedHTMLElement | null | undefined,
  ) => void;
  readonly tag: string;
  readonly trimmedTagDraft: string;
}

interface TagSuggestionDropdownProperties {
  readonly onHighlight: (index: number) => void;
  readonly onPick: (tag: string) => void;
  readonly popoverClassName: string;
  readonly scrollOptionIntoView: (
    element: LockedHTMLElement | null | undefined,
  ) => void;
  readonly tagMatches: readonly string[];
  readonly tagSuggestionIndex: number;
  readonly tagSuggestionListRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly trimmedTagDraft: string;
  readonly visibleTagSuggestionPosition: TagSuggestionPosition | undefined;
}

// Column keys are arbitrary strings; the filter helpers index a field-label
// Map, so a key is read as a filter field exactly as it was before strictness.
const { HighlightMatch, rankTagSuggestions } = tagsFieldModule,
  { ariaControlsFor, highlightedClassName, optionRefFor } = listboxChromeModule,
  {
    commitConditions,
    defaultFilterField,
    filterFieldLabel,
    filterPlaceholderFor,
    maxRangeValues,
    parseFilterInput,
  } = tableFiltersModule,
  {
    commitModeLabel,
    loadFilterCommitMode,
    otherCommitMode,
    saveFilterCommitMode,
  } = filterCommitModeModule,
  { computeFilterChipPlan, filterChipUnits } = tableFilterChipsModule,
  { tagsColumnKey } = tableColumnsModule,
  negatedPrefix = function negatedPrefix(isNegated: boolean): string {
    if (isNegated) {
      return "!";
    }
    return "";
  },
  negatedChipLabel = function negatedChipLabel(isNegated: boolean): string {
    if (isNegated) {
      return "not ";
    }
    return "";
  },
  negatedChipClassName = function negatedChipClassName(
    isNegated: boolean,
  ): string {
    if (isNegated) {
      return " table-filter-chip--negated";
    }
    return "";
  },
  parseEditedConditionDraft = function parseEditedConditionDraft(raw: string): {
    negated: boolean;
    value: string;
  } {
    if (raw.startsWith("!")) {
      return { negated: true, value: raw.slice(1).trim() };
    }
    return { negated: false, value: raw.trim() };
  },
  popoverExtraClassName = function popoverExtraClassName(name: string): string {
    if (name) {
      return ` ${name}`;
    }
    return "";
  },
  moreFilterCountSuffix = function moreFilterCountSuffix(
    count: number,
  ): string {
    if (count === 1) {
      return "";
    }
    return "s";
  },
  moreFilterOpenClassName = function moreFilterOpenClassName(
    isOpen: boolean,
  ): string {
    if (isOpen) {
      return " table-filter-more--open";
    }
    return "";
  },
  resolveAriaAutocomplete = function resolveAriaAutocomplete(
    filterField: DomainTypes.FilterField,
  ): "list" | undefined {
    if (filterField === tagsColumnKey) {
      return "list";
    }
    return undefined;
  },
  resolveInputBlur = function resolveInputBlur(
    filterField: DomainTypes.FilterField,
    closeTagSuggestions: () => void,
  ): (() => void) | undefined {
    if (filterField === tagsColumnKey) {
      return () => {
        closeTagSuggestions();
      };
    }
    return undefined;
  },
  resolveModeView = function resolveModeView({
    commitMode,
    toggleCommitMode,
  }: ResolveModeViewOptions): ModeView {
    const nextModeLabel = commitModeLabel(otherCommitMode(commitMode)),
      modeButtonName = `Switch commit mode to ${nextModeLabel} (currently ${commitModeLabel(commitMode)})`,
      flipButtonName = `Flip: switch commit mode to ${nextModeLabel} (currently ${commitModeLabel(commitMode)})`,
      modeButtonTitle = `Click or Shift+Enter to switch to ${nextModeLabel}`;

    return {
      flipButtonName,
      modeButtonName,
      modeButtonProps: {
        onClick: toggleCommitMode,
        onMouseDown: (
          event: LockedReactMouseEvent<LockedHTMLButtonElement>,
        ): void => {
          event.preventDefault();
        },
        title: modeButtonTitle,
      },
    };
  },
  doesHandleTagFieldArrow = function doesHandleTagFieldArrow(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    context: SearchKeyDownContext,
  ): boolean {
    if (
      !context.tagsField ||
      event.shiftKey ||
      (event.key !== "ArrowDown" && event.key !== "ArrowUp")
    ) {
      return false;
    }

    if (!context.tagNavigation.handleKeyDown(event)) {
      // A closed list only opens downward; the upward press still stays in
      // The field.
      event.preventDefault();
    }
    return true;
  },
  doesHandleShiftEnter = function doesHandleShiftEnter(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    toggleCommitMode: () => void,
  ): boolean {
    if (event.key !== "Enter" || !event.shiftKey) {
      return false;
    }

    event.preventDefault();
    if (!event.repeat) {
      toggleCommitMode();
    }
    return true;
  },
  doesHandleEnterKey = function doesHandleEnterKey(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    context: SearchKeyDownContext,
  ): boolean {
    if (event.key !== "Enter") {
      return false;
    }

    if (context.tagNavigation.handleKeyDown(event)) {
      return true;
    }

    event.preventDefault();
    context.commitFilterDraft();
    return true;
  },
  doesHandleTagEscapeKey = function doesHandleTagEscapeKey(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    context: SearchKeyDownContext,
  ): boolean {
    if (!context.tagListOpen || event.key !== "Escape") {
      return false;
    }
    return context.tagNavigation.handleKeyDown(event);
  },
  doesHandleArrowDownKey = function doesHandleArrowDownKey(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    handOffToRows: (
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ) => void,
  ): boolean {
    if (event.key !== "ArrowDown" || event.shiftKey) {
      return false;
    }

    // Plain Down hands off to the first row; Shift+Down stays in the field.
    handOffToRows(event);
    return true;
  },
  handleEscapeKey = function handleEscapeKey(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    onEscape: (() => void) | undefined,
    handOffToRows: (
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ) => void,
  ): void {
    if (event.key !== "Escape") {
      return;
    }

    // A dialog-owned bar dismisses the dialog from its own field; the Table
    // Hands the cursor to the first row instead.
    if (onEscape) {
      event.preventDefault();
      event.stopPropagation();
      onEscape();
      return;
    }

    // Escape leaves the field without clearing the draft or reaching the
    // Table's row/anchor Escape handling. Like ArrowDown, it lands on the
    // First row so the table has a visible cursor to continue from.
    event.stopPropagation();
    handOffToRows(event);
  },
  handleSearchKeyInput = function handleSearchKeyInput(
    event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    context: SearchKeyDownContext,
  ): void {
    const isHandled =
      doesHandleTagFieldArrow(event, context) ||
      doesHandleShiftEnter(event, context.toggleCommitMode) ||
      doesHandleEnterKey(event, context) ||
      doesHandleTagEscapeKey(event, context) ||
      doesHandleArrowDownKey(event, context.handOffToRows);

    if (isHandled) {
      return;
    }

    handleEscapeKey(event, context.onEscape, context.handOffToRows);
  },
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
  },
  FilterModeStatusIcon = function FilterModeStatusIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        className="table-filter-mode-icon"
        fill="none"
        focusable="false"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.6"
        viewBox="0 0 12 12"
      >
        <path d="M1 4h8.5L7.5 2M11 8H2.5L4.5 10" />
      </svg>
    );
  },
  TableSearchIcon = function TableSearchIcon(): JSX.Element {
    return (
      <svg
        aria-hidden="true"
        className="table-search-icon"
        fill="none"
        focusable="false"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.9"
        viewBox="0 0 24 24"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
    );
  },
  FilterModeStatus = function FilterModeStatus({
    commitMode,
    filterDraft,
    modeView,
    rangeRefused,
  }: FilterModeStatusProperties): JSX.Element {
    if (rangeRefused) {
      return (
        <span className="table-filter-note" role="status">
          Up to {maxRangeValues} values per range
        </span>
      );
    }
    if (filterDraft.trim()) {
      return (
        <span className="table-filter-enter">
          <kbd className="table-search-hint">⏎</kbd> {commitMode}
          <span aria-hidden="true">·</span>
          <button
            aria-label={modeView.flipButtonName}
            className="table-filter-mode"
            type="button"
            {...modeView.modeButtonProps}
          >
            flip
          </button>
          <kbd className="table-search-hint">⇧⏎</kbd>
        </span>
      );
    }
    return (
      <>
        <button
          aria-label={modeView.modeButtonName}
          className="table-filter-mode"
          type="button"
          {...modeView.modeButtonProps}
        >
          <FilterModeStatusIcon />
          {commitMode}
        </button>
        <kbd className="table-search-hint">/</kbd>
      </>
    );
  },
  FilterEmptyHint = function FilterEmptyHint({
    commitMode,
  }: FilterEmptyHintProperties): JSX.Element {
    let content = <span>New values replace every filter</span>;
    if (commitMode === "add") {
      content = (
        <span>
          Pick a field, type, press <kbd>⏎</kbd>. Same field ORs, different
          fields AND.
        </span>
      );
    }
    return <p className="table-filter-hint">{content}</p>;
  },
  FilterHiddenChipsPopover = function FilterHiddenChipsPopover({
    hiddenChipUnits,
    popoverClassName,
    renderChipUnit,
  }: FilterHiddenChipsPopoverProperties): JSX.Element {
    return (
      <AnchoredPopover
        panelClass={`table-filter-chips--popover${popoverExtraClassName(popoverClassName)}`}
        initialFocus={(panel) =>
          panel.querySelector("button:not([disabled])") ?? undefined
        }
        panelLabel="More filters"
        renderTrigger={({ open, triggerProps }) => {
          const suffix = moreFilterCountSuffix(hiddenChipUnits.length);
          return (
            <button
              {...triggerProps}
              aria-label={`+${hiddenChipUnits.length} more filter${suffix}`}
              className={`table-filter-more${moreFilterOpenClassName(open)}`}
              title={`Show the other ${hiddenChipUnits.length} filter${suffix}`}
              type="button"
            >
              +{hiddenChipUnits.length}
            </button>
          );
        }}
      >
        {hiddenChipUnits.map((unit) => renderChipUnit(unit))}
      </AnchoredPopover>
    );
  },
  FilterChipRow = function FilterChipRow({
    clearAllFilters,
    hiddenChipUnits,
    popoverClassName,
    renderChipUnit,
    visibleChipUnits,
  }: FilterChipRowProperties): JSX.Element {
    return (
      <div className="table-filter-chips">
        {visibleChipUnits.map((unit) => renderChipUnit(unit))}
        {hiddenChipUnits.length > 0 && (
          <FilterHiddenChipsPopover
            hiddenChipUnits={hiddenChipUnits}
            popoverClassName={popoverClassName}
            renderChipUnit={renderChipUnit}
          />
        )}
        <button
          className="table-filter-clear-all"
          onClick={clearAllFilters}
          type="button"
        >
          Clear all
        </button>
      </div>
    );
  },
  TagSuggestionOption = function TagSuggestionOption({
    highlighted,
    index,
    onHighlight,
    onPick,
    scrollOptionIntoView,
    tag,
    trimmedTagDraft,
  }: TagSuggestionOptionProperties): JSX.Element {
    return (
      <button
        aria-selected={highlighted}
        className={`tags-filter-option${highlightedClassName(highlighted)}`}
        onClick={() => {
          onPick(tag);
        }}
        onMouseDown={(
          event: LockedReactMouseEvent<LockedHTMLButtonElement>,
        ) => {
          event.preventDefault();
        }}
        onMouseEnter={() => {
          onHighlight(index);
        }}
        ref={optionRefFor(highlighted, scrollOptionIntoView)}
        role="option"
        type="button"
      >
        <HighlightMatch query={trimmedTagDraft} text={tag} />
      </button>
    );
  },
  TagSuggestionDropdown = function TagSuggestionDropdown({
    onHighlight,
    onPick,
    popoverClassName,
    scrollOptionIntoView,
    tagMatches,
    tagSuggestionIndex,
    tagSuggestionListRef,
    trimmedTagDraft,
    visibleTagSuggestionPosition,
  }: TagSuggestionDropdownProperties): ReactPortal {
    return createPortal(
      <div
        aria-label="Tag suggestions"
        className={`tags-filter-dropdown${popoverExtraClassName(popoverClassName)}`}
        id="table-filter-tag-suggestions"
        ref={(element: LockedHTMLDivElement | null): void => {
          Reflect.set(tagSuggestionListRef, "current", element);
        }}
        role="listbox"
        style={{
          left: visibleTagSuggestionPosition?.left,
          top: visibleTagSuggestionPosition?.top,
          width: visibleTagSuggestionPosition?.width,
        }}
      >
        {tagMatches.map((tag, index) => {
          const returnValue = (
            <TagSuggestionOption
              highlighted={index === tagSuggestionIndex}
              index={index}
              key={tag}
              onHighlight={onHighlight}
              onPick={onPick}
              scrollOptionIntoView={scrollOptionIntoView}
              tag={tag}
              trimmedTagDraft={trimmedTagDraft}
            />
          );
          return returnValue;
        })}
        {tagMatches.length === 0 && (
          <div
            className="muted"
            style={{ fontSize: "0.82rem", padding: "6px 8px" }}
          >
            No matching tags.
          </div>
        )}
      </div>,
      document.body,
    );
  },
  useFilterBarState = function useFilterBarState({
    defaultField,
    tagNames,
  }: UseFilterBarStateOptions): {
    commitMode: "replace" | "add";
    conditionDraft: string;
    editingConditionId: string | undefined;
    fieldRef: RefObject<HTMLDivElement | null>;
    filterDraft: string;
    filterField: DomainTypes.FilterField;
    filterInputId: string;
    modeAnnouncement: string;
    rangeRefused: boolean;
    searchInputRef: RefObject<HTMLInputElement | null>;
    setCommitMode: Dispatch<SetStateAction<"replace" | "add">>;
    setConditionDraft: Dispatch<SetStateAction<string>>;
    setEditingConditionId: Dispatch<SetStateAction<string | undefined>>;
    setFilterDraft: Dispatch<SetStateAction<string>>;
    setFilterField: Dispatch<SetStateAction<DomainTypes.FilterField>>;
    setModeAnnouncement: Dispatch<SetStateAction<string>>;
    setRangeRefused: Dispatch<SetStateAction<boolean>>;
    setTagSuggestionIndex: Dispatch<SetStateAction<number>>;
    setTagSuggestionOpen: Dispatch<SetStateAction<boolean>>;
    setTagSuggestionPosition: Dispatch<
      SetStateAction<TagSuggestionPosition | undefined>
    >;
    tagMatches: readonly string[];
    tagSuggestionIndex: number;
    tagSuggestionListRef: RefObject<HTMLDivElement | null>;
    tagSuggestionOpen: boolean;
    tagSuggestionPosition: TagSuggestionPosition | undefined;
  } {
    const [filterField, setFilterField] =
        useState<DomainTypes.FilterField>(defaultField),
      [filterDraft, setFilterDraft] = useState(""),
      [rangeRefused, setRangeRefused] = useState(false),
      [tagSuggestionOpen, setTagSuggestionOpen] = useState(false),
      [tagSuggestionIndex, setTagSuggestionIndex] = useState(-1),
      [tagSuggestionPosition, setTagSuggestionPosition] = useState<
        TagSuggestionPosition | undefined
      >(),
      [editingConditionId, setEditingConditionId] = useState<
        string | undefined
      >(),
      [conditionDraft, setConditionDraft] = useState(""),
      [commitMode, setCommitMode] = useState(loadFilterCommitMode),
      [modeAnnouncement, setModeAnnouncement] = useState(""),
      searchInputReference = useRef<HTMLInputElement | null>(null),
      fieldReference = useRef<HTMLDivElement | null>(null),
      tagSuggestionListReference = useRef<HTMLDivElement | null>(null),
      // Browsers (and their autofill heuristics) want a field to carry an id or a
      // Name; two filter bars can be mounted at once — the table's and the
      // Showcase picker's — so the id has to be per instance.
      filterInputId = useId(),
      tagMatches = useMemo(() => {
        const returnValue = rankTagSuggestions({
          query: filterDraft,
          selectedKeys: new Set(),
          vocabulary: tagNames,
        });
        return returnValue;
      }, [filterDraft, tagNames]);

    return {
      commitMode,
      conditionDraft,
      editingConditionId,
      fieldRef: fieldReference,
      filterDraft,
      filterField,
      filterInputId,
      modeAnnouncement,
      rangeRefused,
      searchInputRef: searchInputReference,
      setCommitMode,
      setConditionDraft,
      setEditingConditionId,
      setFilterDraft,
      setFilterField,
      setModeAnnouncement,
      setRangeRefused,
      setTagSuggestionIndex,
      setTagSuggestionOpen,
      setTagSuggestionPosition,
      tagMatches,
      tagSuggestionIndex,
      tagSuggestionListRef: tagSuggestionListReference,
      tagSuggestionOpen,
      tagSuggestionPosition,
    };
  },
  createFilterBarBasicActions = function createFilterBarBasicActions({
    onConditionsChange,
    state,
  }: CreateFilterBarBasicActionsOptions): {
    closeTagSuggestions: () => void;
    commitFilterDraft: (raw?: string) => void;
    openTagSuggestions: (index?: number) => void;
    pickTagSuggestion: (tag: string) => void;
    toggleCommitMode: () => void;
  } {
    const closeTagSuggestions = function closeTagSuggestions(): void {
        state.setTagSuggestionOpen(false);
        state.setTagSuggestionIndex(-1);
      },
      commitFilterDraft = function commitFilterDraft(
        raw: string = state.filterDraft,
      ): void {
        // Commit is explicit: Enter turns the field text into chips through the
        // Latched mode. Replace (the default) clears every existing chip and commits
        // Only the new values; Add widens the same-field OR and keeps the other
        // Fields. A range wider than the cap refuses the commit and keeps the draft,
        // So the reader can shorten it instead of losing it.
        const { conditions: parsed, tooWide } = parseFilterInput(
          state.filterField,
          raw,
        );

        if (tooWide) {
          state.setRangeRefused(true);
          return;
        }

        state.setRangeRefused(false);

        if (parsed.length === 0) {
          return;
        }

        onConditionsChange((current) =>
          commitConditions(current, parsed, state.commitMode),
        );
        state.setFilterDraft("");
        closeTagSuggestions();
      },
      // Flipping is sticky and does not commit: the draft and the tag list stay,
      // And focus returns to the input so typing can continue without a click.
      toggleCommitMode = function toggleCommitMode(): void {
        const nextMode = otherCommitMode(state.commitMode);
        state.setCommitMode(nextMode);
        saveFilterCommitMode(nextMode);
        state.setModeAnnouncement(`Commit mode: ${commitModeLabel(nextMode)}`);
        state.searchInputRef.current?.focus();
      },
      openTagSuggestions = function openTagSuggestions(index = -1): void {
        state.setTagSuggestionOpen(true);
        state.setTagSuggestionIndex(index);
      },
      // A suggestion fills the Tags chip directly. Unknown tags are not offered
      // Here: creating one is the note editor's job.
      pickTagSuggestion = function pickTagSuggestion(tag: string): void {
        commitFilterDraft(tag);
        // The option that was clicked unmounts with the list, so focus falls to
        // The body; hand it back to the field. If the click already moved focus
        // To another control (the field menu, say), leave it there.
        requestAnimationFrame(() => {
          const active = document.activeElement;

          if (!active || active === document.body) {
            state.searchInputRef.current?.focus();
          }
        });
      };

    return {
      closeTagSuggestions,
      commitFilterDraft,
      openTagSuggestions,
      pickTagSuggestion,
      toggleCommitMode,
    };
  },
  useFilterBarTagState = function useFilterBarTagState({
    actions,
    state,
  }: UseFilterBarTagStateOptions): {
    tagListVisible: boolean;
    tagNavigation: {
      readonly handleKeyDown: (
        event: LockedReactKeyboardEvent<LockedHTMLElement>,
      ) => boolean;
      readonly scrollOptionIntoView: (
        element?: LockedHTMLElement | null,
      ) => void;
    };
    trimmedTagDraft: string;
    visibleTagSuggestionPosition: TagSuggestionPosition | undefined;
  } {
    const tagNavigation = useListboxNavigation({
        closedArrow: "downOnly",
        highlighted: state.tagSuggestionIndex,
        isOpen: state.tagSuggestionOpen,
        onEscape: (event) => {
          event.stopPropagation();
          actions.closeTagSuggestions();
        },
        onOpen: (key) => {
          let value = -1;
          if (key === "ArrowDown" && state.tagMatches.length > 0) {
            value = 0;
          }
          actions.openTagSuggestions(value);
        },
        onPick: (index) => {
          actions.pickTagSuggestion(state.tagMatches[index]);
        },
        optionCount: state.tagMatches.length,
        setHighlighted: state.setTagSuggestionIndex,
      }),
      trimmedTagDraft = state.filterDraft.trim(),
      // The filter only suggests tags that some note already carries. Creating a
      // Tag belongs to the note editor, so the filter list has no create arm.
      tagListVisible =
        state.filterField === tagsColumnKey &&
        state.tagSuggestionOpen &&
        Boolean(state.tagSuggestionPosition),
      visibleTagSuggestionPosition = chooseLazy(
        tagListVisible,
        () => state.tagSuggestionPosition,
        (): undefined => {},
      );

    return {
      tagListVisible,
      tagNavigation,
      trimmedTagDraft,
      visibleTagSuggestionPosition,
    };
  },
  useFilterBarChipUnits = function useFilterBarChipUnits({
    chipUnits: chipUnitsProperty,
    conditions,
  }: UseFilterBarChipUnitsOptions): { chipUnits: readonly FilterChipUnit[] } {
    // The chips are one line. Each unit is one connector (or field label) plus
    // Its chip, in table order. The Table screen hands the list down so the row
    // It plans and the row it paints are the same list; a caller without a rail
    // (the showcase picker) builds its own.
    const chipUnits = useMemo<readonly FilterChipUnit[]>(
      () => chipUnitsProperty ?? filterChipUnits(conditions),
      [chipUnitsProperty, conditions],
    );

    return { chipUnits };
  },
  useFilterBarChipPlan = function useFilterBarChipPlan({
    availableWidth,
    chipUnits,
  }: UseFilterBarChipPlanOptions): {
    hiddenChipUnits: FilterChipUnit[];
    visibleChipUnits: FilterChipUnit[];
  } {
    const chipPlan = useMemo(
        () => computeFilterChipPlan(chipUnits, availableWidth ?? 0),
        [availableWidth, chipUnits],
      ),
      visibleChipUnits = chipUnits.slice(0, chipPlan.visibleCount),
      hiddenChipUnits = chipUnits.slice(chipPlan.visibleCount);

    return { hiddenChipUnits, visibleChipUnits };
  },
  // Keep the portalled tag suggestions anchored to the input as the viewport
  // Or a scrolling pane moves it, without layout reads inside scroll/resize
  // Event listeners.
  createResizeObserver = function createResizeObserver(
    onMove: () => void,
  ): ResizeObserver | undefined {
    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }
    return new ResizeObserver(onMove);
  },
  createIntersectionObserver = function createIntersectionObserver(
    onMove: () => void,
  ): IntersectionObserver | undefined {
    if (typeof IntersectionObserver === "undefined") {
      return undefined;
    }
    return new IntersectionObserver(onMove);
  },
  createTagSuggestionObservers = function createTagSuggestionObservers(
    input: LockedHTMLElement,
    updatePosition: () => void,
  ): () => void {
    const resizeObserver = createResizeObserver(updatePosition),
      intersectionObserver = createIntersectionObserver(updatePosition);
    resizeObserver?.observe(document.documentElement);
    intersectionObserver?.observe(domTypeGuards.requireElement(input));

    return () => {
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
    };
  },
  TAG_SUGGESTION_GAP = 6,
  TAG_SUGGESTION_MIN_WIDTH = 220,
  // eslint-disable-next-line eslint/max-statements -- Early-return guard adds a statement.
  useFilterBarEffects = function useFilterBarEffects({
    defaultField,
    ref,
    state: {
      fieldRef,
      filterField,
      searchInputRef,
      setConditionDraft,
      setEditingConditionId,
      setFilterDraft,
      setFilterField,
      setRangeRefused,
      setTagSuggestionIndex,
      setTagSuggestionOpen,
      setTagSuggestionPosition,
      tagSuggestionListRef,
      tagSuggestionOpen,
    },
    tagListVisible,
  }: FilterBarEffectsOptions): void {
    useImperativeHandle(ref, () => {
      const returnValue = {
        focus(): void {
          searchInputRef.current?.focus();
        },
        reset(): void {
          setFilterDraft("");
          setRangeRefused(false);
          setEditingConditionId(undefined);
          setConditionDraft("");
          setFilterField(defaultField);
          setTagSuggestionOpen(false);
          setTagSuggestionIndex(-1);
        },
      };
      return returnValue;
    });

    useEffect((): undefined | (() => void) => {
      if (filterField !== tagsColumnKey || !tagSuggestionOpen) {
        return undefined;
      }

      const input = searchInputRef.current;

      if (!input) {
        return undefined;
      }

      {
        const updatePosition = (): void => {
          const bounds = input.getBoundingClientRect();
          setTagSuggestionPosition({
            left: bounds.left,
            top: bounds.bottom + TAG_SUGGESTION_GAP,
            width: Math.max(bounds.width, TAG_SUGGESTION_MIN_WIDTH),
          });
        };

        updatePosition();
        return createTagSuggestionObservers(input, updatePosition);
      }
    }, [
      filterField,
      searchInputRef,
      setTagSuggestionPosition,
      tagSuggestionOpen,
    ]);

    useEffect((): undefined | (() => void) => {
      if (!tagListVisible) {
        return undefined;
      }

      const closeOnOutsidePress = (event: LockedDOMMouseEvent): void => {
        if (
          !(event.target instanceof Node) ||
          fieldRef.current?.contains(event.target) === true ||
          tagSuggestionListRef.current?.contains(event.target) === true
        ) {
          return;
        }

        setTagSuggestionOpen(false);
        setTagSuggestionIndex(-1);
      };

      document.addEventListener("mousedown", closeOnOutsidePress);
      return (): void => {
        document.removeEventListener("mousedown", closeOnOutsidePress);
      };
    }, [
      fieldRef,
      setTagSuggestionIndex,
      setTagSuggestionOpen,
      tagSuggestionListRef,
      tagListVisible,
    ]);

    const [previousFilterField, setPreviousFilterField] = useState(filterField);
    if (previousFilterField === filterField) {
      return;
    }

    setPreviousFilterField(filterField);
    if (filterField === tagsColumnKey) {
      return;
    }

    setTagSuggestionOpen(false);
    setTagSuggestionIndex(-1);
  },
  guardVisibleFilterField = function guardVisibleFilterField({
    defaultField,
    searchColumns,
    state,
  }: GuardVisibleFilterFieldOptions): void {
    // A hidden column must not keep filtering: the table drops its chips, and
    // The field picker falls back to the default field.
    const visibleFieldKeys = searchColumns
      .map((column) => column.key)
      .join(",");

    if (
      state.filterField !== "all" &&
      state.filterField !== defaultField &&
      !visibleFieldKeys.split(",").includes(state.filterField)
    ) {
      state.setFilterField(defaultField);
    }
  },
  createFilterBarActions = function createFilterBarActions({
    basicActions,
    hasRows,
    onConditionsChange,
    onEscape,
    onFirstRow,
    state,
    tagNavigation,
  }: CreateFilterBarActionsOptions): {
    clearAllFilters: () => void;
    handleSearchKeyDown: (
      event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
    ) => void;
    renderChipUnit: (chip: FilterChipUnit) => JSX.Element;
  } {
    const removeCondition = function removeCondition(id: string): void {
        onConditionsChange((current) =>
          current.filter((condition) => condition.id !== id),
        );
      },
      clearAllFilters = function clearAllFilters(): void {
        onConditionsChange([]);
      },
      startConditionEdit = function startConditionEdit(
        condition: DomainTypes.FilterCondition,
      ): void {
        state.setEditingConditionId(condition.id);
        state.setConditionDraft(
          `${negatedPrefix(condition.negated)}${condition.value}`,
        );
      },
      cancelConditionEdit = function cancelConditionEdit(): void {
        state.setEditingConditionId(undefined);
        state.setConditionDraft("");
      },
      commitConditionEdit = function commitConditionEdit(): void {
        if (state.editingConditionId == undefined) {
          return;
        }

        const id = state.editingConditionId,
          raw = state.conditionDraft.trim();
        state.setEditingConditionId(undefined);
        state.setConditionDraft("");

        onConditionsChange((current) => {
          const { negated, value } = parseEditedConditionDraft(raw);

          if (!value) {
            return current.filter((condition) => condition.id !== id);
          }

          return current.map((condition) => {
            if (condition.id === id) {
              return { ...condition, negated, value };
            }
            return condition;
          });
        });
      },
      handOffToRows = function handOffToRows(
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      ): void {
        event.preventDefault();

        if (hasRows) {
          onFirstRow?.();
        } else {
          event.currentTarget.blur();
        }
      },
      handleSearchKeyDown = function handleSearchKeyDown(
        event: LockedReactKeyboardEvent<LockedHTMLInputElement>,
      ): void {
        const isTagsField = state.filterField === tagsColumnKey;

        handleSearchKeyInput(event, {
          commitFilterDraft: basicActions.commitFilterDraft,
          handOffToRows,
          onEscape,
          // The tags list opens on demand: typing opens it, and so does a plain
          // Down. The other fields keep handing a plain Down to the first row.
          tagListOpen:
            isTagsField &&
            state.tagSuggestionOpen &&
            state.tagMatches.length > 0,
          tagNavigation,
          tagsField: isTagsField,
          toggleCommitMode: basicActions.toggleCommitMode,
        });
      },
      renderChipUnit = function renderChipUnit(
        chip: FilterChipUnit,
      ): JSX.Element {
        return (
          <FilterChipUnitView
            chip={chip}
            conditionDraft={state.conditionDraft}
            editingConditionId={state.editingConditionId}
            filterInputId={state.filterInputId}
            key={chip.condition.id}
            onCancelEdit={cancelConditionEdit}
            onChangeDraft={state.setConditionDraft}
            onCommitEdit={commitConditionEdit}
            onRemove={removeCondition}
            onStartEdit={startConditionEdit}
          />
        );
      };

    return { clearAllFilters, handleSearchKeyDown, renderChipUnit };
  },
  filterFieldNames: Readonly<Set<string>> = new Set([
    "all",
    "collection_name",
    "catalog_number",
    "denomination",
    "issue_date",
    "grading_company",
    "grade",
    "serial",
    "tags",
  ]),
  isFilterField = function isFilterField(
    value: string,
  ): value is DomainTypes.FilterField {
    return filterFieldNames.has(value);
  },
  asFilterField = function asFilterField(
    value: string,
  ): DomainTypes.FilterField {
    if (isFilterField(value)) {
      return value;
    }
    return defaultFilterField;
  },
  // The filter bar owns its draft. Typing, the field picker, tag suggestions and
  // Inline chip editing are local state, so a keystroke never re-renders the
  // Table body; only a committed chip reaches the table through
  // `onConditionsChange`.
  TableFilterBar = forwardRef<TableFilterBarHandle, TableFilterBarProperties>(
    function TableFilterBar(
      {
        availableWidth,
        chipUnits: chipUnitsProperty,
        conditions,
        defaultField = defaultFilterField,
        hasRows,
        onConditionsChange,
        onEscape,
        onFirstRow,
        popoverClassName = "",
        searchColumns,
        tagNames,
      },
      reference: LockedForwardedReference<TableFilterBarHandle>,
    ) {
      const state = useFilterBarState({ defaultField, tagNames }),
        basicActions = createFilterBarBasicActions({
          onConditionsChange,
          state,
        }),
        tagState = useFilterBarTagState({ actions: basicActions, state }),
        chipUnitsState = useFilterBarChipUnits({
          chipUnits: chipUnitsProperty,
          conditions,
        }),
        chipPlanState = useFilterBarChipPlan({
          availableWidth,
          chipUnits: chipUnitsState.chipUnits,
        }),
        filterPlaceholder = filterPlaceholderFor(state.filterField),
        ariaAutocomplete = resolveAriaAutocomplete(state.filterField),
        ariaControls = ariaControlsFor(
          tagState.tagListVisible,
          "table-filter-tag-suggestions",
        ),
        inputBlurHandler = resolveInputBlur(
          state.filterField,
          basicActions.closeTagSuggestions,
        ),
        actions = createFilterBarActions({
          basicActions,
          hasRows,
          onConditionsChange,
          onEscape,
          onFirstRow,
          state,
          tagNavigation: tagState.tagNavigation,
        }),
        modeView = resolveModeView({
          commitMode: state.commitMode,
          toggleCommitMode: basicActions.toggleCommitMode,
        });

      useFilterBarEffects({
        defaultField,
        ref: reference,
        state,
        tagListVisible: tagState.tagListVisible,
      });
      guardVisibleFilterField({ defaultField, searchColumns, state });

      return (
        <>
          <div
            className="table-search table-search--scoped"
            ref={state.fieldRef}
          >
            <TableSearchIcon />
            <FilterFieldMenu
              onChange={(field) => {
                state.setFilterField(asFilterField(field));
                state.searchInputRef.current?.focus();
              }}
              options={[
                { key: "all", label: filterFieldLabel("all") },
                ...searchColumns.map((column) => {
                  const returnValue = {
                    key: column.key,
                    label: filterFieldLabel(asFilterField(column.key)),
                  };
                  return returnValue;
                }),
              ]}
              popoverClassName={popoverClassName}
              value={state.filterField}
            />
            <span aria-hidden="true" className="table-search-divider" />
            <input
              aria-autocomplete={ariaAutocomplete}
              aria-controls={ariaControls}
              aria-label={`Filter ${filterFieldLabel(state.filterField)}`}
              autoComplete="off"
              className="table-search-input"
              id={state.filterInputId}
              name="filter"
              onBlur={inputBlurHandler}
              onChange={(
                event: LockedReactChangeEvent<LockedHTMLInputElement>,
              ) => {
                state.setFilterDraft(event.target.value);
                state.setRangeRefused(false);

                if (state.filterField === tagsColumnKey) {
                  basicActions.openTagSuggestions();
                }
              }}
              onKeyDown={actions.handleSearchKeyDown}
              placeholder={filterPlaceholder}
              ref={state.searchInputRef}
              type="search"
              value={state.filterDraft}
            />
            {state.filterField === tagsColumnKey && (
              <TagSuggestionsToggle
                extraClass="table-filter-tags-toggle"
                controlsId="table-filter-tag-suggestions"
                expanded={tagState.tagListVisible}
                onClick={() => {
                  if (state.tagSuggestionOpen) {
                    basicActions.closeTagSuggestions();
                  } else {
                    basicActions.openTagSuggestions();
                  }
                  state.searchInputRef.current?.focus();
                }}
                strokeWidth={2.4}
              />
            )}
            <FilterModeStatus
              commitMode={state.commitMode}
              filterDraft={state.filterDraft}
              modeView={modeView}
              rangeRefused={state.rangeRefused}
            />
          </div>
          {/* A mode flip moves focus back to the input, so the change needs its
            own polite announcement: the page never re-reads the button. */}
          <p
            aria-atomic="true"
            aria-live="polite"
            className="table-filter-mode-announcer"
          >
            {state.modeAnnouncement}
          </p>
          {tagState.tagListVisible && (
            <TagSuggestionDropdown
              onHighlight={state.setTagSuggestionIndex}
              onPick={basicActions.pickTagSuggestion}
              popoverClassName={popoverClassName}
              scrollOptionIntoView={tagState.tagNavigation.scrollOptionIntoView}
              tagMatches={state.tagMatches}
              tagSuggestionIndex={state.tagSuggestionIndex}
              tagSuggestionListRef={state.tagSuggestionListRef}
              trimmedTagDraft={tagState.trimmedTagDraft}
              visibleTagSuggestionPosition={
                tagState.visibleTagSuggestionPosition
              }
            />
          )}
          {chipUnitsState.chipUnits.length === 0 && (
            <FilterEmptyHint commitMode={state.commitMode} />
          )}
          {chipUnitsState.chipUnits.length > 0 && (
            <FilterChipRow
              clearAllFilters={actions.clearAllFilters}
              hiddenChipUnits={chipPlanState.hiddenChipUnits}
              popoverClassName={popoverClassName}
              renderChipUnit={actions.renderChipUnit}
              visibleChipUnits={chipPlanState.visibleChipUnits}
            />
          )}
        </>
      );
    },
  );

interface TableFilterBarHandle {
  readonly focus: () => void;
  readonly reset: () => void;
}

interface FilterChipUnit {
  readonly condition: DomainTypes.FilterCondition;
  readonly field: DomainTypes.FilterField;
  readonly groupIndex: number;
  readonly index: number;
  readonly label: string;
}

type ConditionsUpdater =
  | readonly DomainTypes.FilterCondition[]
  | ((
      current: readonly DomainTypes.FilterCondition[],
    ) => readonly DomainTypes.FilterCondition[]);

interface FilterBarState {
  readonly commitMode: "replace" | "add";
  readonly conditionDraft: string;
  readonly editingConditionId: string | undefined;
  readonly fieldRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly filterDraft: string;
  readonly filterField: DomainTypes.FilterField;
  readonly filterInputId: string;
  readonly modeAnnouncement: string;
  readonly rangeRefused: boolean;
  readonly searchInputRef: LockedReferenceObject<LockedHTMLInputElement | null>;
  readonly setCommitMode: Dispatch<SetStateAction<"replace" | "add">>;
  readonly setConditionDraft: Dispatch<SetStateAction<string>>;
  readonly setEditingConditionId: Dispatch<SetStateAction<string | undefined>>;
  readonly setFilterDraft: Dispatch<SetStateAction<string>>;
  readonly setFilterField: Dispatch<SetStateAction<DomainTypes.FilterField>>;
  readonly setModeAnnouncement: Dispatch<SetStateAction<string>>;
  readonly setRangeRefused: Dispatch<SetStateAction<boolean>>;
  readonly setTagSuggestionIndex: Dispatch<SetStateAction<number>>;
  readonly setTagSuggestionOpen: Dispatch<SetStateAction<boolean>>;
  readonly setTagSuggestionPosition: Dispatch<
    SetStateAction<TagSuggestionPosition | undefined>
  >;
  readonly tagMatches: readonly string[];
  readonly tagSuggestionIndex: number;
  readonly tagSuggestionListRef: LockedReferenceObject<LockedHTMLDivElement | null>;
  readonly tagSuggestionOpen: boolean;
  readonly tagSuggestionPosition: TagSuggestionPosition | undefined;
}

interface FilterBarBasicActions {
  readonly closeTagSuggestions: () => void;
  readonly commitFilterDraft: (raw?: string) => void;
  readonly openTagSuggestions: (index?: number) => void;
  readonly pickTagSuggestion: (tag: string) => void;
  readonly toggleCommitMode: () => void;
}

interface TableFilterBarProperties {
  readonly availableWidth?: number;
  readonly chipUnits?: readonly FilterChipUnit[];
  readonly conditions: readonly DomainTypes.FilterCondition[];
  readonly defaultField?: DomainTypes.FilterField;
  readonly hasRows: boolean;
  readonly onConditionsChange: (updater: ConditionsUpdater) => void;
  readonly onEscape?: () => void;
  readonly onFirstRow?: () => void;
  readonly popoverClassName?: string;
  readonly searchColumns: readonly DomainTypes.TableColumn[];
  readonly tagNames: readonly string[];
}

// eslint-disable-next-line import/no-named-export -- Named type export: the module default is its runtime value.
export type { TableFilterBarHandle };

export default TableFilterBar;
