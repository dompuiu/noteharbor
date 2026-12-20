import {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ButtonHTMLAttributes,
  KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import type {
  FilterCondition,
  FilterField,
  TableColumn,
} from "../types/domain";
import { AnchoredPopover } from "./AnchoredPopover";
import { ChipRemoveButton } from "./ChipRemoveButton";
import { FilterFieldMenu } from "./FilterFieldMenu";
import { HighlightMatch, rankTagSuggestions } from "./TagsField";
import { TagSuggestionsToggle } from "./TagSuggestionsToggle";
import { tagsColumnKey } from "../lib/tableColumns";
import { useListboxNavigation } from "../lib/useListboxNavigation";
import {
  computeFilterChipPlan,
  filterChipUnits,
} from "../lib/tableFilterChips";
import {
  commitModeLabel,
  loadFilterCommitMode,
  otherCommitMode,
  saveFilterCommitMode,
} from "../lib/filterCommitMode";
import {
  commitConditions,
  defaultFilterField,
  filterFieldLabel,
  filterPlaceholderFor,
  maxRangeValues,
  parseFilterInput,
} from "../lib/tableFilters";

// Column keys are arbitrary strings; the filter helpers index a field-label
// Map, so a key is read as a filter field exactly as it was before strictness.
const asFilterField = function asFilterField(value: string): FilterField {
    return value as FilterField;
  },
  TAG_SUGGESTION_GAP = 6,
  TAG_SUGGESTION_MIN_WIDTH = 220,
  // The filter bar owns its draft. Typing, the field picker, tag suggestions and
  // Inline chip editing are local state, so a keystroke never re-renders the
  // Table body; only a committed chip reaches the table through
  // `onConditionsChange`.
  TableFilterBar = forwardRef<TableFilterBarHandle, TableFilterBarProps>(
    function TableFilterBar(
      {
        availableWidth = null,
        chipUnits: chipUnitsProp = null,
        conditions,
        defaultField = defaultFilterField,
        hasRows,
        onConditionsChange,
        onEscape = null,
        onFirstRow,
        popoverClassName = "",
        searchColumns,
        tagNames,
      },
      ref,
    ) {
      const [filterField, setFilterField] = useState<FilterField>(defaultField),
        [filterDraft, setFilterDraft] = useState(""),
        [rangeRefused, setRangeRefused] = useState(false),
        [tagSuggestionOpen, setTagSuggestionOpen] = useState(false),
        [tagSuggestionIndex, setTagSuggestionIndex] = useState(-1),
        [tagSuggestionPosition, setTagSuggestionPosition] = useState<{
          top: number;
          left: number;
          width: number;
        } | null>(null),
        [editingConditionId, setEditingConditionId] = useState<string | null>(
          null,
        ),
        [conditionDraft, setConditionDraft] = useState(""),
        [commitMode, setCommitMode] = useState(loadFilterCommitMode),
        [modeAnnouncement, setModeAnnouncement] = useState(""),
        searchInputRef = useRef<HTMLInputElement | null>(null),
        fieldRef = useRef<HTMLDivElement | null>(null),
        tagSuggestionListRef = useRef<HTMLDivElement | null>(null),
        // Browsers (and their autofill heuristics) want a field to carry an id or a
        // Name; two filter bars can be mounted at once — the table's and the
        // Showcase picker's — so the id has to be per instance.
        filterInputId = useId(),
        tagMatches = useMemo(
          () => rankTagSuggestions(tagNames, new Set(), filterDraft),
          [filterDraft, tagNames],
        );
      // Commit is explicit: Enter turns the field text into chips through the
      // Latched mode. Replace (the default) clears every existing chip and commits
      // Only the new values; Add widens the same-field OR and keeps the other
      // Fields. A range wider than the cap refuses the commit and keeps the draft,
      // So the reader can shorten it instead of losing it.
      let commitFilterDraft = function commitFilterDraft(
          raw: string = filterDraft,
        ) {
          const { conditions: parsed, tooWide } = parseFilterInput(
            filterField,
            raw,
          );

          if (tooWide) {
            setRangeRefused(true);
            return;
          }

          setRangeRefused(false);

          if (parsed.length === 0) {
            return;
          }

          onConditionsChange((current) =>
            commitConditions(current, parsed, commitMode),
          );
          setFilterDraft("");
          closeTagSuggestions();
        },
        // Flipping is sticky and does not commit: the draft and the tag list stay,
        // And focus returns to the input so typing can continue without a click.
        toggleCommitMode = function toggleCommitMode() {
          const nextMode = otherCommitMode(commitMode);
          setCommitMode(nextMode);
          saveFilterCommitMode(nextMode);
          setModeAnnouncement(`Commit mode: ${commitModeLabel(nextMode)}`);
          searchInputRef.current?.focus();
        },
        openTagSuggestions = function openTagSuggestions(index = -1) {
          setTagSuggestionOpen(true);
          setTagSuggestionIndex(index);
        },
        closeTagSuggestions = function closeTagSuggestions() {
          setTagSuggestionOpen(false);
          setTagSuggestionIndex(-1);
        },
        // A suggestion fills the Tags chip directly. Unknown tags are not offered
        // Here: creating one is the note editor's job.
        pickTagSuggestion = function pickTagSuggestion(tag: string) {
          commitFilterDraft(tag);
          // The option that was clicked unmounts with the list, so focus falls to
          // The body; hand it back to the field. If the click already moved focus
          // To another control (the field menu, say), leave it there.
          requestAnimationFrame(() => {
            const active = document.activeElement;

            if (!active || active === document.body) {
              searchInputRef.current?.focus();
            }
          });
        };

      {
        const tagNavigation = useListboxNavigation({
            closedArrow: "downOnly",
            highlighted: tagSuggestionIndex,
            isOpen: tagSuggestionOpen,
            onEscape: (event) => {
              event.stopPropagation();
              closeTagSuggestions();
            },
            onOpen: (key) =>
              openTagSuggestions(
                key === "ArrowDown" && tagMatches.length > 0 ? 0 : -1,
              ),
            onPick: (index) => pickTagSuggestion(tagMatches[index]),
            optionCount: tagMatches.length,
            setHighlighted: setTagSuggestionIndex,
          }),
          trimmedTagDraft = filterDraft.trim(),
          // The filter only suggests tags that some note already carries. Creating a
          // Tag belongs to the note editor, so the filter list has no create arm.
          tagListVisible =
            filterField === tagsColumnKey &&
            tagSuggestionOpen &&
            Boolean(tagSuggestionPosition),
          visibleTagSuggestionPosition = tagListVisible
            ? tagSuggestionPosition
            : null,
          // The chips are one line. Each unit is one connector (or field label) plus
          // Its chip, in table order. The Table screen hands the list down so the row
          // It plans and the row it paints are the same list; a caller without a rail
          // (the showcase picker) builds its own.
          chipUnits = useMemo<FilterChipUnit[]>(
            () => chipUnitsProp ?? filterChipUnits(conditions),
            [chipUnitsProp, conditions],
          );
        {
          const chipPlan = useMemo(
              () => computeFilterChipPlan(chipUnits, availableWidth ?? 0),
              [availableWidth, chipUnits],
            ),
            visibleChipUnits = chipUnits.slice(0, chipPlan.visibleCount),
            hiddenChipUnits = chipUnits.slice(chipPlan.visibleCount);

          useImperativeHandle(ref, () => ({
            focus() {
              searchInputRef.current?.focus();
            },
            reset() {
              setFilterDraft("");
              setRangeRefused(false);
              setEditingConditionId(null);
              setConditionDraft("");
              setFilterField(defaultField);
              setTagSuggestionOpen(false);
              setTagSuggestionIndex(-1);
            },
          }));

          useEffect(() => {
            if (filterField !== tagsColumnKey || !tagSuggestionOpen) {
              return;
            }

            const updatePosition = () => {
              const input = searchInputRef.current;

              if (!input) {
                return;
              }

              {
                const bounds = input.getBoundingClientRect();
                setTagSuggestionPosition({
                  left: bounds.left,
                  top: bounds.bottom + TAG_SUGGESTION_GAP,
                  width: Math.max(bounds.width, TAG_SUGGESTION_MIN_WIDTH),
                });
              }
            };

            updatePosition();
            window.addEventListener("scroll", updatePosition, true);
            window.addEventListener("resize", updatePosition);
            return () => {
              window.removeEventListener("scroll", updatePosition, true);
              window.removeEventListener("resize", updatePosition);
            };
          }, [filterField, tagSuggestionOpen]);

          useEffect(() => {
            if (!tagListVisible) {
              return;
            }

            const closeOnOutsidePress = (event: MouseEvent) => {
              if (!(event.target instanceof Node)) {
                return;
              }

              if (
                fieldRef.current?.contains(event.target) ||
                tagSuggestionListRef.current?.contains(event.target)
              ) {
                return;
              }

              setTagSuggestionOpen(false);
              setTagSuggestionIndex(-1);
            };

            document.addEventListener("mousedown", closeOnOutsidePress);
            return () =>
              document.removeEventListener("mousedown", closeOnOutsidePress);
          }, [tagListVisible]);

          {
            const [previousFilterField, setPreviousFilterField] =
              useState(filterField);
            if (previousFilterField !== filterField) {
              setPreviousFilterField(filterField);
              if (filterField !== tagsColumnKey) {
                setTagSuggestionOpen(false);
                setTagSuggestionIndex(-1);
              }
            }
          }

          // A hidden column must not keep filtering: the table drops its chips, and
          // The field picker falls back to the default field.
          {
            const visibleFieldKeys = searchColumns
              .map((column) => column.key)
              .join(",");

            if (
              filterField !== "all" &&
              filterField !== defaultField &&
              !visibleFieldKeys.split(",").includes(filterField)
            ) {
              setFilterField(defaultField);
            }
          }

          let removeCondition = function removeCondition(id: string) {
              onConditionsChange((current) =>
                current.filter((condition) => condition.id !== id),
              );
            },
            clearAllFilters = function clearAllFilters() {
              onConditionsChange([]);
            },
            startConditionEdit = function startConditionEdit(
              condition: FilterCondition,
            ) {
              setEditingConditionId(condition.id);
              setConditionDraft(
                `${condition.negated ? "!" : ""}${condition.value}`,
              );
            },
            cancelConditionEdit = function cancelConditionEdit() {
              setEditingConditionId(null);
              setConditionDraft("");
            },
            commitConditionEdit = function commitConditionEdit() {
              if (editingConditionId == null) {
                return;
              }

              const id = editingConditionId,
                raw = conditionDraft.trim();
              setEditingConditionId(null);
              setConditionDraft("");

              onConditionsChange((current) => {
                const negated = raw.startsWith("!"),
                  value = (negated ? raw.slice(1) : raw).trim();

                if (!value) {
                  return current.filter((condition) => condition.id !== id);
                }

                return current.map((condition) =>
                  condition.id === id
                    ? { ...condition, negated, value }
                    : condition,
                );
              });
            },
            handOffToRows = function handOffToRows(
              event: ReactKeyboardEvent<HTMLInputElement>,
            ) {
              event.preventDefault();

              if (hasRows) {
                onFirstRow?.();
              } else {
                event.currentTarget.blur();
              }
            },
            handleSearchKeyDown = function handleSearchKeyDown(
              event: ReactKeyboardEvent<HTMLInputElement>,
            ) {
              const tagsField = filterField === tagsColumnKey;

              // The tags list opens on demand: typing opens it, and so does a plain
              // Down. The other fields keep handing a plain Down to the first row.
              if (
                tagsField &&
                !event.shiftKey &&
                (event.key === "ArrowDown" || event.key === "ArrowUp")
              ) {
                if (!tagNavigation.handleKeyDown(event)) {
                  // A closed list only opens downward; the upward press still stays in
                  // The field.
                  event.preventDefault();
                }
                return;
              }

              // Shift+Enter latches the other mode on every field, including while the
              // Tag list is open: it must never be mistaken for a suggestion pick. The
              // Latch keeps the draft and does not commit. Auto-repeat would flip the
              // Mode many times while the key is held, so it is swallowed.
              if (event.key === "Enter" && event.shiftKey) {
                event.preventDefault();

                if (!event.repeat) {
                  toggleCommitMode();
                }

                return;
              }

              {
                const tagListOpen =
                  tagsField && tagSuggestionOpen && tagMatches.length > 0;

                if (
                  event.key === "Enter" &&
                  tagNavigation.handleKeyDown(event)
                ) {
                  return;
                }

                if (event.key === "Enter") {
                  event.preventDefault();
                  commitFilterDraft();
                  return;
                }

                if (
                  tagListOpen &&
                  event.key === "Escape" &&
                  tagNavigation.handleKeyDown(event)
                ) {
                  return;
                }
              }

              if (event.key === "ArrowDown" && !event.shiftKey) {
                // Plain Down hands off to the first row; Shift+Down stays in the field.
                handOffToRows(event);
                return;
              }

              if (event.key === "Escape") {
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
              }
            };

          {
            const filterPlaceholder = filterPlaceholderFor(filterField),
              // The mode control's accessible name states both ends; the title names the
              // Pointer and keyboard routes to the same flip.
              nextModeLabel = commitModeLabel(otherCommitMode(commitMode)),
              modeButtonName = `Switch commit mode to ${nextModeLabel} (currently ${commitModeLabel(commitMode)})`,
              // While typing the visible word is `flip`, so the name has to contain it too:
              // Speech input can only find the control by what it reads.
              flipButtonName = `Flip: switch commit mode to ${nextModeLabel} (currently ${commitModeLabel(commitMode)})`,
              modeButtonTitle = `Click or Shift+Enter to switch to ${nextModeLabel}`,
              modeButtonProps: ButtonHTMLAttributes<HTMLButtonElement> = {
                className: "table-filter-mode",
                onClick: toggleCommitMode,
                onMouseDown: (event) => event.preventDefault(),
                title: modeButtonTitle,
                type: "button",
              };

            // One chip plus the prefix that names it: the field label for a field's
            // First chip, "or" after it, and "and" ahead of a new field. The prefix
            // Travels with the chip, so the popover's list still reads as groups and a
            // Chip is never separated from the word that introduces it.
            let renderChipUnit = function renderChipUnit({
              condition,
              field,
              groupIndex,
              index,
            }: FilterChipUnit) {
              return (
                <span className="table-filter-unit" key={condition.id}>
                  {groupIndex > 0 && index === 0 ? (
                    <span className="table-filter-and">and</span>
                  ) : null}
                  {index > 0 ? (
                    <span className="table-filter-or">or</span>
                  ) : (
                    <span className="table-filter-facet-label">
                      {filterFieldLabel(field)}
                    </span>
                  )}
                  <span
                    className={`table-filter-chip${condition.negated ? " table-filter-chip--negated" : ""}`}
                  >
                    {editingConditionId === condition.id ? (
                      <input
                        aria-label={`Edit ${filterFieldLabel(field)} filter`}
                        autoFocus
                        className="table-filter-chip-input"
                        id={`${filterInputId}-value`}
                        name="filter value"
                        onBlur={commitConditionEdit}
                        onChange={(event) =>
                          setConditionDraft(event.target.value)
                        }
                        onFocus={(event) => event.currentTarget.select()}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            commitConditionEdit();
                          } else if (event.key === "Escape") {
                            event.preventDefault();
                            event.stopPropagation();
                            cancelConditionEdit();
                          }
                        }}
                        value={conditionDraft}
                      />
                    ) : (
                      <>
                        {/* The chip clips a long value, so its tooltip carries the whole
                  of it — and still says the chip is a control, which a bare
                  value does not. */}
                        <button
                          aria-label={`Edit ${filterFieldLabel(field)} filter ${condition.value}`}
                          className="table-filter-chip-value"
                          onClick={() => startConditionEdit(condition)}
                          title={`Edit ${filterFieldLabel(field)} filter: ${condition.value}`}
                          type="button"
                        >
                          {condition.negated ? "!" : ""}
                          {condition.value}
                        </button>
                        <ChipRemoveButton
                          label={`Remove ${filterFieldLabel(field)} ${condition.negated ? "not " : ""}${condition.value}`}
                          onClick={() => removeCondition(condition.id)}
                        />
                      </>
                    )}
                  </span>
                </span>
              );
            };

            return (
              <>
                <div
                  className="table-search table-search--scoped"
                  ref={fieldRef}
                >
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
                  <FilterFieldMenu
                    onChange={(field) => {
                      setFilterField(asFilterField(field));
                      searchInputRef.current?.focus();
                    }}
                    options={[
                      { key: "all", label: filterFieldLabel("all") },
                      ...searchColumns.map((column) => ({
                        key: column.key,
                        label: filterFieldLabel(asFilterField(column.key)),
                      })),
                    ]}
                    popoverClassName={popoverClassName}
                    value={filterField}
                  />
                  <span aria-hidden="true" className="table-search-divider" />
                  <input
                    aria-autocomplete={
                      filterField === tagsColumnKey ? "list" : undefined
                    }
                    aria-controls={
                      tagListVisible
                        ? "table-filter-tag-suggestions"
                        : undefined
                    }
                    aria-label={`Filter ${filterFieldLabel(filterField)}`}
                    autoComplete="off"
                    className="table-search-input"
                    id={filterInputId}
                    name="filter"
                    onBlur={
                      filterField === tagsColumnKey
                        ? () => closeTagSuggestions()
                        : undefined
                    }
                    onChange={(event) => {
                      setFilterDraft(event.target.value);
                      setRangeRefused(false);

                      if (filterField === tagsColumnKey) {
                        openTagSuggestions();
                      }
                    }}
                    onKeyDown={handleSearchKeyDown}
                    placeholder={filterPlaceholder}
                    ref={searchInputRef}
                    type="search"
                    value={filterDraft}
                  />
                  {filterField === tagsColumnKey ? (
                    // The list opens on demand: this chevron sits before the shortcut
                    // And says "press Down to see the suggestions".
                    <TagSuggestionsToggle
                      className="table-filter-tags-toggle"
                      controlsId="table-filter-tag-suggestions"
                      expanded={tagListVisible}
                      onClick={() => {
                        if (tagSuggestionOpen) {
                          closeTagSuggestions();
                        } else {
                          openTagSuggestions();
                        }
                        searchInputRef.current?.focus();
                      }}
                      strokeWidth={2.4}
                    />
                  ) : null}
                  {rangeRefused ? (
                    // The refusal takes the commit hint's slot and height, so a rejected
                    // Range says why without moving the table.
                    <span className="table-filter-note" role="status">
                      Up to {maxRangeValues} values per range
                    </span>
                  ) : filterDraft.trim() ? (
                    // While typing the hint names the commit and the latch together: the
                    // Mode word stays plain and `flip` is the button.
                    <span className="table-filter-enter">
                      <kbd className="table-search-hint">⏎</kbd> {commitMode}
                      <span aria-hidden="true">·</span>
                      <button aria-label={flipButtonName} {...modeButtonProps}>
                        flip
                      </button>
                      <kbd className="table-search-hint">⇧⏎</kbd>
                    </span>
                  ) : (
                    // At rest the mode reads before the `/` keycap, so the field states
                    // What ⏎ will do before anything is typed.
                    <>
                      <button aria-label={modeButtonName} {...modeButtonProps}>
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
                        {commitMode}
                      </button>
                      <kbd className="table-search-hint">/</kbd>
                    </>
                  )}
                </div>
                {/* A mode flip moves focus back to the input, so the change needs its
          own polite announcement: the page never re-reads the button. */}
                <p
                  aria-atomic="true"
                  aria-live="polite"
                  className="table-filter-mode-announcer"
                >
                  {modeAnnouncement}
                </p>
                {tagListVisible
                  ? createPortal(
                      <div
                        aria-label="Tag suggestions"
                        className={`tags-filter-dropdown${popoverClassName ? ` ${popoverClassName}` : ""}`}
                        id="table-filter-tag-suggestions"
                        ref={tagSuggestionListRef}
                        role="listbox"
                        style={{
                          left: visibleTagSuggestionPosition?.left,
                          top: visibleTagSuggestionPosition?.top,
                          width: visibleTagSuggestionPosition?.width,
                        }}
                      >
                        {tagMatches.map((tag, index) => (
                          <button
                            aria-selected={index === tagSuggestionIndex}
                            className={`tags-filter-option${index === tagSuggestionIndex ? " is-highlighted" : ""}`}
                            key={tag}
                            onClick={() => pickTagSuggestion(tag)}
                            onMouseDown={(event) => event.preventDefault()}
                            onMouseEnter={() => setTagSuggestionIndex(index)}
                            ref={
                              index === tagSuggestionIndex
                                ? tagNavigation.scrollOptionIntoView
                                : undefined
                            }
                            role="option"
                            type="button"
                          >
                            <HighlightMatch
                              text={tag}
                              query={trimmedTagDraft}
                            />
                          </button>
                        ))}
                        {tagMatches.length === 0 ? (
                          <div
                            className="muted"
                            style={{ fontSize: "0.82rem", padding: "6px 8px" }}
                          >
                            No matching tags.
                          </div>
                        ) : null}
                      </div>,
                      document.body,
                    )
                  : null}
                {chipUnits.length > 0 ? null : (
                  // The idle rail teaches the commit model in the slot the chips will
                  // Take: Replace clears every chip, Add ORs the same field.
                  <p className="table-filter-hint">
                    {commitMode === "add" ? (
                      <span>
                        Pick a field, type, press <kbd>⏎</kbd>. Same field ORs,
                        different fields AND.
                      </span>
                    ) : (
                      <span>New values replace every filter</span>
                    )}
                  </p>
                )}
                {chipUnits.length > 0 ? (
                  <div className="table-filter-chips">
                    {visibleChipUnits.map(renderChipUnit)}
                    {hiddenChipUnits.length > 0 ? (
                      <AnchoredPopover
                        className={`table-filter-chips--popover${popoverClassName ? ` ${popoverClassName}` : ""}`}
                        initialFocus={(panel) =>
                          panel.querySelector("button:not([disabled])")
                        }
                        panelLabel="More filters"
                        renderTrigger={({ open, triggerProps }) => (
                          <button
                            {...triggerProps}
                            aria-label={`+${hiddenChipUnits.length} more filter${hiddenChipUnits.length === 1 ? "" : "s"}`}
                            className={`table-filter-more${open ? " table-filter-more--open" : ""}`}
                            title={`Show the other ${hiddenChipUnits.length} filter${hiddenChipUnits.length === 1 ? "" : "s"}`}
                            type="button"
                          >
                            +{hiddenChipUnits.length}
                          </button>
                        )}
                      >
                        {hiddenChipUnits.map(renderChipUnit)}
                      </AnchoredPopover>
                    ) : null}
                    <button
                      className="table-filter-clear-all"
                      onClick={clearAllFilters}
                      type="button"
                    >
                      Clear all
                    </button>
                  </div>
                ) : null}
              </>
            );
          }
        }
      }
    },
  );
export { TableFilterBar };

export interface TableFilterBarHandle {
  focus: () => void;
  reset: () => void;
}

interface FilterChipUnit {
  condition: FilterCondition;
  field: FilterField;
  groupIndex: number;
  index: number;
  label: string;
}

type ConditionsUpdater =
  | FilterCondition[]
  | ((current: FilterCondition[]) => FilterCondition[]);

interface TableFilterBarProps {
  availableWidth?: number | null;
  chipUnits?: FilterChipUnit[] | null;
  conditions: FilterCondition[];
  defaultField?: FilterField;
  hasRows: boolean;
  onConditionsChange: (updater: ConditionsUpdater) => void;
  onEscape?: (() => void) | null;
  onFirstRow?: () => void;
  popoverClassName?: string;
  searchColumns: readonly TableColumn[];
  tagNames: string[];
}
